import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaClient } from '@prisma/client';

/**
 * Tests e2e Phase 2 :
 * - WhatsApp clients (modÃ¨les, gÃ©nÃ©ration de message, journalisation)
 * - Commandes fournisseur automatiques (suggestions + gÃ©nÃ©ration)
 * - Feuille de tournÃ©e
 * - Proposition commerciale
 * - Exports CSV
 *
 * Les donnÃ©es crÃ©Ã©es (achat, livraison, logs d'audit) sont supprimÃ©es en fin
 * de suite pour rendre les tests rejouables Ã  l'infini.
 */
describe('Phase 2 â€” WhatsApp, approvisionnements, tournÃ©es, exports (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let authToken: string;
  let tenantId: string;
  let achatId: string | null = null;
  let livraisonId: string | null = null;
  let commandeTestId: string | null = null;
  let statutCommandeAvant: string | null = null;
  let auditWhatsappId: string | null = null;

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
    if (!tenant) throw new Error('Tenant de dÃ©monstration introuvable (slug: chams-demo)');
    tenantId = tenant.id;

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'admin@chams.ci', password: 'Admin123!' });
    authToken = loginRes.body.accessToken;
  });

  afterAll(async () => {
    try {
      if (achatId) {
        await prisma.ligneAchat.deleteMany({ where: { achatId } });
        await prisma.auditLog.deleteMany({ where: { action: 'COMMANDE_FOURNISSEUR_AUTO', entiteId: achatId } });
        await prisma.achat.deleteMany({ where: { id: achatId } });
      }
      if (livraisonId) {
        await prisma.livraison.deleteMany({ where: { id: livraisonId } });
      }
      if (commandeTestId && statutCommandeAvant) {
        await prisma.commande.update({
          where: { id: commandeTestId },
          data: { statut: statutCommandeAvant as any },
        });
      }
      if (auditWhatsappId) {
        await prisma.auditLog.deleteMany({ where: { id: auditWhatsappId } });
      }
    } finally {
      await prisma.$disconnect();
      await app.close();
    }
  });

  const auth = () => ({ Authorization: `Bearer ${authToken}` });

  describe('WhatsApp clients', () => {
    it('expose les modÃ¨les de messages', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/whatsapp/modeles')
        .set(auth());

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThanOrEqual(6);
      expect(res.body[0]).toHaveProperty('id');
      expect(res.body[0]).toHaveProperty('template');
    });

    it('liste les clients avec leur solde et derniÃ¨re commande', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/whatsapp/clients')
        .set(auth());

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThan(0);
      expect(res.body[0]).toHaveProperty('solde');
      expect(res.body[0]).toHaveProperty('nbCommandes');
    });

    it('gÃ©nÃ¨re un message contextualisÃ© et un lien wa.me', async () => {
      const clientsRes = await request(app.getHttpServer())
        .get('/api/v1/whatsapp/clients')
        .set(auth());
      const client = clientsRes.body.find((c: any) => !!c.tel);
      expect(client).toBeDefined();

      const res = await request(app.getHttpServer())
        .post('/api/v1/whatsapp/message')
        .set(auth())
        .send({ clientId: client.id, modeleId: 'relance' });

      expect(res.status).toBe(201);
      expect(res.body.message).toContain('Bonjour');
      expect(res.body.message).toContain('Chams');
      expect(res.body.lien).toContain('https://wa.me/225');
      expect(res.body.lien).toContain('text=');
    });

    it('journalise un message envoyÃ©', async () => {
      const clientsRes = await request(app.getHttpServer())
        .get('/api/v1/whatsapp/clients')
        .set(auth());
      const client = clientsRes.body.find((c: any) => !!c.tel);

      const res = await request(app.getHttpServer())
        .post('/api/v1/whatsapp/journal')
        .set(auth())
        .send({
          clientId: client.id,
          modeleId: 'relance',
          telephone: client.tel,
          message: 'Message de test e2e Phase 2',
        });

      expect(res.status).toBe(201);
      expect(res.body.action).toBe('WHATSAPP_ENVOI');
      auditWhatsappId = res.body.id;

      const historique = await request(app.getHttpServer())
        .get('/api/v1/whatsapp/historique?limit=10')
        .set(auth());
      expect(historique.status).toBe(200);
      expect(historique.body.some((log: any) => log.id === auditWhatsappId)).toBe(true);
    });
  });

  describe('Commandes fournisseur automatiques', () => {
    it('regroupe les produits sous seuil par fournisseur', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/approvisionnements/suggestions')
        .set(auth());

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('fournisseurs');
      expect(res.body).toHaveProperty('resume');
      expect(Array.isArray(res.body.fournisseurs)).toBe(true);
      if (res.body.fournisseurs.length) {
        const groupe = res.body.fournisseurs[0];
        expect(groupe).toHaveProperty('produits');
        expect(groupe).toHaveProperty('coutTotal');
      }
    });

    it('gÃ©nÃ¨re une commande fournisseur Ã  rÃ©ceptionner', async () => {
      const produitsRes = await request(app.getHttpServer())
        .get('/api/v1/produits?limit=1')
        .set(auth());
      const produit = produitsRes.body.data[0];
      expect(produit).toBeDefined();

      const res = await request(app.getHttpServer())
        .post('/api/v1/approvisionnements/generer')
        .set(auth())
        .send({
          commandes: [
            {
              notes: 'Test e2e Phase 2',
              lignes: [
                {
                  produitId: produit.id,
                  qte: 2,
                  prixUnit: Number(produit.prixAchat),
                },
              ],
            },
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body.resume.nbCommandes).toBe(1);
      expect(res.body.commandes[0].modePaiement).toBe('CREDIT');
      achatId = res.body.commandes[0].id;
    });

    it('refuse une commande sans ligne', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/approvisionnements/generer')
        .set(auth())
        .send({ commandes: [{ lignes: [] }] });

      expect(res.status).toBe(400);
    });
  });

  describe('Feuille de tournÃ©e', () => {
    it('crÃ©e une tournÃ©e et gÃ©nÃ¨re la feuille du livreur', async () => {
      const commandesRes = await request(app.getHttpServer())
        .get('/api/v1/commandes?limit=1')
        .set(auth());
      const commande = commandesRes.body.data[0];
      expect(commande).toBeDefined();
      commandeTestId = commande.id;
      statutCommandeAvant = commande.statut;

      const creation = await request(app.getHttpServer())
        .post('/api/v1/livraisons')
        .set(auth())
        .send({
          cmdIds: [commande.id],
          total: Number(commande.total),
          commission: 500,
          carburant: 1000,
        });

      expect(creation.status).toBe(201);
      livraisonId = creation.body.id;

      const res = await request(app.getHttpServer())
        .get(`/api/v1/rapports/feuille-tournee/${livraisonId}`)
        .set(auth());

      expect(res.status).toBe(200);
      expect(res.body.livraison.id).toBe(livraisonId);
      expect(res.body.commandes.length).toBe(1);
      expect(res.body.commandes[0].client).toBeDefined();
      expect(res.body.resume.nbCommandes).toBe(1);
      expect(res.body.resume.montantAEncaisser).toBeGreaterThanOrEqual(0);
    });

    it('retourne 404 pour une tournÃ©e inconnue', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/rapports/feuille-tournee/00000000-0000-0000-0000-000000000000')
        .set(auth());

      expect(res.status).toBe(404);
    });
  });

  describe('Proposition commerciale', () => {
    it('propose les produits habituels du client', async () => {
      const clientsRes = await request(app.getHttpServer())
        .get('/api/v1/clients?limit=1')
        .set(auth());
      const client = clientsRes.body.data[0];

      const res = await request(app.getHttpServer())
        .get(`/api/v1/rapports/proposition/${client.id}`)
        .set(auth());

      expect(res.status).toBe(200);
      expect(res.body.client.id).toBe(client.id);
      expect(Array.isArray(res.body.lignes)).toBe(true);
      expect(res.body.lignes.length).toBeGreaterThan(0);
      expect(res.body.lignes[0]).toHaveProperty('prixUnit');
      expect(res.body.lignes[0]).toHaveProperty('stockDisponible');
    });
  });

  describe('Exports CSV', () => {
    it('liste les entitÃ©s exportables', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/exports')
        .set(auth());

      expect(res.status).toBe(200);
      expect(res.body.map((e: any) => e.id)).toEqual(
        expect.arrayContaining(['clients', 'produits', 'commandes', 'achats', 'stock']),
      );
    });

    it('exporte les clients en CSV UTF-8 avec point-virgule', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/exports/clients')
        .set(auth());

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.headers['content-disposition']).toContain('attachment');
      expect(res.text.charCodeAt(0)).toBe(0xfeff);
      expect(res.text.split('\r\n')[0]).toContain(';');
      expect(res.text.split('\r\n')[0]).toContain('Nom');
    });

    it('rejette une entitÃ© inconnue', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/exports/inconnu')
        .set(auth());

      expect(res.status).toBe(400);
    });
  });
});
