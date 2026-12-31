import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaClient } from '@prisma/client';

/**
 * Tests e2e Chantier 8 (reçus, annulation et journal des encaissements) :
 * - GET /paiements : pagination, recherche, filtres mode / période, totaux ;
 * - DELETE /paiements/:id : recalcul du montant payé et du statut, historique,
 *   possibilité de ré-encaisser ensuite ;
 * - contrôle des rôles (caissier en lecture, annulation réservée admin/comptable).
 *
 * Toutes les données créées sont supprimées en fin de suite.
 */
describe('Chantier 8 - journal et annulation des encaissements (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let adminToken: string;
  let adminId: string;
  let clientToken: string;
  let caissierToken: string;
  let tenantId: string;
  let clientId: string;
  let caissierId: string | null = null;

  const suffixe = Date.now();
  const prefixe = `ZZ-C8-${suffixe}`;
  const commandesCreees: string[] = [];
  let compteur = 0;

  const auth = (token = adminToken) => ({ Authorization: `Bearer ${token}` });

  async function creerCommande(total: number) {
    compteur += 1;
    const commande = await prisma.commande.create({
      data: {
        tenantId,
        num: `${prefixe}-${String(compteur).padStart(2, '0')}`,
        clientId,
        clientNom: 'Client Test C8',
        date: new Date(),
        subtotal: total,
        remise: 0,
        total,
        statut: 'VALIDEE' as any,
        paiementStatut: 'NON_PAYE',
        montantPaye: 0,
      },
    });
    commandesCreees.push(commande.id);
    return commande;
  }

  async function encaisser(commandeId: string, montant: number, mode: string, reference?: string) {
    const payload: any = { commandeId, montant, mode };
    if (reference) payload.reference = reference;
    const res = await request(app.getHttpServer())
      .post('/api/v1/paiements')
      .set(auth())
      .send(payload)
      .expect(201);
    return res.body;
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
    adminId = loginAdmin.body.user?.id;

    const loginClient = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'client@test.ci', password: 'Client123!' });
    clientToken = loginClient.body.accessToken;

    const bcrypt = require('bcryptjs');
    const passwordHash = await bcrypt.hash('Caisse123!', 12);
    const caissier = await prisma.user.create({
      data: {
        tenantId,
        email: `caissier-c8-${suffixe}@chams.ci`,
        passwordHash,
        nom: 'Caissier',
        prenom: 'Test C8',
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
        await prisma.historiqueCommande.deleteMany({
          where: { commandeId: { in: commandesCreees } },
        });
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

  describe('GET /paiements - journal des encaissements', () => {
    it('liste, recherche, filtre par mode et par période avec totaux', async () => {
      const commande = await creerCommande(10000);
      const p1 = await encaisser(commande.id, 4000, 'WAVE', 'C8-WAVE-001');
      const p2 = await encaisser(commande.id, 6000, 'ORANGE_MONEY', 'C8-OM-002');

      const liste = await request(app.getHttpServer())
        .get('/api/v1/paiements')
        .query({ search: commande.num })
        .set(auth())
        .expect(200);
      expect(liste.body.meta.total).toBe(2);
      expect(liste.body.meta.totalMontant).toBe(10000);
      expect(liste.body.data).toHaveLength(2);
      expect(liste.body.data.map((p: any) => p.id).sort()).toEqual([p1.id, p2.id].sort());
      for (const paiement of liste.body.data) {
        expect(paiement.commande.num).toBe(commande.num);
        expect(paiement.commande.clientNom).toBe('Client Test C8');
        expect(paiement.commande.total).toBe(10000);
        expect(Number(paiement.montant)).toBeGreaterThan(0);
        expect(paiement.encaissePar).toBeTruthy();
      }

      const page2 = await request(app.getHttpServer())
        .get('/api/v1/paiements')
        .query({ search: commande.num, limit: 1, page: 2 })
        .set(auth())
        .expect(200);
      expect(page2.body.data).toHaveLength(1);
      expect(page2.body.meta.total).toBe(2);
      expect(page2.body.meta.totalMontant).toBe(10000);

      const parMode = await request(app.getHttpServer())
        .get('/api/v1/paiements')
        .query({ search: commande.num, mode: 'WAVE' })
        .set(auth())
        .expect(200);
      expect(parMode.body.meta.total).toBe(1);
      expect(parMode.body.meta.totalMontant).toBe(4000);
      expect(parMode.body.data[0].reference).toBe('C8-WAVE-001');

      const parReference = await request(app.getHttpServer())
        .get('/api/v1/paiements')
        .query({ search: 'C8-OM-002' })
        .set(auth())
        .expect(200);
      expect(parReference.body.meta.total).toBe(1);
      expect(parReference.body.data[0].id).toBe(p2.id);

      const aujourdhui = new Date().toISOString().slice(0, 10);
      const duJour = await request(app.getHttpServer())
        .get('/api/v1/paiements')
        .query({ search: commande.num, from: aujourdhui, to: aujourdhui })
        .set(auth())
        .expect(200);
      expect(duJour.body.meta.total).toBe(2);

      const passe = await request(app.getHttpServer())
        .get('/api/v1/paiements')
        .query({ search: commande.num, from: '2000-01-01', to: '2000-01-31' })
        .set(auth())
        .expect(200);
      expect(passe.body.meta.total).toBe(0);
      expect(passe.body.meta.totalMontant).toBe(0);

      await request(app.getHttpServer())
        .get('/api/v1/paiements')
        .query({ mode: 'ESPECE' })
        .set(auth())
        .expect(400);

      await request(app.getHttpServer())
        .get('/api/v1/paiements')
        .query({ from: '2026-02-31' })
        .set(auth())
        .expect(400);

      await request(app.getHttpServer())
        .get('/api/v1/paiements')
        .query({ from: '2026-12-31', to: '2026-01-01' })
        .set(auth())
        .expect(400);
    });

    it('autorise le caissier en lecture et refuse les clients et anonymes', async () => {
      const commande = await creerCommande(3000);
      await encaisser(commande.id, 3000, 'ESPECES');

      const pourCaissier = await request(app.getHttpServer())
        .get('/api/v1/paiements')
        .query({ search: commande.num })
        .set(auth(caissierToken))
        .expect(200);
      expect(pourCaissier.body.meta.total).toBe(1);
      expect(pourCaissier.body.data[0].commande.num).toBe(commande.num);

      await request(app.getHttpServer())
        .get('/api/v1/paiements')
        .set(auth(clientToken))
        .expect(403);

      await request(app.getHttpServer()).get('/api/v1/paiements').expect(401);
    });
  });

  describe('DELETE /paiements/:id - annulation et recalcul', () => {
    it('annule un paiement partiel, recalcule le solde et journalise l’opération', async () => {
      const commande = await creerCommande(10000);
      const p1 = await encaisser(commande.id, 4000, 'WAVE', 'C8-ANNULE-1');
      const p2 = await encaisser(commande.id, 6000, 'ESPECES');

      const annulation = await request(app.getHttpServer())
        .delete(`/api/v1/paiements/${p1.id}`)
        .set(auth())
        .send({ motif: 'Erreur de saisie' })
        .expect(200);
      expect(annulation.body.success).toBe(true);
      expect(annulation.body.commandeId).toBe(commande.id);
      expect(annulation.body.montantPaye).toBe(6000);
      expect(annulation.body.paiementStatut).toBe('PARTIELLEMENT_PAYE');

      const detail = await request(app.getHttpServer())
        .get(`/api/v1/commandes/${commande.id}`)
        .set(auth())
        .expect(200);
      expect(Number(detail.body.montantPaye)).toBe(6000);
      expect(detail.body.paiementStatut).toBe('PARTIELLEMENT_PAYE');
      expect(detail.body.paiements).toHaveLength(1);
      expect(detail.body.paiements[0].id).toBe(p2.id);

      const trace = await prisma.historiqueCommande.findMany({
        where: { commandeId: commande.id, action: 'ANNULATION_PAIEMENT' },
      });
      expect(trace).toHaveLength(1);
      expect(trace[0].details).toContain('4000');
      expect(trace[0].details).toContain('WAVE');
      expect(trace[0].details).toContain('Erreur de saisie');
      if (adminId) expect(trace[0].utilisateurId).toBe(adminId);

      const supprime = await prisma.paiement.findUnique({ where: { id: p1.id } });
      expect(supprime).toBeNull();

      // Annulation du dernier paiement (sans corps de requête) : la commande redevient non payée.
      const derniere = await request(app.getHttpServer())
        .delete(`/api/v1/paiements/${p2.id}`)
        .set(auth())
        .expect(200);
      expect(derniere.body.montantPaye).toBe(0);
      expect(derniere.body.paiementStatut).toBe('NON_PAYE');

      const apres = await request(app.getHttpServer())
        .get(`/api/v1/commandes/${commande.id}`)
        .set(auth())
        .expect(200);
      expect(Number(apres.body.montantPaye)).toBe(0);
      expect(apres.body.paiementStatut).toBe('NON_PAYE');
      expect(apres.body.paiements).toHaveLength(0);

      // La commande peut de nouveau être encaissée intégralement.
      await encaisser(commande.id, 10000, 'VIREMENT', 'C8-REPRISE');
      const solde = await request(app.getHttpServer())
        .get(`/api/v1/commandes/${commande.id}`)
        .set(auth())
        .expect(200);
      expect(Number(solde.body.montantPaye)).toBe(10000);
      expect(solde.body.paiementStatut).toBe('PAYE_COMPTANT');
    });

    it('refuse l’annulation au caissier, aux clients et pour un paiement inconnu', async () => {
      const commande = await creerCommande(5000);
      const paiement = await encaisser(commande.id, 2000, 'ESPECES');

      await request(app.getHttpServer())
        .delete(`/api/v1/paiements/${paiement.id}`)
        .set(auth(caissierToken))
        .expect(403);

      await request(app.getHttpServer())
        .delete(`/api/v1/paiements/${paiement.id}`)
        .set(auth(clientToken))
        .expect(403);

      await request(app.getHttpServer())
        .delete(`/api/v1/paiements/${paiement.id}`)
        .expect(401);

      await request(app.getHttpServer())
        .delete('/api/v1/paiements/00000000-0000-4000-8000-000000000000')
        .set(auth())
        .expect(404);

      const toujoursLa = await prisma.paiement.findUnique({ where: { id: paiement.id } });
      expect(toujoursLa).not.toBeNull();
      const commandeIntacte = await prisma.commande.findUnique({ where: { id: commande.id } });
      expect(Number(commandeIntacte!.montantPaye)).toBe(2000);
      expect(commandeIntacte!.paiementStatut).toBe('PARTIELLEMENT_PAYE');
    });
  });
});
