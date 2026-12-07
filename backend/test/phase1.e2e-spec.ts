import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaClient } from '@prisma/client';

/**
 * Tests e2e Phase 1 :
 * - ParamÃ¨tres entreprise
 * - Gestion des utilisateurs (lecture + absence de fuite du hash)
 * - Proformas : crÃ©ation, liste, conversion en commande
 * - Bon de livraison
 * - Rapport mensuel
 *
 * Les donnÃ©es crÃ©Ã©es (proforma, commande, rÃ©servation de stock) sont
 * supprimÃ©es en fin de suite pour rendre les tests rejouables Ã  l'infini.
 */
describe('Phase 1 â€” Documents & administration (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let authToken: string;
  let tenantId: string;
  let proformaId: string;
  let commandeId: string;
  let clientId: string;
  let totalProforma: number;
  let parametresAvant: { telephone: string | null; tvaTaux: any } | null = null;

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

    const parametres = await prisma.parametresEntreprise.findUnique({ where: { tenantId } });
    if (parametres) {
      parametresAvant = { telephone: parametres.telephone, tvaTaux: parametres.tvaTaux };
    }

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'admin@chams.ci', password: 'Admin123!' });
    authToken = loginRes.body.accessToken;
  });

  afterAll(async () => {
    // Nettoyage : libÃ¨re la rÃ©servation de stock, supprime commande + proforma
    try {
      if (commandeId) {
        const commande = await prisma.commande.findUnique({
          where: { id: commandeId },
          include: { lignes: true },
        });
        if (commande) {
          for (const ligne of commande.lignes) {
            const produit = await prisma.produit.findUnique({ where: { id: ligne.produitId } });
            await prisma.produit.update({
              where: { id: ligne.produitId },
              data: {
                stockReserve: Math.max(0, (produit?.stockReserve ?? 0) - ligne.qte),
              },
            });
          }
          await prisma.mouvementStock.deleteMany({ where: { reference: commande.num } });
          await prisma.commande.delete({ where: { id: commande.id } });
        }
      }
      if (proformaId) {
        await prisma.proforma.deleteMany({ where: { id: proformaId } });
      }
      if (clientId && totalProforma) {
        const client = await prisma.client.findUnique({ where: { id: clientId } });
        if (client) {
          await prisma.client.update({
            where: { id: clientId },
            data: { caTotal: Math.max(0, Number(client.caTotal) - totalProforma) },
          });
        }
      }
      if (parametresAvant) {
        await prisma.parametresEntreprise.update({
          where: { tenantId },
          data: {
            telephone: parametresAvant.telephone,
            tvaTaux: parametresAvant.tvaTaux,
          },
        });
      }
    } finally {
      await prisma.$disconnect();
      await app.close();
    }
  });

  const auth = () => ({ Authorization: `Bearer ${authToken}` });

  describe('ParamÃ¨tres entreprise', () => {
    it('retourne les paramÃ¨tres du tenant', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/parametres')
        .set(auth());

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('nomEntreprise');
      expect(res.body).toHaveProperty('prefixeProforma');
    });

    it('met Ã  jour les paramÃ¨tres', async () => {
      const res = await request(app.getHttpServer())
        .patch('/api/v1/parametres')
        .set(auth())
        .send({ telephone: '+225 07 00 00 00 01', tvaTaux: 18 });

      expect(res.status).toBe(200);
      expect(res.body.telephone).toBe('+225 07 00 00 00 01');
      expect(Number(res.body.tvaTaux)).toBe(18);
    });
  });

  describe('Utilisateurs', () => {
    it('liste les utilisateurs sans exposer le hash de mot de passe', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/utilisateurs')
        .set(auth());

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThan(0);
      for (const user of res.body) {
        expect(user).not.toHaveProperty('passwordHash');
      }
    });

    it('refuse la crÃ©ation sans mot de passe valide', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/utilisateurs')
        .set(auth())
        .send({
          email: `court-${Date.now()}@chams.ci`,
          nom: 'Test',
          prenom: 'Court',
          password: '123',
          role: 'COMMERCIAL',
        });

      expect(res.status).toBe(400);
    });
  });

  describe('Proformas & bon de livraison', () => {
    it('crÃ©e une proforma avec calcul serveur du total', async () => {
      const clientsRes = await request(app.getHttpServer())
        .get('/api/v1/clients?limit=1')
        .set(auth());
      const client = clientsRes.body.data[0];
      expect(client).toBeDefined();
      clientId = client.id;

      const produitsRes = await request(app.getHttpServer())
        .get('/api/v1/produits?limit=500')
        .set(auth());
      // Produit avec le plus de stock disponible pour Ã©viter toute rupture
      const produit = produitsRes.body.data
        .filter((p: any) => Number(p.stock) - Number(p.stockReserve || 0) >= 5)
        .sort(
          (a: any, b: any) =>
            Number(b.stock) - Number(b.stockReserve || 0) -
            (Number(a.stock) - Number(a.stockReserve || 0)),
        )[0];
      expect(produit).toBeDefined();

      const res = await request(app.getHttpServer())
        .post('/api/v1/proformas')
        .set(auth())
        .send({
          clientId: client.id,
          date: new Date().toISOString().slice(0, 10),
          validite: 15,
          remise: 100,
          notes: 'Test e2e Phase 1',
          lignes: [
            {
              produitId: produit.id,
              produitNom: produit.nom,
              qte: 1,
              prixUnit: Number(produit.prixVente),
              typePrix: 'public',
            },
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('id');
      expect(res.body).toHaveProperty('ref');
      const attendu = Number(produit.prixVente) - 100;
      expect(Number(res.body.total)).toBe(attendu);
      totalProforma = attendu;
      proformaId = res.body.id;
    });

    it('liste la proforma crÃ©Ã©e', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/proformas?limit=100')
        .set(auth());

      expect(res.status).toBe(200);
      expect(res.body.data.some((p: any) => p.id === proformaId)).toBe(true);
    });

    it('convertit la proforma en commande ferme', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/proformas/${proformaId}/convertir`)
        .set(auth());

      expect(res.status).toBe(201);
      expect(res.body.statut).toBe('EN_ATTENTE_VALIDATION');
      expect(res.body.lignes.length).toBeGreaterThan(0);
      commandeId = res.body.id;
    });

    it('refuse une double conversion', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/proformas/${proformaId}/convertir`)
        .set(auth());

      expect(res.status).toBe(400);
    });

    it('gÃ©nÃ¨re le bon de livraison de la commande', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/rapports/bon-livraison/${commandeId}`)
        .set(auth());

      expect(res.status).toBe(200);
      expect(res.body.commande.id).toBe(commandeId);
      expect(res.body.commande.lignes.length).toBeGreaterThan(0);
      expect(res.body).toHaveProperty('entreprise');
    });
  });

  describe('Rapport mensuel', () => {
    it('retourne les mois disponibles', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/rapports/mois-disponibles')
        .set(auth());

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThan(0);
      expect(res.body[0]).toHaveProperty('valeur');
      expect(res.body[0]).toHaveProperty('libelle');
    });

    it('calcule le rapport mensuel', async () => {
      const mois = new Date().toISOString().slice(0, 7);
      const res = await request(app.getHttpServer())
        .get(`/api/v1/rapports/mensuel?mois=${mois}`)
        .set(auth());

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('ca');
      expect(res.body).toHaveProperty('benefice');
      expect(res.body).toHaveProperty('marge');
      expect(res.body).toHaveProperty('topClients');
      expect(res.body).toHaveProperty('topProduits');
      expect(Array.isArray(res.body.evolution)).toBe(true);
    });

    it('rejette un mois invalide', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/rapports/mensuel?mois=invalide')
        .set(auth());

      expect(res.status).toBe(400);
    });
  });
});
