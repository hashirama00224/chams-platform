import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

/**
 * Tests d'abus du Sprint 0.
 * Chaque point est ajouté ici avant son correctif (le test doit échouer).
 */
describe('Sprint 0 — sécurité et intégrité (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tenantAId: string;
  let tenantBId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.init();
    prisma = app.get(PrismaService);

    const tenantA = await prisma.tenant.findUnique({ where: { slug: 'chams-demo' } });
    const tenantB = await prisma.tenant.findUnique({ where: { slug: 'chams-tenant-b' } });
    if (!tenantA || !tenantB) throw new Error('Tenants de test manquants (seed.test.ts)');
    tenantAId = tenantA.id;
    tenantBId = tenantB.id;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('S0.1 — inscription stricte', () => {
    it('rejette un champ role dans le payload (forcé à CLIENT côté serveur)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email: `test-role-${Date.now()}@chams.ci`,
          motDePasse: 'Password123!',
          nom: 'Test Role',
          role: 'ADMIN', // doit être rejeté
        });

      expect(res.status).toBe(400);
    });

    it('rejette tout champ inconnu dans le payload', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email: `test-unknown-${Date.now()}@chams.ci`,
          motDePasse: 'Password123!',
          nom: 'Test Unknown',
          champInconnu: 'valeur',
        });

      expect(res.status).toBe(400);
    });

    it('rejette le champ prenom (hors DTO : le nom complet va dans nom)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email: `test-prenom-${Date.now()}@chams.ci`,
          motDePasse: 'Password123!',
          nom: 'Test Prenom',
          prenom: 'Rejete',
        });

      expect(res.status).toBe(400);
    });

    it('rejette le champ password hérité (seul motDePasse est accepté)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email: `test-password-${Date.now()}@chams.ci`,
          password: 'Password123!',
          nom: 'Test Password',
        });

      expect(res.status).toBe(400);
    });

    it('crée un compte inactif (actif=false) avec rôle CLIENT', async () => {
      const email = `test-inactive-${Date.now()}@chams.ci`;
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email,
          motDePasse: 'Password123!',
          nom: 'Test Inactive',
        });

      expect(res.status).toBe(201);
      expect(res.body.role).toBe('CLIENT');
      // Le compte doit être inactif
      const user = await prisma.user.findUnique({
        where: { tenantId_email: { tenantId: tenantAId, email } },
      });
      expect(user).toBeDefined();
      expect(user!.actif).toBe(false);
    });

    it('refuse la connexion si le compte est inactif (403)', async () => {
      const email = `test-login-inactive-${Date.now()}@chams.ci`;
      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email,
          motDePasse: 'Password123!',
          nom: 'Test LoginInactive',
        });

      const loginRes = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password: 'Password123!' });

      expect(loginRes.status).toBe(403);
    });
  });

  describe('S0.4 — commande client sécurisée', () => {
    let clientToken: string;
    let clientId: string;
    let autreClientId: string;
    let produitId: string;
    let produitPrix: number;
    let produitPrixGros: number;
    const commandesCreees: string[] = [];
    let grossisteUserId: string;
    let grossisteClientId: string;

    beforeAll(async () => {
      const login = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'client@test.ci', password: 'Client123!' });
      expect(login.status).toBe(200);
      clientToken = login.body.accessToken;
      clientId = login.body.user.clientId;

      const clients = await prisma.client.findMany({ where: { tenantId: tenantAId } });
      autreClientId = clients.find((c) => c.id !== clientId)?.id || clientId;

      const produit = await prisma.produit.findFirst({
        where: { tenantId: tenantAId, stock: { gt: 20 } },
        orderBy: { nom: 'asc' },
      });
      if (!produit) throw new Error('Produit de test manquant');
      produitId = produit.id;
      produitPrix = Number(produit.prixVente);
      produitPrixGros = produit.prixGros ? Number(produit.prixGros) : produitPrix;

      // Client grossiste + utilisateur
      const grossiste = await prisma.client.create({
        data: {
          tenantId: tenantAId,
          nom: `Grossiste Test ${Date.now()}`,
          type: 'GROSSISTE',
          actif: true,
        },
      });
      grossisteClientId = grossiste.id;
      const bcrypt = require('bcryptjs');
      const passwordHash = await bcrypt.hash('Grossiste123!', 12);
      const gu = await prisma.user.create({
        data: {
          tenantId: tenantAId,
          email: `grossiste-${Date.now()}@test.ci`,
          passwordHash,
          nom: 'Grossiste',
          prenom: 'Test',
          role: 'CLIENT',
          clientId: grossiste.id,
          actif: true,
        },
      });
      grossisteUserId = gu.id;
    });

    afterAll(async () => {
      // Nettoyage : supprimer les commandes créées et libérer les réservations
      for (const id of commandesCreees) {
        const commande = await prisma.commande.findUnique({ where: { id }, include: { lignes: true } });
        if (commande) {
          for (const ligne of commande.lignes) {
            await prisma.produit.update({
              where: { id: ligne.produitId },
              data: { stockReserve: { decrement: ligne.qte } },
            });
          }
          await prisma.commande.delete({ where: { id } });
        }
      }
      if (grossisteUserId) await prisma.user.delete({ where: { id: grossisteUserId } });
      if (grossisteClientId) await prisma.client.delete({ where: { id: grossisteClientId } });
    });

    it('calcule prix, sous-total, remise, total, statut et montantPaye côté serveur', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/commandes')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({ lignes: [{ produitId, qte: 2 }], notes: 'Commande test S0.4' });

      expect([200, 201]).toContain(res.status);
      commandesCreees.push(res.body.id);
      const client = await prisma.client.findUnique({ where: { id: clientId } });
      const remise = Number(client?.remise || 0);
      expect(Number(res.body.subtotal)).toBe(produitPrix * 2);
      expect(Number(res.body.remise)).toBe(remise);
      expect(Number(res.body.total)).toBe(Math.max(0, produitPrix * 2 - remise));
      expect(res.body.statut).toBe('EN_ATTENTE_VALIDATION');
      expect(Number(res.body.montantPaye)).toBe(0);
      expect(res.body.clientId).toBe(clientId);
      expect(res.body.lignes[0].prixUnit).toBe(produitPrix);
    });

    it('applique le prix grossiste au client de type GROSSISTE', async () => {
      const login = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: (await prisma.user.findUnique({ where: { id: grossisteUserId } }))!.email, password: 'Grossiste123!' });
      expect(login.status).toBe(200);

      const res = await request(app.getHttpServer())
        .post('/api/v1/commandes')
        .set('Authorization', `Bearer ${login.body.accessToken}`)
        .send({ lignes: [{ produitId, qte: 1 }] });

      expect([200, 201]).toContain(res.status);
      commandesCreees.push(res.body.id);
      expect(Number(res.body.lignes[0].prixUnit)).toBe(produitPrixGros);
    });

    it('rejette un clientId fourni dans le corps', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/commandes')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({ lignes: [{ produitId, qte: 1 }], clientId: autreClientId });

      expect(res.status).toBe(400);
    });

    it('rejette un total fourni dans le corps', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/commandes')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({ lignes: [{ produitId, qte: 1 }], total: 1 });

      expect(res.status).toBe(400);
    });

    it('rejette un statut fourni dans le corps', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/commandes')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({ lignes: [{ produitId, qte: 1 }], statut: 'LIVREE' });

      expect(res.status).toBe(400);
    });

    it('rejette un montantPaye fourni dans le corps', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/commandes')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({ lignes: [{ produitId, qte: 1 }], montantPaye: 999999 });

      expect(res.status).toBe(400);
    });

    it('rejette un prixUnit fourni dans une ligne', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/commandes')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({ lignes: [{ produitId, qte: 1, prixUnit: 1 }] });

      expect(res.status).toBe(400);
    });

    it('rejette qte = 0', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/commandes')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({ lignes: [{ produitId, qte: 0 }] });

      expect(res.status).toBe(400);
    });

    it('rejette qte négative', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/commandes')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({ lignes: [{ produitId, qte: -5 }] });

      expect(res.status).toBe(400);
    });
  });

  describe('S0.7 — paiements transactionnels', () => {
    let adminToken: string;
    let clientIdPaiement: string;
    const commandesCreees: string[] = [];

    async function creerCommande(total: number) {
      const client = await prisma.client.findFirst({ where: { tenantId: tenantAId, actif: true } });
      if (!client) throw new Error('Client de test manquant');
      clientIdPaiement = client.id;
      const commande = await prisma.commande.create({
        data: {
          tenantId: tenantAId,
          num: `TEST-PAY-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          clientId: client.id,
          clientNom: client.nom,
          date: new Date(),
          subtotal: total,
          remise: 0,
          total,
          statut: 'EN_ATTENTE_VALIDATION',
          paiementStatut: 'NON_PAYE',
          montantPaye: 0,
        },
      });
      commandesCreees.push(commande.id);
      return commande;
    }

    beforeAll(async () => {
      const login = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'admin@chams.ci', password: 'Admin123!' });
      expect(login.status).toBe(200);
      adminToken = login.body.accessToken;
    });

    afterAll(async () => {
      for (const id of commandesCreees) {
        await prisma.paiement.deleteMany({ where: { commandeId: id } });
        await prisma.historiqueCommande.deleteMany({ where: { commandeId: id } });
        await prisma.commande.deleteMany({ where: { id } });
      }
    });

    it('enregistre un paiement partiel, met à jour montantPaye et le statut', async () => {
      const commande = await creerCommande(10000);

      const res = await request(app.getHttpServer())
        .post('/api/v1/paiements')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ commandeId: commande.id, montant: 4000, mode: 'ESPECES' });

      expect([200, 201]).toContain(res.status);
      expect(Number(res.body.montant)).toBe(4000);

      const maj = await prisma.commande.findUnique({ where: { id: commande.id } });
      expect(Number(maj!.montantPaye)).toBe(4000);
      expect(maj!.paiementStatut).toBe('PARTIELLEMENT_PAYE');

      const paiements = await prisma.paiement.findMany({ where: { commandeId: commande.id } });
      expect(paiements).toHaveLength(1);
      expect(Number(paiements[0].montant)).toBe(4000);
    });

    it('passe la commande en PAYE_COMPTANT quand le solde est réglé', async () => {
      const commande = await creerCommande(3000);

      const res = await request(app.getHttpServer())
        .post('/api/v1/paiements')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ commandeId: commande.id, montant: 3000, mode: 'WAVE' });

      expect([200, 201]).toContain(res.status);
      const maj = await prisma.commande.findUnique({ where: { id: commande.id } });
      expect(Number(maj!.montantPaye)).toBe(3000);
      expect(maj!.paiementStatut).toBe('PAYE_COMPTANT');
    });

    it('refuse un surpaiement (montant > reste)', async () => {
      const commande = await creerCommande(5000);

      const res = await request(app.getHttpServer())
        .post('/api/v1/paiements')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ commandeId: commande.id, montant: 5001, mode: 'ESPECES' });

      expect(res.status).toBe(400);
      const maj = await prisma.commande.findUnique({ where: { id: commande.id } });
      expect(Number(maj!.montantPaye)).toBe(0);
      const paiements = await prisma.paiement.findMany({ where: { commandeId: commande.id } });
      expect(paiements).toHaveLength(0);
    });

    it('refuse un montant nul ou négatif', async () => {
      const commande = await creerCommande(5000);

      const zero = await request(app.getHttpServer())
        .post('/api/v1/paiements')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ commandeId: commande.id, montant: 0, mode: 'ESPECES' });
      expect(zero.status).toBe(400);

      const negatif = await request(app.getHttpServer())
        .post('/api/v1/paiements')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ commandeId: commande.id, montant: -100, mode: 'ESPECES' });
      expect(negatif.status).toBe(400);
    });

    it('refuse une commande inconnue', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/paiements')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ commandeId: '00000000-0000-0000-0000-000000000000', montant: 1000, mode: 'ESPECES' });

      expect(res.status).toBe(404);
    });

    it('reste cohérent en cas de paiements simultanés (aucun surpaiement)', async () => {
      const commande = await creerCommande(10000);

      const [a, b] = await Promise.all([
        request(app.getHttpServer())
          .post('/api/v1/paiements')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ commandeId: commande.id, montant: 10000, mode: 'ESPECES' }),
        request(app.getHttpServer())
          .post('/api/v1/paiements')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ commandeId: commande.id, montant: 10000, mode: 'ESPECES' }),
      ]);

      const statuts = [a.status, b.status].sort();
      expect(statuts.filter((s) => s === 201 || s === 200)).toHaveLength(1);
      expect(statuts.filter((s) => s === 400)).toHaveLength(1);

      const maj = await prisma.commande.findUnique({ where: { id: commande.id } });
      expect(Number(maj!.montantPaye)).toBe(10000);
      const paiements = await prisma.paiement.findMany({ where: { commandeId: commande.id } });
      expect(paiements).toHaveLength(1);
      expect(Number(paiements[0].montant)).toBe(10000);
    });
  });

  describe('S0.3 — validation client par admin', () => {
    let adminToken: string;
    let userIdInactif: string;
    let clientIdExist: string;

    beforeAll(async () => {
      // Login admin
      const loginRes = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'admin@chams.ci', password: 'Admin123!' });
      adminToken = loginRes.body.accessToken;

      // Créer un utilisateur inactif pour les tests
      const email = `test-valider-${Date.now()}@chams.ci`;
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, motDePasse: 'Password123!', nom: 'Test Valider' });
      userIdInactif = res.body.id;

      // Créer un client existant pour tester le refus de double lien
      const client = await prisma.client.create({
        data: {
          tenantId: tenantAId,
          nom: 'Client Existant',
          type: 'Particulier',
          tel: '+2250700000000',
          adresse: 'Abidjan',
        },
      });
      clientIdExist = client.id;
    });

    it('liste les inscriptions en attente pour un ADMIN', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/utilisateurs/inscriptions-en-attente')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.some((u: any) => u.id === userIdInactif)).toBe(true);
    });

    it('retourne 404 si l\'utilisateur n\'existe pas', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/utilisateurs/00000000-0000-0000-0000-000000000000/valider-client')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({});

      expect(res.status).toBe(404);
    });

    it('active le compte et lie le client existant créé lors de l\'inscription', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/utilisateurs/${userIdInactif}/valider-client`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({});

      expect([200, 201]).toContain(res.status);
      expect(res.body.actif).toBe(true);
      expect(res.body.clientId).toBeDefined();
    });

    it('refuse de valider un compte déjà actif', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/utilisateurs/${userIdInactif}/valider-client`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('déjà actif');
    });

    it('refuse un double lien si clientId fourni et utilisateur a déjà un clientId', async () => {
      // Créer un nouvel utilisateur inactif
      const email = `test-double-${Date.now()}@chams.ci`;
      const createRes = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, motDePasse: 'Password123!', nom: 'Test Double' });
      const userId = createRes.body.id;

      // Essayer de valider avec un clientId différent
      const res = await request(app.getHttpServer())
        .post(`/api/v1/utilisateurs/${userId}/valider-client`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ clientId: clientIdExist });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('déjà lié');
    });

    it('permet à l\'admin de créer un nouveau client et de le lier si pas de clientId existant', async () => {
      const email = `test-new-client-${Date.now()}@chams.ci`;
      const createRes = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, motDePasse: 'Password123!', nom: 'Test NewClient' });
      const userId = createRes.body.id;

      // L'utilisateur n'a pas de clientId (cas où l'inscription n'en a pas créé)
      // L'endpoint doit en créer un
      const res = await request(app.getHttpServer())
        .post(`/api/v1/utilisateurs/${userId}/valider-client`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({});

      expect([200, 201]).toContain(res.status);
      expect(res.body.actif).toBe(true);
      expect(res.body.clientId).toBeDefined();
    });
  });

  describe('S0.2 — résolution du tenant côté serveur', () => {
    it('rejette un tenantId fourni dans le corps du login', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'admin@chams.ci', password: 'Admin123!', tenantId: tenantAId });

      expect(res.status).toBe(400);
    });

    it('résout le tenant par sous-domaine et signe le JWT avec ce tenant', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .set('Host', 'chams-tenant-b.localhost')
        .send({ email: 'admin-b@chams.ci', password: 'AdminB123!' });

      expect(res.status).toBe(200);
      expect(res.body.user.tenantId).toBe(tenantBId);
    });

    it('refuse un sous-domaine inconnu', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .set('Host', 'tenant-inconnu.localhost')
        .send({ email: 'admin@chams.ci', password: 'Admin123!' });

      expect(res.status).toBe(401);
    });
  });
});
