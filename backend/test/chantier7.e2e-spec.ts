import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaClient } from '@prisma/client';

/**
 * Tests e2e Chantier 7 (paiement des commandes) :
 * - encaissement partiel puis solde via POST /paiements (statut dérivé, historique) ;
 * - filtre paiementStatut sur la liste des commandes ;
 * - durcissement de PATCH /commandes/:id/paiement (cohérence montant / statut) ;
 * - refus d'encaisser une commande annulée ou déjà soldée ;
 * - accès du caissier (lecture des commandes + encaissement) et refus des rôles non autorisés.
 *
 * Toutes les données créées sont supprimées en fin de suite.
 */
describe('Chantier 7 - paiement des commandes (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let adminToken: string;
  let clientToken: string;
  let caissierToken: string;
  let tenantId: string;
  let clientId: string;
  let caissierId: string | null = null;

  const suffixe = Date.now();
  const prefixe = `ZZ-C7-${suffixe}`;
  const commandesCreees: string[] = [];
  let compteur = 0;

  const auth = (token = adminToken) => ({ Authorization: `Bearer ${token}` });

  async function creerCommande(total: number, options: { statut?: string } = {}) {
    compteur += 1;
    const commande = await prisma.commande.create({
      data: {
        tenantId,
        num: `${prefixe}-${String(compteur).padStart(2, '0')}`,
        clientId,
        clientNom: 'Client Test C7',
        date: new Date(),
        subtotal: total,
        remise: 0,
        total,
        statut: (options.statut || 'VALIDEE') as any,
        paiementStatut: 'NON_PAYE',
        montantPaye: 0,
      },
    });
    commandesCreees.push(commande.id);
    return commande;
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    prisma = new PrismaClient({
      datasources: { db: { url: process.env.DATABASE_URL_ADMIN || process.env.DATABASE_URL } },
    });
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.init();

    const tenant = await prisma.tenant.findUnique({ where: { slug: 'chams-demo' } });
    if (!tenant) throw new Error('Tenant de démonstration introuvable (slug: chams-demo)');
    tenantId = tenant.id;

    const client = await prisma.client.findFirst({ where: { tenantId, actif: true } });
    if (!client) throw new Error('Client de test manquant');
    clientId = client.id;

    const loginAdmin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'admin@chams.ci', password: 'Admin123!' });
    adminToken = loginAdmin.body.accessToken;

    const loginClient = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'client@test.ci', password: 'Client123!' });
    clientToken = loginClient.body.accessToken;

    const bcrypt = require('bcryptjs');
    const passwordHash = await bcrypt.hash('Caisse123!', 12);
    const caissier = await prisma.user.create({
      data: {
        tenantId,
        email: `caissier-c7-${suffixe}@chams.ci`,
        passwordHash,
        nom: 'Caissier',
        prenom: 'Test C7',
        role: 'CAISSIER',
        actif: true,
      },
    });
    caissierId = caissier.id;
    const loginCaissier = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: caissier.email, password: 'Caisse123!' });
    caissierToken = loginCaissier.body.accessToken;
  });

  afterAll(async () => {
    try {
      if (commandesCreees.length > 0) {
        await prisma.paiement.deleteMany({ where: { commandeId: { in: commandesCreees } } });
        await prisma.historiqueCommande.deleteMany({ where: { commandeId: { in: commandesCreees } } });
        await prisma.commande.deleteMany({ where: { id: { in: commandesCreees } } });
      }
      if (caissierId) {
        await prisma.user.deleteMany({ where: { id: caissierId } });
      }
    } finally {
      await prisma.$disconnect();
      await app.close();
    }
  });

  describe('Encaissement via POST /paiements', () => {
    it('solde une commande en un paiement et la marque payée', async () => {
      const commande = await creerCommande(12000);

      const paiement = await request(app.getHttpServer())
        .post('/api/v1/paiements')
        .set(auth())
        .send({ commandeId: commande.id, montant: 12000, mode: 'ESPECES', reference: 'REC-C7-001' })
        .expect(201);
      expect(Number(paiement.body.montant)).toBe(12000);

      const detail = await request(app.getHttpServer())
        .get(`/api/v1/commandes/${commande.id}`)
        .set(auth())
        .expect(200);
      expect(detail.body.paiementStatut).toBe('PAYE_COMPTANT');
      expect(Number(detail.body.montantPaye)).toBe(12000);
      expect(detail.body.paiements).toHaveLength(1);
      expect(detail.body.paiements[0].mode).toBe('ESPECES');
      expect(detail.body.paiements[0].reference).toBe('REC-C7-001');
      expect(detail.body.historique.some((h: any) => h.action === 'PAIEMENT')).toBe(true);
    });

    it('enregistre un paiement partiel puis le complément jusqu\'au solde', async () => {
      const commande = await creerCommande(10000);

      await request(app.getHttpServer())
        .post('/api/v1/paiements')
        .set(auth())
        .send({ commandeId: commande.id, montant: 4000, mode: 'WAVE' })
        .expect(201);

      const partiel = await request(app.getHttpServer())
        .get(`/api/v1/commandes/${commande.id}`)
        .set(auth())
        .expect(200);
      expect(partiel.body.paiementStatut).toBe('PARTIELLEMENT_PAYE');
      expect(Number(partiel.body.montantPaye)).toBe(4000);

      await request(app.getHttpServer())
        .post('/api/v1/paiements')
        .set(auth())
        .send({ commandeId: commande.id, montant: 6000, mode: 'ORANGE_MONEY', reference: 'OM-42' })
        .expect(201);

      const solde = await request(app.getHttpServer())
        .get(`/api/v1/commandes/${commande.id}`)
        .set(auth())
        .expect(200);
      expect(solde.body.paiementStatut).toBe('PAYE_COMPTANT');
      expect(Number(solde.body.montantPaye)).toBe(10000);
      expect(solde.body.paiements).toHaveLength(2);
    });

    it('refuse un paiement sur une commande annulée ou déjà soldée', async () => {
      const annulee = await creerCommande(5000, { statut: 'ANNULEE' });
      const surAnnulee = await request(app.getHttpServer())
        .post('/api/v1/paiements')
        .set(auth())
        .send({ commandeId: annulee.id, montant: 1000, mode: 'ESPECES' });
      expect(surAnnulee.status).toBe(400);
      expect(surAnnulee.body.message).toContain('annulée');

      const soldee = await creerCommande(3000);
      await request(app.getHttpServer())
        .post('/api/v1/paiements')
        .set(auth())
        .send({ commandeId: soldee.id, montant: 3000, mode: 'ESPECES' })
        .expect(201);
      const surSoldee = await request(app.getHttpServer())
        .post('/api/v1/paiements')
        .set(auth())
        .send({ commandeId: soldee.id, montant: 1, mode: 'ESPECES' });
      expect(surSoldee.status).toBe(400);
      expect(surSoldee.body.message).toContain('déjà entièrement payée');

      const paiements = await prisma.paiement.findMany({
        where: { commandeId: { in: [annulee.id, soldee.id] } },
      });
      expect(paiements).toHaveLength(1);
      expect(paiements[0].commandeId).toBe(soldee.id);
    });
  });

  describe('Filtre par statut de paiement sur GET /commandes', () => {
    it('filtre les commandes par paiementStatut et refuse une valeur invalide', async () => {
      const commande = await creerCommande(8000);
      const num = commande.num;

      const impayees = await request(app.getHttpServer())
        .get('/api/v1/commandes')
        .query({ search: num, paiementStatut: 'NON_PAYE' })
        .set(auth())
        .expect(200);
      expect(impayees.body.meta.total).toBe(1);
      expect(impayees.body.data[0].id).toBe(commande.id);

      const payeesAvant = await request(app.getHttpServer())
        .get('/api/v1/commandes')
        .query({ search: num, paiementStatut: 'PAYE_COMPTANT' })
        .set(auth())
        .expect(200);
      expect(payeesAvant.body.meta.total).toBe(0);

      await request(app.getHttpServer())
        .post('/api/v1/paiements')
        .set(auth())
        .send({ commandeId: commande.id, montant: 3000, mode: 'ESPECES' })
        .expect(201);

      const partielles = await request(app.getHttpServer())
        .get('/api/v1/commandes')
        .query({ search: num, paiementStatut: 'PARTIELLEMENT_PAYE' })
        .set(auth())
        .expect(200);
      expect(partielles.body.meta.total).toBe(1);

      const impayeesApres = await request(app.getHttpServer())
        .get('/api/v1/commandes')
        .query({ search: num, paiementStatut: 'NON_PAYE' })
        .set(auth())
        .expect(200);
      expect(impayeesApres.body.meta.total).toBe(0);

      await request(app.getHttpServer())
        .get('/api/v1/commandes')
        .query({ paiementStatut: 'INCONNU' })
        .set(auth())
        .expect(400);
    });
  });

  describe('PATCH /commandes/:id/paiement - cohérence montant / statut', () => {
    it('dérive le statut du montant payé et journalise l\'ajustement', async () => {
      const commande = await creerCommande(8000);

      const partiel = await request(app.getHttpServer())
        .patch(`/api/v1/commandes/${commande.id}/paiement`)
        .set(auth())
        .send({ montantPaye: 3000 })
        .expect(200);
      expect(partiel.body.paiementStatut).toBe('PARTIELLEMENT_PAYE');
      expect(Number(partiel.body.montantPaye)).toBe(3000);

      const total = await request(app.getHttpServer())
        .patch(`/api/v1/commandes/${commande.id}/paiement`)
        .set(auth())
        .send({ montantPaye: 8000 })
        .expect(200);
      expect(total.body.paiementStatut).toBe('PAYE_COMPTANT');
      expect(Number(total.body.montantPaye)).toBe(8000);

      const remiseAZero = await request(app.getHttpServer())
        .patch(`/api/v1/commandes/${commande.id}/paiement`)
        .set(auth())
        .send({ montantPaye: 0 })
        .expect(200);
      expect(remiseAZero.body.paiementStatut).toBe('NON_PAYE');
      expect(Number(remiseAZero.body.montantPaye)).toBe(0);

      const historique = await prisma.historiqueCommande.findMany({
        where: { commandeId: commande.id, action: 'PAIEMENT' },
      });
      expect(historique.length).toBe(3);
    });

    it('refuse un statut incohérent, un montant supérieur au total, une valeur invalide ou une commande annulée', async () => {
      const commande = await creerCommande(8000);

      const incoherent = await request(app.getHttpServer())
        .patch(`/api/v1/commandes/${commande.id}/paiement`)
        .set(auth())
        .send({ montantPaye: 3000, paiementStatut: 'PAYE_COMPTANT' });
      expect(incoherent.status).toBe(400);
      expect(incoherent.body.message).toContain('incohérent');

      const depasse = await request(app.getHttpServer())
        .patch(`/api/v1/commandes/${commande.id}/paiement`)
        .set(auth())
        .send({ montantPaye: 9000 });
      expect(depasse.status).toBe(400);
      expect(depasse.body.message).toContain('dépasse le total');

      const statutInvalide = await request(app.getHttpServer())
        .patch(`/api/v1/commandes/${commande.id}/paiement`)
        .set(auth())
        .send({ montantPaye: 0, paiementStatut: 'INCONNU' });
      expect(statutInvalide.status).toBe(400);

      const intacte = await prisma.commande.findUnique({ where: { id: commande.id } });
      expect(Number(intacte!.montantPaye)).toBe(0);
      expect(intacte!.paiementStatut).toBe('NON_PAYE');

      const annulee = await creerCommande(5000, { statut: 'ANNULEE' });
      const refusAnnulee = await request(app.getHttpServer())
        .patch(`/api/v1/commandes/${annulee.id}/paiement`)
        .set(auth())
        .send({ montantPaye: 5000 });
      expect(refusAnnulee.status).toBe(400);
      expect(refusAnnulee.body.message).toContain('annulée');
    });
  });

  describe('Contrôle des rôles', () => {
    it('autorise le caissier à lister les commandes et à encaisser', async () => {
      const commande = await creerCommande(4500);

      const liste = await request(app.getHttpServer())
        .get('/api/v1/commandes')
        .query({ search: commande.num })
        .set(auth(caissierToken))
        .expect(200);
      expect(liste.body.data.some((c: any) => c.id === commande.id)).toBe(true);

      await request(app.getHttpServer())
        .post('/api/v1/paiements')
        .set(auth(caissierToken))
        .send({ commandeId: commande.id, montant: 4500, mode: 'ESPECES' })
        .expect(201);

      const detail = await request(app.getHttpServer())
        .get(`/api/v1/commandes/${commande.id}`)
        .set(auth(caissierToken))
        .expect(200);
      expect(detail.body.paiementStatut).toBe('PAYE_COMPTANT');
    });

    it('refuse l\'encaissement à un client et les requêtes non authentifiées', async () => {
      const commande = await creerCommande(2000);

      await request(app.getHttpServer())
        .post('/api/v1/paiements')
        .set(auth(clientToken))
        .send({ commandeId: commande.id, montant: 2000, mode: 'ESPECES' })
        .expect(403);

      await request(app.getHttpServer())
        .patch(`/api/v1/commandes/${commande.id}/paiement`)
        .set(auth(clientToken))
        .send({ montantPaye: 2000 })
        .expect(403);

      await request(app.getHttpServer())
        .post('/api/v1/paiements')
        .send({ commandeId: commande.id, montant: 2000, mode: 'ESPECES' })
        .expect(401);

      const intacte = await prisma.commande.findUnique({ where: { id: commande.id } });
      expect(Number(intacte!.montantPaye)).toBe(0);
      expect(intacte!.paiementStatut).toBe('NON_PAYE');
    });
  });
});
