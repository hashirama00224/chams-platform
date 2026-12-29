import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { securityHeaders } from '../src/common/security';
import { PrismaClient } from '@prisma/client';

/**
 * Tests d'abus du Sprint 0.
 * Chaque point est ajouté ici avant son correctif (le test doit échouer).
 */
describe('Sprint 0 — sécurité et intégrité (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let tenantAId: string;
  let tenantBId: string;

  beforeAll(async () => {
    prisma = new PrismaClient({
      datasources: { db: { url: process.env.DATABASE_URL_ADMIN || process.env.DATABASE_URL } },
    });

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use(securityHeaders());
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.init();

    const tenantA = await prisma.tenant.findUnique({ where: { slug: 'chams-demo' } });
    const tenantB = await prisma.tenant.findUnique({ where: { slug: 'chams-tenant-b' } });
    if (!tenantA || !tenantB) throw new Error('Tenants de test manquants (seed.test.ts)');
    tenantAId = tenantA.id;
    tenantBId = tenantB.id;
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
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

  describe('S0.8 — objectifs calculés côté serveur', () => {
    const MOIS = '2026-03';
    let tokenA: string;
    let tokenB: string;
    let tokenClient: string;
    const commandesCreees: string[] = [];
    const clientsCrees: string[] = [];

    beforeAll(async () => {
      const loginA = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'admin@chams.ci', password: 'Admin123!' });
      expect(loginA.status).toBe(200);
      tokenA = loginA.body.accessToken;
      const loginB = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .set('Host', 'chams-tenant-b.localhost')
        .send({ email: 'admin-b@chams.ci', password: 'AdminB123!' });
      expect(loginB.status).toBe(200);
      tokenB = loginB.body.accessToken;
      const loginC = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'client@test.ci', password: 'Client123!' });
      expect(loginC.status).toBe(200);
      tokenClient = loginC.body.accessToken;

      const clientA = await prisma.client.findFirst({ where: { tenantId: tenantAId } });
      const clientB = await prisma.client.findFirst({ where: { tenantId: tenantBId } });
      if (!clientA || !clientB) throw new Error('Clients de seed manquants');

      // Réalisé du mois : 2 commandes livrées tenant A (1000 + 2000), 1 tenant B (9999)
      const c1 = await prisma.commande.create({
        data: {
          tenantId: tenantAId, num: `OBJ-A1-${Date.now()}`, clientId: clientA.id, clientNom: clientA.nom,
          date: new Date('2026-03-10T10:00:00Z'), subtotal: 1000, remise: 0, total: 1000, statut: 'LIVREE',
        },
      });
      const c2 = await prisma.commande.create({
        data: {
          tenantId: tenantAId, num: `OBJ-A2-${Date.now()}`, clientId: clientA.id, clientNom: clientA.nom,
          date: new Date('2026-03-20T10:00:00Z'), subtotal: 2000, remise: 0, total: 2000, statut: 'LIVREE',
        },
      });
      // Commande non livrée : ne doit pas compter
      const c3 = await prisma.commande.create({
        data: {
          tenantId: tenantAId, num: `OBJ-A3-${Date.now()}`, clientId: clientA.id, clientNom: clientA.nom,
          date: new Date('2026-03-22T10:00:00Z'), subtotal: 7000, remise: 0, total: 7000, statut: 'EN_ATTENTE_VALIDATION',
        },
      });
      const cB = await prisma.commande.create({
        data: {
          tenantId: tenantBId, num: `OBJ-B1-${Date.now()}`, clientId: clientB.id, clientNom: clientB.nom,
          date: new Date('2026-03-11T10:00:00Z'), subtotal: 9999, remise: 0, total: 9999, statut: 'LIVREE',
        },
      });
      commandesCreees.push(c1.id, c2.id, c3.id, cB.id);

      // 2 nouveaux clients tenant A en mars, 1 en avril
      for (const d of ['2026-03-05T09:00:00Z', '2026-03-18T09:00:00Z', '2026-04-02T09:00:00Z']) {
        const cl = await prisma.client.create({
          data: { tenantId: tenantAId, nom: `ObjClient ${d}`, type: 'Particulier', createdAt: new Date(d) },
        });
        clientsCrees.push(cl.id);
      }
    });

    afterAll(async () => {
      await prisma.objectif.deleteMany({ where: { tenantId: { in: [tenantAId, tenantBId] }, mois: MOIS } });
      await prisma.commande.deleteMany({ where: { id: { in: commandesCreees } } });
      await prisma.client.deleteMany({ where: { id: { in: clientsCrees } } });
    });

    it('calcule le réalisé du mois côté serveur et filtre par tenant', async () => {
      const resA = await request(app.getHttpServer())
        .get(`/api/v1/objectifs/${MOIS}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(resA.status).toBe(200);
      expect(resA.body.mois).toBe(MOIS);
      expect(resA.body.realise.ca).toBe(3000);
      expect(resA.body.realise.cmds).toBe(2);
      expect(resA.body.realise.clients).toBe(2);

      const resB = await request(app.getHttpServer())
        .get(`/api/v1/objectifs/${MOIS}`)
        .set('Authorization', `Bearer ${tokenB}`);
      expect(resB.status).toBe(200);
      expect(resB.body.realise.ca).toBe(9999);
      expect(resB.body.realise.cmds).toBe(1);
    });

    it('crée puis met à jour un objectif (PUT) sans accepter de réalisé fourni', async () => {
      const put = await request(app.getHttpServer())
        .put(`/api/v1/objectifs/${MOIS}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ ca: 5000, cmds: 10, clients: 3 });
      expect(put.status).toBe(200);
      expect(Number(put.body.objectif.ca)).toBe(5000);

      const injecte = await request(app.getHttpServer())
        .put(`/api/v1/objectifs/${MOIS}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ ca: 5000, realise: { ca: 999999 } });
      expect(injecte.status).toBe(400);

      const maj = await request(app.getHttpServer())
        .put(`/api/v1/objectifs/${MOIS}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ ca: 6000, cmds: 12, clients: 4 });
      expect(maj.status).toBe(200);

      const get = await request(app.getHttpServer())
        .get(`/api/v1/objectifs/${MOIS}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(Number(get.body.objectif.ca)).toBe(6000);
      expect(get.body.objectif.cmds).toBe(12);
      // Le réalisé reste celui calculé par le serveur
      expect(get.body.realise.ca).toBe(3000);
    });

    it('isole les objectifs par tenant', async () => {
      const resB = await request(app.getHttpServer())
        .get(`/api/v1/objectifs/${MOIS}`)
        .set('Authorization', `Bearer ${tokenB}`);
      expect(resB.body.objectif).toBeNull();
    });

    it('refuse un mois invalide', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/objectifs/2026-13')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(res.status).toBe(400);
    });

    it('refuse un rôle CLIENT', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/objectifs/${MOIS}`)
        .set('Authorization', `Bearer ${tokenClient}`);
      expect(res.status).toBe(403);
    });
  });

  describe('S0.9 — exports CSV sûrs et journalisés', () => {
    let adminToken: string;
    let stockToken: string;
    let adminId: string;
    let clientInjectionId: string;
    let userStockId: string;

    beforeAll(async () => {
      const admin = await prisma.user.findFirst({ where: { tenantId: tenantAId, role: 'ADMIN' } });
      if (!admin) throw new Error('Admin de test manquant');
      adminId = admin.id;
      const login = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'admin@chams.ci', password: 'Admin123!' });
      adminToken = login.body.accessToken;

      const bcrypt = require('bcryptjs');
      const passwordHash = await bcrypt.hash('Stock123!', 12);
      const stockUser = await prisma.user.create({
        data: {
          tenantId: tenantAId,
          email: `stock-${Date.now()}@chams.ci`,
          passwordHash,
          nom: 'Stock User',
          prenom: 'Test',
          role: 'GESTIONNAIRE_STOCK',
          actif: true,
        },
      });
      userStockId = stockUser.id;
      const loginStock = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: stockUser.email, password: 'Stock123!' });
      expect(loginStock.status).toBe(200);
      stockToken = loginStock.body.accessToken;

      const client = await prisma.client.create({
        data: {
          tenantId: tenantAId,
          nom: '=HYPERLINK("http://evil","x")',
          type: 'Particulier',
          adresse: '@SUM(1+1)',
          tel: '+2250700000000',
          quartier: '-1+2',
          commune: '\tCOMMUNE',
          notes: '=1+1',
        },
      });
      clientInjectionId = client.id;
    });

    afterAll(async () => {
      if (clientInjectionId) await prisma.client.deleteMany({ where: { id: clientInjectionId } });
      if (userStockId) await prisma.user.deleteMany({ where: { id: userStockId } });
    });

    it('neutralise les formules CSV (= + - @ tab CR) dans les cellules', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/exports/clients')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      const texte = res.text;
      // Chaque cellule dangereuse doit être préfixée par une apostrophe
      expect(texte).toContain('\'=HYPERLINK');
      expect(texte).toContain('\'@SUM');
      expect(texte).toContain('\'+2250700000000');
      expect(texte).toContain('\'-1+2');
      expect(texte).toContain('\'\tCOMMUNE');
      // La cellule neutre ne doit pas être préfixée
      expect(texte).not.toContain("'Particulier");
    });

    it('restreint les rôles selon l’entité exportée', async () => {
      const refuse = await request(app.getHttpServer())
        .get('/api/v1/exports/clients')
        .set('Authorization', `Bearer ${stockToken}`);
      expect(refuse.status).toBe(403);

      const autorise = await request(app.getHttpServer())
        .get('/api/v1/exports/stock')
        .set('Authorization', `Bearer ${stockToken}`);
      expect(autorise.status).toBe(200);
    });

    it('journalise chaque export dans l’audit', async () => {
      const avant = await prisma.auditLog.count({ where: { tenantId: tenantAId, action: 'EXPORT' } });

      const res = await request(app.getHttpServer())
        .get('/api/v1/exports/commandes')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);

      const apres = await prisma.auditLog.count({ where: { tenantId: tenantAId, action: 'EXPORT' } });
      expect(apres).toBe(avant + 1);

      const log = await prisma.auditLog.findFirst({
        where: { tenantId: tenantAId, action: 'EXPORT' },
        orderBy: { createdAt: 'desc' },
      });
      expect(log).toBeTruthy();
      expect(log!.entite).toBe('commandes');
      expect(log!.userId).toBe(adminId);
    });
  });

  describe('S0.10 — XSS, CSP et documents', () => {
    let adminToken: string;
    let clientId: string;
    let produitId: string;
    let commandeId: string;
    const payloadClient = `<script>alert('client')</script>`;
    const payloadAdresse = `"><img src=x onerror=alert('adresse')>`;
    const payloadProduit = `<svg onload=alert('produit')>`;
    const payloadNotes = `<script>alert('notes')</script>`;

    beforeAll(async () => {
      const login = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'admin@chams.ci', password: 'Admin123!' });
      expect(login.status).toBe(200);
      adminToken = login.body.accessToken;

      const client = await prisma.client.create({
        data: {
          tenantId: tenantAId,
          nom: payloadClient,
          type: 'Particulier',
          adresse: payloadAdresse,
          notes: payloadNotes,
        },
      });
      clientId = client.id;

      const produit = await prisma.produit.create({
        data: {
          tenantId: tenantAId,
          nom: payloadProduit,
          categorie: payloadAdresse,
          prixAchatHT: 100,
          prixAchat: 100,
          prixAchatFacture: 100,
          prixVenteHT: 120,
          prixVente: 120,
          marge: 20,
          stock: 10,
        },
      });
      produitId = produit.id;

      const commande = await prisma.commande.create({
        data: {
          tenantId: tenantAId,
          num: `XSS-${Date.now()}`,
          clientId: client.id,
          clientNom: payloadClient,
          date: new Date(),
          subtotal: 0,
          remise: 0,
          total: 0,
          notes: payloadNotes,
        },
      });
      commandeId = commande.id;
    });

    afterAll(async () => {
      if (commandeId) await prisma.commande.deleteMany({ where: { id: commandeId } });
      if (produitId) await prisma.produit.deleteMany({ where: { id: produitId } });
      if (clientId) await prisma.client.deleteMany({ where: { id: clientId } });
    });

    it('applique une CSP avec script-src \'self\'', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/clients')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      const csp = res.headers['content-security-policy'] || '';
      expect(csp).toContain("script-src 'self'");
      expect(csp).not.toContain("script-src 'unsafe-inline'");
    });

    it('conserve les payloads XSS comme données texte, jamais comme HTML', async () => {
      const clients = await request(app.getHttpServer())
        .get('/api/v1/clients?limit=300')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(clients.status).toBe(200);
      expect(clients.headers['content-type']).toMatch(/application\/json/);
      expect(clients.text).toContain(payloadClient);
      expect(clients.text).toContain(payloadAdresse);

      const produits = await request(app.getHttpServer())
        .get('/api/v1/produits?limit=300')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(produits.status).toBe(200);
      expect(produits.headers['content-type']).toMatch(/application\/json/);
      expect(produits.text).toContain(payloadProduit);

      const commande = await request(app.getHttpServer())
        .get(`/api/v1/commandes/${commandeId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(commande.status).toBe(200);
      expect(commande.text).toContain(payloadNotes);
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

  describe('S0.5 — ValidationPipe global et DTO stricts', () => {
    let adminToken: string;
    const id = '00000000-0000-0000-0000-000000000000';
    const champInterdit = '__s0_5_inconnu';

    beforeAll(async () => {
      const login = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'admin@chams.ci', password: 'Admin123!' });
      expect(login.status).toBe(200);
      adminToken = login.body.accessToken;
    });

    const routes: Array<[string, string, boolean]> = [
      // [méthode, chemin, authentification requise]
      ['post', '/api/v1/auth/register', false],
      ['post', '/api/v1/auth/login', false],
      ['post', '/api/v1/auth/refresh', false],
      ['post', '/api/v1/auth/logout', true],
      ['post', '/api/v1/clients', true],
      [`patch`, `/api/v1/clients/${id}`, true],
      ['post', '/api/v1/produits', true],
      [`patch`, `/api/v1/produits/${id}`, true],
      ['post', `/api/v1/produits/${id}/stock`, true],
      ['post', '/api/v1/fournisseurs', true],
      [`patch`, `/api/v1/fournisseurs/${id}`, true],
      ['post', '/api/v1/achats', true],
      ['post', '/api/v1/comptabilite/ecritures', true],
      ['post', '/api/v1/livraisons', true],
      ['post', '/api/v1/notifications', true],
      ['patch', '/api/v1/parametres', true],
      ['post', '/api/v1/tresorerie/comptes', true],
      ['post', '/api/v1/tresorerie/mouvements', true],
      ['post', '/api/v1/tresorerie/transfert', true],
      ['post', '/api/v1/utilisateurs', true],
      [`patch`, `/api/v1/utilisateurs/${id}`, true],
      [`patch`, `/api/v1/utilisateurs/${id}/mot-de-passe`, true],
      ['post', `/api/v1/utilisateurs/${id}/valider-client`, true],
      ['post', '/api/v1/proformas', true],
      [`patch`, `/api/v1/proformas/${id}`, true],
      [`patch`, `/api/v1/proformas/${id}/statut`, true],
      ['post', '/api/v1/sync/push', true],
      ['post', '/api/v1/whatsapp/message', true],
      ['post', '/api/v1/whatsapp/journal', true],
      ['post', '/api/v1/approvisionnements/generer', true],
      ['post', '/api/v1/commandes', true],
      [`patch`, `/api/v1/commandes/${id}/statut`, true],
      [`patch`, `/api/v1/commandes/${id}/paiement`, true],
      ['post', '/api/v1/paiements', true],
      ['put', '/api/v1/objectifs/2026-01', true],
    ];

    it.each(routes)(
      'refuse une propriété inconnue sur %s %s',
      async (method, chemin, authentifie) => {
        let req = (request(app.getHttpServer()) as any)[method](chemin);
        if (authentifie) req = req.set('Authorization', `Bearer ${adminToken}`);
        const res = await req.send({ [champInterdit]: 'x' });

        expect(res.status).toBe(400);
        expect(JSON.stringify(res.body.message)).toContain(champInterdit);
      },
    );
  });

  describe('S0.6 — isolation PostgreSQL (RLS forcée)', () => {
    let adminToken: string;
    let appPrisma: PrismaClient;
    const tablesAvecTenant = [
      'parametres_entreprise',
      'users',
      'clients',
      'produits',
      'mouvements_stock',
      'commandes',
      'paiements',
      'fournisseurs',
      'achats',
      'livraisons',
      'proformas',
      'ecritures_comptables',
      'comptes_bancaires',
      'mouvements_tresorerie',
      'notifications',
      'audit_logs',
      'sync_operations',
      'objectifs',
      'inventaires',
    ];

    beforeAll(async () => {
      const login = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'admin@chams.ci', password: 'Admin123!' });
      expect(login.status).toBe(200);
      adminToken = login.body.accessToken;
      appPrisma = new PrismaClient({
        datasources: { db: { url: process.env.DATABASE_URL } },
      });
    });

    afterAll(async () => {
      if (appPrisma) await appPrisma.$disconnect();
    });

    it('utilise un rôle applicatif non superuser, non BYPASSRLS et non propriétaire', async () => {
      const [role] = await appPrisma.$queryRawUnsafe<any[]>(
        `SELECT current_user AS username, rolsuper, rolbypassrls, rolcreatedb, rolcreaterole
           FROM pg_roles WHERE rolname = current_user`,
      );
      expect(role.rolsuper).toBe(false);
      expect(role.rolbypassrls).toBe(false);

      const [proprietaire] = await appPrisma.$queryRawUnsafe<any[]>(
        `SELECT pg_get_userbyid(c.relowner) AS proprietaire
           FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
          WHERE n.nspname = 'public' AND c.relname = 'clients'`,
      );
      expect(proprietaire.proprietaire).not.toBe(role.username);
    });

    it('force RLS sur toutes les tables à tenantId', async () => {
      const lignes = await appPrisma.$queryRawUnsafe<any[]>(
        `SELECT relname, relrowsecurity, relforcerowsecurity
           FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
          WHERE n.nspname = 'public' AND relname = ANY($1::text[])`,
        tablesAvecTenant,
      );
      expect(lignes).toHaveLength(tablesAvecTenant.length);
      for (const ligne of lignes) {
        expect({ table: ligne.relname, enable: ligne.relrowsecurity }).toEqual({
          table: ligne.relname,
          enable: true,
        });
        expect({ table: ligne.relname, force: ligne.relforcerowsecurity }).toEqual({
          table: ligne.relname,
          force: true,
        });
      }
    });

    it('isole les lignes en SQL direct selon app.tenant_id (SET LOCAL)', async () => {
      const compter = (tenantId: string, cible: string) =>
        appPrisma.$transaction(async (tx) => {
          await tx.$executeRawUnsafe(`SELECT set_config('app.tenant_id', $1, true)`, tenantId);
          const [ligne] = await tx.$queryRawUnsafe<any[]>(
            `SELECT COUNT(*)::int AS n FROM clients WHERE "tenantId" = $1`,
            cible,
          );
          return ligne.n as number;
        });

      const clientsA = await prisma.client.count({ where: { tenantId: tenantAId } });
      const clientsB = await prisma.client.count({ where: { tenantId: tenantBId } });
      expect(clientsA).toBeGreaterThan(0);
      expect(clientsB).toBeGreaterThan(0);

      expect(await compter(tenantAId, tenantAId)).toBe(clientsA);
      expect(await compter(tenantAId, tenantBId)).toBe(0);
      expect(await compter(tenantBId, tenantBId)).toBe(clientsB);
      expect(await compter(tenantBId, tenantAId)).toBe(0);
    });

    it('refuse une insertion cross-tenant malgré app.tenant_id', async () => {
      await expect(
        appPrisma.$transaction(async (tx) => {
          await tx.$executeRawUnsafe(`SELECT set_config('app.tenant_id', $1, true)`, tenantAId);
          await tx.client.create({
            data: { tenantId: tenantBId, nom: 'Intrusion RLS', type: 'Particulier' },
          });
        }),
      ).rejects.toThrow();
    });

    it('refuse un tenantId de requête différent du JWT (TenantGuard global)', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/clients?tenantId=${tenantBId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(403);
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

    it("utilise DEFAULT_TENANT_SLUG sur un hôte d'hébergement (ex. Railway)", async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .set('Host', 'chams-platform-production.up.railway.app')
        .send({ email: 'admin@chams.ci', password: 'Admin123!' });

      expect(res.status).toBe(200);
      expect(res.body.user.tenantId).toBe(tenantAId);
    });
  });
});
