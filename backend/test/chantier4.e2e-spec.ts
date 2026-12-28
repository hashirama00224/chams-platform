import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaClient } from '@prisma/client';

/**
 * Tests e2e Chantier 4 (traçabilité du stock et achats) :
 * - historique des mouvements de stock (filtres, recherche, dates, pagination, rôles)
 * - traçabilité des variations de stock : création produit, modification fiche,
 *   ajustement manuel, import CSV (aperçu / création / mise à jour)
 * - achat : contrôle d'appartenance des produits, total recalculé,
 *   suppression qui rend le stock et trace la sortie (refus si stock consommé)
 * - commande fournisseur générée : suppression ne retire que les quantités reçues
 *
 * Toutes les données créées sont supprimées en fin de suite.
 */
describe('Chantier 4 — traçabilité du stock et achats (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let adminToken: string;
  let clientToken: string;
  let tenantId: string;
  let adminUserId: string;
  const prefixe = `ZZ-C4-${Date.now()}`;
  const debutSuite = new Date();
  const produitIds: string[] = [];
  const achatIds: string[] = [];

  const auth = () => ({ Authorization: `Bearer ${adminToken}` });
  const http = () => request(app.getHttpServer());

  async function creerProduit(suffixe: string, stock = 0, extra: Record<string, any> = {}) {
    const res = await http()
      .post('/api/v1/produits')
      .set(auth())
      .send({
        nom: `${prefixe}-${suffixe}`,
        categorie: 'Test',
        prixAchat: 1000,
        prixVente: 1500,
        prixAchatHT: 1000,
        prixAchatFacture: 1000,
        prixVenteHT: 1500,
        stock,
        seuilAlerte: 5,
        ...extra,
      });
    expect(res.status).toBe(201);
    produitIds.push(res.body.id);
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

    const loginAdmin = await http()
      .post('/api/v1/auth/login')
      .send({ email: 'admin@chams.ci', password: 'Admin123!' });
    adminToken = loginAdmin.body.accessToken;

    const loginClient = await http()
      .post('/api/v1/auth/login')
      .send({ email: 'client@test.ci', password: 'Client123!' });
    clientToken = loginClient.body.accessToken;

    const admin = await prisma.user.findFirst({ where: { tenantId, email: 'admin@chams.ci' } });
    adminUserId = admin!.id;
  });

  afterAll(async () => {
    try {
      await prisma.auditLog.deleteMany({
        where: {
          OR: [
            { entiteId: { in: achatIds } },
            { tenantId, action: 'IMPORT_CSV', createdAt: { gte: debutSuite } },
          ],
        },
      });
      await prisma.mouvementStock.deleteMany({
        where: {
          OR: [{ produitId: { in: produitIds } }, { reference: { in: achatIds } }],
        },
      });
      await prisma.ligneAchat.deleteMany({
        where: {
          OR: [{ produitId: { in: produitIds } }, { achatId: { in: achatIds } }],
        },
      });
      await prisma.achat.deleteMany({ where: { id: { in: achatIds } } });
      await prisma.produit.deleteMany({ where: { id: { in: produitIds } } });
      await prisma.produit.deleteMany({ where: { tenantId, nom: { startsWith: prefixe } } });
    } finally {
      await prisma.$disconnect();
      await app.close();
    }
  });

  describe('Historique des mouvements de stock', () => {
    it('trace création, modification de fiche et ajustement manuel, avec filtres et rôles', async () => {
      const produit = await creerProduit('historique', 10, { codeBarres: `${prefixe}-HIST` });

      const initiaux = await prisma.mouvementStock.findMany({ where: { produitId: produit.id } });
      expect(initiaux).toHaveLength(1);
      expect(initiaux[0]).toMatchObject({
        type: 'ENTREE',
        quantite: 10,
        utilisateurId: adminUserId,
      });

      const hausse = await http()
        .patch(`/api/v1/produits/${produit.id}`)
        .set(auth())
        .send({ stock: 13 });
      expect(hausse.status).toBe(200);

      // Même stock (ou stock non fourni) : aucun mouvement supplémentaire.
      const renommage = await http()
        .patch(`/api/v1/produits/${produit.id}`)
        .set(auth())
        .send({ nom: `${prefixe}-historique-renomme`, stock: 13 });
      expect(renommage.status).toBe(200);
      const sansStock = await http()
        .patch(`/api/v1/produits/${produit.id}`)
        .set(auth())
        .send({ prixVente: 1600 });
      expect(sansStock.status).toBe(200);

      let mouvements = await prisma.mouvementStock.findMany({
        where: { produitId: produit.id },
        orderBy: { createdAt: 'asc' },
      });
      expect(mouvements).toHaveLength(2);
      expect(mouvements[1]).toMatchObject({
        type: 'AJUSTEMENT',
        quantite: 3,
        utilisateurId: adminUserId,
      });

      const baisse = await http()
        .patch(`/api/v1/produits/${produit.id}`)
        .set(auth())
        .send({ stock: 8 });
      expect(baisse.status).toBe(200);

      const sortie = await http()
        .post(`/api/v1/produits/${produit.id}/stock`)
        .set(auth())
        .send({ quantite: -3, type: 'SORTIE', motif: `Casse ${prefixe}` });
      expect(sortie.status).toBe(201);
      expect(sortie.body.stock).toBe(5);

      const hist = await http()
        .get(`/api/v1/stock/mouvements?produitId=${produit.id}`)
        .set(auth());
      expect(hist.status).toBe(200);
      expect(hist.body.meta).toMatchObject({ page: 1, total: 4, totalPages: 1 });
      expect(hist.body.data).toHaveLength(4);
      expect(hist.body.data[0]).toMatchObject({
        type: 'SORTIE',
        quantite: -3,
        motif: `Casse ${prefixe}`,
      });
      expect(hist.body.data[0].produit).toMatchObject({
        id: produit.id,
        nom: `${prefixe}-historique-renomme`,
      });
      expect(hist.body.data[0].utilisateur).toMatchObject({
        id: adminUserId,
        email: 'admin@chams.ci',
      });
      expect(hist.body.resume.ENTREE).toMatchObject({ nb: 1, quantite: 10 });
      expect(hist.body.resume.AJUSTEMENT).toMatchObject({ nb: 2, quantite: -2 });
      expect(hist.body.resume.SORTIE).toMatchObject({ nb: 1, quantite: -3 });

      // Filtre par type
      const ajustements = await http()
        .get(`/api/v1/stock/mouvements?produitId=${produit.id}&type=AJUSTEMENT`)
        .set(auth());
      expect(ajustements.status).toBe(200);
      expect(ajustements.body.meta.total).toBe(2);
      expect(ajustements.body.data.every((m: any) => m.type === 'AJUSTEMENT')).toBe(true);

      // Recherche (nom du produit, motif, référence)
      const parPrefixe = await http()
        .get(`/api/v1/stock/mouvements?search=${encodeURIComponent(prefixe)}`)
        .set(auth());
      expect(parPrefixe.status).toBe(200);
      expect(parPrefixe.body.meta.total).toBe(4);
      const parMotif = await http()
        .get(`/api/v1/stock/mouvements?search=${encodeURIComponent(`Casse ${prefixe}`)}`)
        .set(auth());
      expect(parMotif.body.meta.total).toBe(1);

      // Filtre de dates
      const aujourdHui = new Date().toISOString().slice(0, 10);
      const jour = await http()
        .get(`/api/v1/stock/mouvements?produitId=${produit.id}&debut=${aujourdHui}&fin=${aujourdHui}`)
        .set(auth());
      expect(jour.status).toBe(200);
      expect(jour.body.meta.total).toBe(4);
      const demain = new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 10);
      const futur = await http()
        .get(`/api/v1/stock/mouvements?produitId=${produit.id}&debut=${demain}`)
        .set(auth());
      expect(futur.body.meta.total).toBe(0);

      // Pagination
      const page2 = await http()
        .get(`/api/v1/stock/mouvements?produitId=${produit.id}&limit=2&page=2`)
        .set(auth());
      expect(page2.status).toBe(200);
      expect(page2.body.data).toHaveLength(2);
      expect(page2.body.meta).toMatchObject({ page: 2, limit: 2, total: 4, totalPages: 2 });

      // Validation et contrôle des rôles
      const typeInvalide = await http()
        .get('/api/v1/stock/mouvements?type=INCONNU')
        .set(auth());
      expect(typeInvalide.status).toBe(400);
      const dateInvalide = await http()
        .get('/api/v1/stock/mouvements?debut=pas-une-date')
        .set(auth());
      expect(dateInvalide.status).toBe(400);
      const anonyme = await http().get('/api/v1/stock/mouvements');
      expect(anonyme.status).toBe(401);
      const client = await http()
        .get('/api/v1/stock/mouvements')
        .set({ Authorization: `Bearer ${clientToken}` });
      expect(client.status).toBe(403);
    });
  });

  describe('Import CSV', () => {
    it('trace le stock initial et les variations issues de l’import, sans effet en aperçu', async () => {
      const nomCsv = `${prefixe}-CSV`;
      const codeCsv = `${prefixe}-CODE`;
      const csvCreation = `nom;codeBarres;stock;prixAchat;prixVente\n${nomCsv};${codeCsv};7;1000;1600`;

      const apercu = await http()
        .post('/api/v1/imports/csv')
        .set(auth())
        .send({ type: 'produits', csvData: csvCreation, dryRun: true });
      expect(apercu.status).toBe(201);
      expect(apercu.body).toMatchObject({ total: 1, crees: 1, dryRun: true });
      expect(await prisma.produit.findFirst({ where: { tenantId, codeBarres: codeCsv } })).toBeNull();

      const reel = await http()
        .post('/api/v1/imports/csv')
        .set(auth())
        .send({ type: 'produits', csvData: csvCreation });
      expect(reel.status).toBe(201);
      expect(reel.body).toMatchObject({ crees: 1, misAJour: 0 });

      const produit = await prisma.produit.findFirst({ where: { tenantId, codeBarres: codeCsv } });
      expect(produit).not.toBeNull();
      produitIds.push(produit!.id);
      expect(produit!.stock).toBe(7);

      let mvts = await prisma.mouvementStock.findMany({ where: { produitId: produit!.id } });
      expect(mvts).toHaveLength(1);
      expect(mvts[0]).toMatchObject({
        type: 'ENTREE',
        quantite: 7,
        motif: 'Stock initial (import CSV)',
        utilisateurId: adminUserId,
      });

      const csvMaj = `codeBarres;nom;stock\n${codeCsv};${nomCsv};10`;
      const maj = await http()
        .post('/api/v1/imports/csv')
        .set(auth())
        .send({ type: 'produits', csvData: csvMaj });
      expect(maj.status).toBe(201);
      expect(maj.body).toMatchObject({ crees: 0, misAJour: 1 });
      expect((await prisma.produit.findUnique({ where: { id: produit!.id } }))!.stock).toBe(10);

      mvts = await prisma.mouvementStock.findMany({
        where: { produitId: produit!.id },
        orderBy: { createdAt: 'asc' },
      });
      expect(mvts).toHaveLength(2);
      expect(mvts[1]).toMatchObject({
        type: 'AJUSTEMENT',
        quantite: 3,
        motif: 'Import CSV',
        utilisateurId: adminUserId,
      });

      // Sans colonne stock : les prix changent mais aucun mouvement n'est créé.
      const csvPrix = `codeBarres;nom;prixVente\n${codeCsv};${nomCsv};1700`;
      const majPrix = await http()
        .post('/api/v1/imports/csv')
        .set(auth())
        .send({ type: 'produits', csvData: csvPrix });
      expect(majPrix.status).toBe(201);
      expect(majPrix.body).toMatchObject({ misAJour: 1 });
      mvts = await prisma.mouvementStock.findMany({ where: { produitId: produit!.id } });
      expect(mvts).toHaveLength(2);
    });
  });

  describe('Achats et annulation', () => {
    it('vérifie les produits, recalcule le total et rend le stock à la suppression', async () => {
      const produit = await creerProduit('achat', 10);

      const creation = await http()
        .post('/api/v1/achats')
        .set(auth())
        .send({
          date: new Date().toISOString(),
          modePaiement: 'ESPECES',
          notes: 'Achat test',
          total: 1, // volontairement faux : le serveur recalcule
          lignes: [{ produitId: produit.id, qte: 5, prixUnit: 1000 }],
        });
      expect(creation.status).toBe(201);
      expect(creation.body.total).toBe(5000);
      const achatId = creation.body.id;
      achatIds.push(achatId);

      let p = await prisma.produit.findUnique({ where: { id: produit.id } });
      expect(p!.stock).toBe(15);
      const entree = await prisma.mouvementStock.findFirst({
        where: { produitId: produit.id, reference: achatId, type: 'ENTREE' },
      });
      expect(entree).toMatchObject({ quantite: 5, utilisateurId: adminUserId });

      // Produit inconnu / d'un autre établissement : refusé, aucun stock modifié.
      const etranger = await http()
        .post('/api/v1/achats')
        .set(auth())
        .send({
          lignes: [{ produitId: '00000000-0000-0000-0000-000000000000', qte: 5, prixUnit: 1000 }],
        });
      expect(etranger.status).toBe(400);
      p = await prisma.produit.findUnique({ where: { id: produit.id } });
      expect(p!.stock).toBe(15);

      // Suppression : le stock revient à 10 et la sortie est tracée.
      const suppression = await http().delete(`/api/v1/achats/${achatId}`).set(auth());
      expect(suppression.status).toBe(200);
      p = await prisma.produit.findUnique({ where: { id: produit.id } });
      expect(p!.stock).toBe(10);
      const sortie = await prisma.mouvementStock.findFirst({
        where: { produitId: produit.id, reference: achatId, type: 'SORTIE' },
      });
      expect(sortie).toMatchObject({
        quantite: 5,
        motif: `Suppression achat ${achatId}`,
        utilisateurId: adminUserId,
      });
      expect(await prisma.achat.findUnique({ where: { id: achatId } })).toBeNull();

      // Stock déjà consommé : suppression refusée, rien ne change.
      const achat2 = await http()
        .post('/api/v1/achats')
        .set(auth())
        .send({ lignes: [{ produitId: produit.id, qte: 8, prixUnit: 1000 }] });
      expect(achat2.status).toBe(201);
      expect(achat2.body.total).toBe(8000);
      const achat2Id = achat2.body.id;
      achatIds.push(achat2Id);
      p = await prisma.produit.findUnique({ where: { id: produit.id } });
      expect(p!.stock).toBe(18);

      const vente = await http()
        .post(`/api/v1/produits/${produit.id}/stock`)
        .set(auth())
        .send({ quantite: -15, type: 'SORTIE', motif: 'Ventes' });
      expect(vente.status).toBe(201);
      expect(vente.body.stock).toBe(3);

      const refus = await http().delete(`/api/v1/achats/${achat2Id}`).set(auth());
      expect(refus.status).toBe(400);
      expect(String(refus.body.message)).toContain('stock insuffisant');
      p = await prisma.produit.findUnique({ where: { id: produit.id } });
      expect(p!.stock).toBe(3);
      expect(await prisma.achat.findUnique({ where: { id: achat2Id } })).not.toBeNull();
    });
  });

  describe('Commandes fournisseur générées', () => {
    it('ne retire du stock que les quantités réellement réceptionnées', async () => {
      const produit = await creerProduit('appro', 2);
      const gen = await http()
        .post('/api/v1/approvisionnements/generer')
        .set(auth())
        .send({
          commandes: [
            {
              notes: 'Commande test C4',
              lignes: [{ produitId: produit.id, qte: 4, prixUnit: 500 }],
            },
          ],
        });
      expect(gen.status).toBe(201);
      const achat = gen.body.commandes[0];
      achatIds.push(achat.id);
      expect(achat.estApprovisionnement).toBe(true);

      let p = await prisma.produit.findUnique({ where: { id: produit.id } });
      expect(p!.stock).toBe(2);

      const reception = await http()
        .post('/api/v1/approvisionnements/recevoir')
        .set(auth())
        .send({ achatId: achat.id, qtes: { [produit.id]: 2 } });
      expect(reception.status).toBe(201);
      expect(reception.body.statut).toBe('PARTIELLE');
      p = await prisma.produit.findUnique({ where: { id: produit.id } });
      expect(p!.stock).toBe(4);

      const suppression = await http().delete(`/api/v1/achats/${achat.id}`).set(auth());
      expect(suppression.status).toBe(200);
      p = await prisma.produit.findUnique({ where: { id: produit.id } });
      expect(p!.stock).toBe(2);
      const sortie = await prisma.mouvementStock.findFirst({
        where: { produitId: produit.id, reference: achat.id, type: 'SORTIE' },
      });
      expect(sortie).toMatchObject({ quantite: 2 });

      // Commande non réceptionnée : suppression sans mouvement de stock.
      const gen2 = await http()
        .post('/api/v1/approvisionnements/generer')
        .set(auth())
        .send({
          commandes: [
            {
              notes: 'Commande test C4 non reçue',
              lignes: [{ produitId: produit.id, qte: 4, prixUnit: 500 }],
            },
          ],
        });
      expect(gen2.status).toBe(201);
      const achat2 = gen2.body.commandes[0];
      achatIds.push(achat2.id);
      const nbAvant = await prisma.mouvementStock.count({ where: { produitId: produit.id } });
      const suppression2 = await http().delete(`/api/v1/achats/${achat2.id}`).set(auth());
      expect(suppression2.status).toBe(200);
      const nbApres = await prisma.mouvementStock.count({ where: { produitId: produit.id } });
      expect(nbApres).toBe(nbAvant);
      p = await prisma.produit.findUnique({ where: { id: produit.id } });
      expect(p!.stock).toBe(2);
    });
  });
});
