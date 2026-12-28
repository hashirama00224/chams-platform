import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaClient } from '@prisma/client';

/**
 * Tests e2e Chantier 3 (valeur métier) :
 * - scan code-barres produit
 * - import CSV produits / fournisseurs (aperçu + import réel + erreurs)
 * - réception fournisseur (partielle, complète, surplus refusé, stock et mouvements)
 * - alertes automatiques (déduplication quotidienne)
 * - contrôle des rôles
 *
 * Toutes les données créées sont supprimées en fin de suite.
 */
describe('Chantier 3 — scan, import CSV, réception, alertes (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let adminToken: string;
  let clientToken: string;
  let tenantId: string;
  let produitId: string | null = null;
  let achatId: string | null = null;
  const codeBarres = `C3-${Date.now()}`;
  const nomProduit = `ZZ-C3-Produit-${Date.now()}`;
  const nomFournisseur = `ZZ-C3-Fournisseur-${Date.now()}`;
  const nomProduitCsv = `ZZ-C3-CSV-${Date.now()}`;
  const codeProduitCsv = `C3CSV-${Date.now()}`;
  const debutSuite = new Date();
  const TYPES_ALERTES = ['RUPTURE_STOCK', 'STOCK_FAIBLE', 'CREANCE_RETARD', 'CLIENT_INACTIF'];

  const auth = () => ({ Authorization: `Bearer ${adminToken}` });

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

    const loginAdmin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'admin@chams.ci', password: 'Admin123!' });
    adminToken = loginAdmin.body.accessToken;

    const loginClient = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'client@test.ci', password: 'Client123!' });
    clientToken = loginClient.body.accessToken;
  });

  afterAll(async () => {
    try {
      // L'achat et ses lignes d'abord (clé étrangère vers le produit).
      if (achatId) {
        await prisma.mouvementStock.deleteMany({ where: { reference: achatId } });
        await prisma.auditLog.deleteMany({ where: { entiteId: achatId } });
        await prisma.ligneAchat.deleteMany({ where: { achatId } });
        await prisma.achat.deleteMany({ where: { id: achatId } });
      }
      if (produitId) {
        await prisma.mouvementStock.deleteMany({ where: { produitId } });
        await prisma.ligneAchat.deleteMany({ where: { produitId } });
        await prisma.auditLog.deleteMany({ where: { entiteId: produitId } });
        await prisma.produit.deleteMany({ where: { id: produitId } });
      }
      await prisma.produit.deleteMany({
        where: { tenantId, OR: [{ nom: nomProduitCsv }, { codeBarres: codeProduitCsv }] },
      });
      await prisma.fournisseur.deleteMany({ where: { tenantId, nom: nomFournisseur } });
      await prisma.auditLog.deleteMany({
        where: { tenantId, action: 'IMPORT_CSV', createdAt: { gte: debutSuite } },
      });
      await prisma.notification.deleteMany({
        where: { tenantId, userId: null, type: { in: TYPES_ALERTES }, createdAt: { gte: debutSuite } },
      });
    } finally {
      await prisma.$disconnect();
      await app.close();
    }
  });

  describe('Scan code-barres', () => {
    it('retrouve un produit par son code-barres', async () => {
      const creation = await request(app.getHttpServer())
        .post('/api/v1/produits')
        .set(auth())
        .send({
          nom: nomProduit,
          categorie: 'Test',
          prixAchat: 1000,
          prixVente: 1500,
          prixAchatHT: 1000,
          prixAchatFacture: 1000,
          prixVenteHT: 1500,
          stock: 10,
          seuilAlerte: 2,
          codeBarres,
        });
      expect(creation.status).toBe(201);
      produitId = creation.body.id;

      const scan = await request(app.getHttpServer())
        .get(`/api/v1/produits/code-barres/${codeBarres}`)
        .set(auth());
      expect(scan.status).toBe(200);
      expect(scan.body.id).toBe(produitId);
      expect(scan.body.codeBarres).toBe(codeBarres);

      // Recherche texte : le code-barres est aussi pris en compte.
      const recherche = await request(app.getHttpServer())
        .get(`/api/v1/produits?search=${codeBarres}`)
        .set(auth());
      expect(recherche.status).toBe(200);
      expect(recherche.body.data.some((p: any) => p.id === produitId)).toBe(true);

      const inconnu = await request(app.getHttpServer())
        .get('/api/v1/produits/code-barres/CODE-INEXISTANT-XYZ')
        .set(auth());
      expect(inconnu.status).toBe(404);

      const anonyme = await request(app.getHttpServer()).get(
        `/api/v1/produits/code-barres/${codeBarres}`,
      );
      expect(anonyme.status).toBe(401);
    });
  });

  describe('Import CSV', () => {
    it('importe des fournisseurs avec aperçu, création puis mise à jour', async () => {
      const csv = [
        'nom;contact;tel;email;adresse;delaiLivraison;conditionsPaiement',
        `${nomFournisseur};Jean Test;+2250700000000;test@c3.ci;Abidjan;5;30 jours net`,
      ].join('\n');

      const apercu = await request(app.getHttpServer())
        .post('/api/v1/imports/csv')
        .set(auth())
        .send({ type: 'fournisseurs', csvData: csv, dryRun: true });
      expect(apercu.status).toBe(201);
      expect(apercu.body).toMatchObject({ total: 1, crees: 1, misAJour: 0, ignores: 0, dryRun: true });
      expect(
        await prisma.fournisseur.count({ where: { tenantId, nom: nomFournisseur } }),
      ).toBe(0);

      const reel = await request(app.getHttpServer())
        .post('/api/v1/imports/csv')
        .set(auth())
        .send({ type: 'fournisseurs', csvData: csv });
      expect(reel.status).toBe(201);
      expect(reel.body).toMatchObject({ crees: 1, misAJour: 0, ignores: 0 });
      expect(
        await prisma.fournisseur.count({ where: { tenantId, nom: nomFournisseur } }),
      ).toBe(1);

      const deuxieme = await request(app.getHttpServer())
        .post('/api/v1/imports/csv')
        .set(auth())
        .send({ type: 'fournisseurs', csvData: csv });
      expect(deuxieme.status).toBe(201);
      expect(deuxieme.body).toMatchObject({ crees: 0, misAJour: 1, ignores: 0 });
    });

    it('importe des produits (BOM, virgule) et met à jour un produit existant', async () => {
      const csv = '\uFEFFnom,contact\n';
      const sansNom = await request(app.getHttpServer())
        .post('/api/v1/imports/csv')
        .set(auth())
        .send({ type: 'produits', csvData: csv });
      expect(sansNom.status).toBe(400);

      const csvProduit = [
        'nom,categorie,stock,seuilAlerte,prixAchat,prixVente,codeBarres',
        `${nomProduitCsv},Test,8,3,2000,3000,${codeProduitCsv}`,
      ].join('\n');
      const creation = await request(app.getHttpServer())
        .post('/api/v1/imports/csv')
        .set(auth())
        .send({ type: 'produits', csvData: '\uFEFF' + csvProduit });
      expect(creation.status).toBe(201);
      expect(creation.body).toMatchObject({ crees: 1, misAJour: 0, ignores: 0 });

      const produit = await prisma.produit.findFirst({
        where: { tenantId, codeBarres: codeProduitCsv },
      });
      expect(produit).not.toBeNull();
      expect(produit!.stock).toBe(8);
      expect(Number(produit!.prixAchat)).toBe(2000);
      expect(Number(produit!.prixVente)).toBe(3000);

      // Même code-barres, stock mis à jour (produit existant).
      const maj = await request(app.getHttpServer())
        .post('/api/v1/imports/csv')
        .set(auth())
        .send({
          type: 'produits',
          csvData: `nom;categorie;stock;seuilAlerte;prixAchat;prixVente;codeBarres\n${nomProduitCsv};Test;12;3;2000;3000;${codeProduitCsv}`,
        });
      expect(maj.status).toBe(201);
      expect(maj.body).toMatchObject({ crees: 0, misAJour: 1, ignores: 0 });
      const apres = await prisma.produit.findUnique({ where: { id: produit!.id } });
      expect(apres!.stock).toBe(12);

      // Colonnes absentes du CSV : les prix existants sont conservés.
      const partielle = await request(app.getHttpServer())
        .post('/api/v1/imports/csv')
        .set(auth())
        .send({
          type: 'produits',
          csvData: `nom;stock\n${nomProduitCsv};14`,
        });
      expect(partielle.status).toBe(201);
      expect(partielle.body).toMatchObject({ crees: 0, misAJour: 1, ignores: 0 });
      const apresPartielle = await prisma.produit.findUnique({ where: { id: produit!.id } });
      expect(apresPartielle!.stock).toBe(14);
      expect(Number(apresPartielle!.prixAchat)).toBe(2000);
      expect(Number(apresPartielle!.prixVente)).toBe(3000);
    });

    it('signale les lignes invalides sans bloquer les lignes valides', async () => {
      const csv = [
        'nom;categorie;stock;prixAchat;prixVente',
        ';SansNom;5;100;200',
        `ZZ-C3-Ligne-Valide-${Date.now()};Test;1;100;200`,
      ].join('\n');
      const res = await request(app.getHttpServer())
        .post('/api/v1/imports/csv')
        .set(auth())
        .send({ type: 'produits', csvData: csv, dryRun: true });
      expect(res.status).toBe(201);
      expect(res.body.crees).toBe(1);
      expect(res.body.ignores).toBe(1);
      expect(res.body.erreurs[0]).toMatchObject({ ligne: 2 });
    });

    it('refuse l’import pour un rôle non autorisé', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/imports/csv')
        .set({ Authorization: `Bearer ${clientToken}` })
        .send({ type: 'fournisseurs', csvData: 'nom\nTest', dryRun: true });
      expect(res.status).toBe(403);
    });
  });

  describe('Réception fournisseur', () => {
    it('génère puis réceptionne partiellement et totalement une commande', async () => {
      expect(produitId).toBeTruthy();
      const generation = await request(app.getHttpServer())
        .post('/api/v1/approvisionnements/generer')
        .set(auth())
        .send({
          commandes: [
            {
              notes: 'Test e2e Chantier 3',
              lignes: [{ produitId, qte: 5, prixUnit: 1000 }],
            },
          ],
        });
      expect(generation.status).toBe(201);
      achatId = generation.body.commandes[0].id;

      // Un client n'a pas le droit de réceptionner.
      const interdit = await request(app.getHttpServer())
        .post('/api/v1/approvisionnements/recevoir')
        .set({ Authorization: `Bearer ${clientToken}` })
        .send({ achatId, qtes: { [produitId!]: 5 } });
      expect(interdit.status).toBe(403);

      const partielle = await request(app.getHttpServer())
        .post('/api/v1/approvisionnements/recevoir')
        .set(auth())
        .send({ achatId, qtes: { [produitId!]: 3 } });
      expect(partielle.status).toBe(201);
      expect(partielle.body).toMatchObject({
        achatId,
        statut: 'PARTIELLE',
        lignesRecues: 0,
        totalLignes: 1,
        quantiteRecue: 3,
      });

      const apresPartielle = await prisma.produit.findUnique({ where: { id: produitId! } });
      expect(apresPartielle!.stock).toBe(13);

      const complete = await request(app.getHttpServer())
        .post('/api/v1/approvisionnements/recevoir')
        .set(auth())
        .send({ achatId, qtes: { [produitId!]: 2 } });
      expect(complete.status).toBe(201);
      expect(complete.body).toMatchObject({
        statut: 'RECEPTIONNEE',
        lignesRecues: 1,
        totalLignes: 1,
        quantiteRecue: 2,
      });

      const apresComplete = await prisma.produit.findUnique({ where: { id: produitId! } });
      expect(apresComplete!.stock).toBe(15);

      const surplus = await request(app.getHttpServer())
        .post('/api/v1/approvisionnements/recevoir')
        .set(auth())
        .send({ achatId, qtes: { [produitId!]: 1 } });
      expect(surplus.status).toBe(400);

      const aucun = await request(app.getHttpServer())
        .post('/api/v1/approvisionnements/recevoir')
        .set(auth())
        .send({ achatId, qtes: {} });
      expect(aucun.status).toBe(400);

      const lignes = await prisma.ligneAchat.findMany({ where: { achatId } });
      expect(lignes[0].qteRecue).toBe(5);

      const mouvements = await prisma.mouvementStock.findMany({
        where: { reference: achatId, type: 'ENTREE' },
        orderBy: { quantite: 'asc' },
      });
      expect(mouvements.map((m) => m.quantite)).toEqual([2, 3]);

      const liste = await request(app.getHttpServer())
        .get('/api/v1/approvisionnements/commandes?limit=50')
        .set(auth());
      expect(liste.status).toBe(200);
      const trouvee = (liste.body as any[]).find((c) => c.id === achatId);
      expect(trouvee).toBeDefined();
      expect(trouvee.statutReception).toBe('RECEPTIONNEE');

      const audit = await prisma.auditLog.findFirst({
        where: { action: 'RECEPTION_FOURNISSEUR', entiteId: achatId },
      });
      expect(audit).not.toBeNull();
    });

    it('refuse les champs inconnus (ValidationPipe)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/approvisionnements/recevoir')
        .set(auth())
        .send({ achatId: 'x', qtes: {}, champInconnu: 1 });
      expect(res.status).toBe(400);
    });
  });

  describe('Alertes automatiques', () => {
    it('génère les alertes une seule fois par jour', async () => {
      // Un produit en rupture garantit au moins une alerte.
      const rupture = await prisma.produit.create({
        data: {
          tenantId,
          nom: `ZZ-C3-Rupture-${Date.now()}`,
          categorie: 'Test',
          prixAchat: 100,
          prixAchatHT: 100,
          prixAchatFacture: 100,
          prixVente: 150,
          prixVenteHT: 150,
          marge: 33,
          stock: 0,
          seuilAlerte: 2,
          actif: true,
        },
      });
      try {
        const premier = await request(app.getHttpServer())
          .post('/api/v1/notifications/generer')
          .set(auth());
        expect(premier.status).toBe(201);
        expect(premier.body).toHaveProperty('generated');
        expect(premier.body).toHaveProperty('skipped');

        const deuxieme = await request(app.getHttpServer())
          .post('/api/v1/notifications/generer')
          .set(auth());
        expect(deuxieme.status).toBe(201);
        expect(deuxieme.body.generated).toBe(0);
        expect(deuxieme.body.skipped).toBeGreaterThanOrEqual(1);

        const nombre = await prisma.notification.count({
          where: {
            tenantId,
            userId: null,
            type: 'RUPTURE_STOCK',
            createdAt: { gte: debutSuite },
          },
        });
        expect(nombre).toBeLessThanOrEqual(1);
      } finally {
        await prisma.produit.deleteMany({ where: { id: rupture.id } });
      }
    });
  });
});
