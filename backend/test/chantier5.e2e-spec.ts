import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaClient } from '@prisma/client';

/**
 * Tests e2e Chantier 5 (inventaire physique) :
 * - création d'une campagne (tous produits ou par catégorie), instantané du
 *   stock théorique, numérotation INV-0001, liste/détail, rôles et isolation ;
 * - saisie des quantités comptées (entier, effacement, refus des saisies
 *   invalides), calcul des écarts et de leur valorisation ;
 * - validation : seules les lignes comptées sont ajustées (AJUSTEMENT tracé),
 *   lignes non comptées intactes, inventaire clôturé non modifiable/supprimable ;
 * - annulation et suppression d'un inventaire non validé.
 *
 * Toutes les données créées sont supprimées en fin de suite.
 */
describe('Chantier 5 — inventaire physique (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let adminToken: string;
  let clientToken: string;
  let adminBToken: string;
  let tenantId: string;
  let adminUserId: string;
  const prefixe = `ZZ-C5-${Date.now()}`;
  const produitIds: string[] = [];
  const inventaireIds: string[] = [];

  const auth = () => ({ Authorization: `Bearer ${adminToken}` });
  const http = () => request(app.getHttpServer());

  async function creerProduit(
    suffixe: string,
    stock: number,
    categorie: string,
    extra: Record<string, any> = {},
  ) {
    const nom = `${prefixe}-${suffixe}`;
    const res = await http()
      .post('/api/v1/produits')
      .set(auth())
      .send({
        nom,
        categorie,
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

  async function creerInventaire(body: Record<string, any>) {
    const res = await http().post('/api/v1/inventaires').set(auth()).send(body);
    expect(res.status).toBe(201);
    inventaireIds.push(res.body.id);
    return res.body;
  }

  function ligneDe(inventaire: any, produitId: string) {
    const ligne = (inventaire.lignes || []).find((l: any) => l.produitId === produitId);
    expect(ligne).toBeDefined();
    return ligne;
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

    const loginAdminB = await http()
      .post('/api/v1/auth/login')
      .set('Host', 'chams-tenant-b.localhost')
      .send({ email: 'admin-b@chams.ci', password: 'AdminB123!' });
    expect(loginAdminB.status).toBe(200);
    adminBToken = loginAdminB.body.accessToken;

    const admin = await prisma.user.findFirst({ where: { tenantId, email: 'admin@chams.ci' } });
    adminUserId = admin!.id;
  });

  afterAll(async () => {
    try {
      await prisma.inventaire.deleteMany({
        where: {
          OR: [
            { id: { in: inventaireIds } },
            { tenantId, libelle: { startsWith: prefixe } },
            { lignes: { some: { produitId: { in: produitIds } } } },
          ],
        },
      });
      await prisma.mouvementStock.deleteMany({ where: { produitId: { in: produitIds } } });
      await prisma.produit.deleteMany({ where: { id: { in: produitIds } } });
      await prisma.produit.deleteMany({ where: { tenantId, nom: { startsWith: prefixe } } });
    } finally {
      await prisma.$disconnect();
      await app.close();
    }
  });

  describe('Création, liste, détail et accès', () => {
    it('crée un inventaire par catégorie, le liste, le détaille et contrôle rôles et isolation', async () => {
      const categorie = `${prefixe}-CAT`;
      const p1 = await creerProduit('p1', 10, categorie, { codeBarres: `${prefixe}-P1` });
      const p2 = await creerProduit('p2', 4, categorie);
      await creerProduit('hors-categorie', 99, `${prefixe}-AUTRE`);

      const creation = await http()
        .post('/api/v1/inventaires')
        .set(auth())
        .send({
          libelle: `${prefixe} inventaire`,
          categorie,
          notes: 'Comptage test',
        });
      expect(creation.status).toBe(201);
      const inv = creation.body;
      inventaireIds.push(inv.id);
      expect(inv.num).toMatch(/^INV-\d{4}$/);
      expect(inv).toMatchObject({
        statut: 'EN_COURS',
        libelle: `${prefixe} inventaire`,
        categorie,
        notes: 'Comptage test',
        valideAt: null,
        valideParId: null,
      });
      expect(inv.utilisateur).toMatchObject({ id: adminUserId, email: 'admin@chams.ci' });
      expect(inv.lignes).toHaveLength(2);
      expect(inv.lignes.map((l: any) => l.produitId).sort()).toEqual([p1.id, p2.id].sort());
      const l1 = ligneDe(inv, p1.id);
      expect(l1).toMatchObject({
        produitNom: `${prefixe}-p1`,
        produitRef: null,
        codeBarres: `${prefixe}-P1`,
        categorie,
        prixAchat: 1000,
        stockTheorique: 10,
        stockCompte: null,
        ecart: null,
      });
      expect(ligneDe(inv, p2.id).stockTheorique).toBe(4);
      expect(inv.resume).toMatchObject({
        nbLignes: 2,
        nbComptes: 0,
        nbNonComptes: 2,
        nbEcarts: 0,
        valorisationNette: 0,
      });

      // Catégorie vide / corps invalide
      const catVide = await http()
        .post('/api/v1/inventaires')
        .set(auth())
        .send({ categorie: `${prefixe}-VIDE` });
      expect(catVide.status).toBe(400);
      expect(String(catVide.body.message)).toContain('Aucun produit actif');
      const champInconnu = await http()
        .post('/api/v1/inventaires')
        .set(auth())
        .send({ libelle: 'x', pirate: true });
      expect(champInconnu.status).toBe(400);
      const mauvaisType = await http()
        .post('/api/v1/inventaires')
        .set(auth())
        .send({ libelle: 123 });
      expect(mauvaisType.status).toBe(400);

      // Liste filtrée + statistiques
      const liste = await http()
        .get(
          `/api/v1/inventaires?statut=EN_COURS&search=${encodeURIComponent(`${prefixe} inventaire`)}`,
        )
        .set(auth());
      expect(liste.status).toBe(200);
      expect(liste.body.meta).toMatchObject({ page: 1, total: 1, totalPages: 1 });
      expect(liste.body.data).toHaveLength(1);
      expect(liste.body.data[0]).toMatchObject({
        id: inv.id,
        num: inv.num,
        utilisateur: { id: adminUserId },
        stats: { nbLignes: 2, nbComptes: 0, nbEcarts: 0, valorisationNette: 0 },
      });

      const pagination = await http()
        .get(`/api/v1/inventaires?search=${encodeURIComponent(prefixe)}&limit=1&page=1`)
        .set(auth());
      expect(pagination.status).toBe(200);
      expect(pagination.body.meta).toMatchObject({ page: 1, limit: 1, total: 1 });
      const statutInvalide = await http().get('/api/v1/inventaires?statut=BIDON').set(auth());
      expect(statutInvalide.status).toBe(400);

      // Détail + mise à jour du libellé
      const maj = await http()
        .patch(`/api/v1/inventaires/${inv.id}`)
        .set(auth())
        .send({ libelle: `${prefixe} inventaire modifié`, notes: 'MAJ' });
      expect(maj.status).toBe(200);
      expect(maj.body.libelle).toBe(`${prefixe} inventaire modifié`);
      expect(maj.body.notes).toBe('MAJ');
      expect(maj.body.lignes).toHaveLength(2);

      const inconnu = await http()
        .get('/api/v1/inventaires/00000000-0000-0000-0000-000000000000')
        .set(auth());
      expect(inconnu.status).toBe(404);

      // Rôles
      expect((await http().get('/api/v1/inventaires')).status).toBe(401);
      const clientLecture = await http()
        .get('/api/v1/inventaires')
        .set({ Authorization: `Bearer ${clientToken}` });
      expect(clientLecture.status).toBe(403);
      const clientCreation = await http()
        .post('/api/v1/inventaires')
        .set({ Authorization: `Bearer ${clientToken}` })
        .send({});
      expect(clientCreation.status).toBe(403);

      // Isolation : l'admin de l'autre établissement ne voit ni ne touche l'inventaire
      const authB = { Authorization: `Bearer ${adminBToken}` };
      const detailB = await http().get(`/api/v1/inventaires/${inv.id}`).set(authB);
      expect(detailB.status).toBe(404);
      const listeB = await http()
        .get(`/api/v1/inventaires?search=${encodeURIComponent(inv.num)}`)
        .set(authB);
      expect(listeB.status).toBe(200);
      expect(listeB.body.meta.total).toBe(0);
      const compterB = await http()
        .patch(`/api/v1/inventaires/${inv.id}/lignes/${l1.id}`)
        .set(authB)
        .send({ stockCompte: 1 });
      expect(compterB.status).toBe(404);
      const validerB = await http().post(`/api/v1/inventaires/${inv.id}/valider`).set(authB);
      expect(validerB.status).toBe(404);
    });
  });

  describe('Comptage et validation', () => {
    it('saisit les quantités, calcule les écarts et n’ajuste le stock qu’à la validation', async () => {
      const categorie = `${prefixe}-VALID`;
      const pA = await creerProduit('val-a', 10, categorie);
      const pB = await creerProduit('val-b', 4, categorie);
      const inv = await creerInventaire({
        libelle: `${prefixe} validation`,
        categorie,
      });
      const ligneA = ligneDe(inv, pA.id);
      const ligneB = ligneDe(inv, pB.id);

      // Aucune quantité comptée : validation refusée
      const validerVide = await http().post(`/api/v1/inventaires/${inv.id}/valider`).set(auth());
      expect(validerVide.status).toBe(400);
      expect(String(validerVide.body.message)).toContain('au moins une quantité comptée');

      const patchLigne = (ligneId: string, body: any) =>
        http()
          .patch(`/api/v1/inventaires/${inv.id}/lignes/${ligneId}`)
          .set(auth())
          .send(body);

      // Saisie, correction, effacement (null et chaîne vide)
      let r = await patchLigne(ligneA.id, { stockCompte: 7 });
      expect(r.status).toBe(200);
      expect(r.body).toMatchObject({ stockCompte: 7, ecart: -3 });
      r = await patchLigne(ligneA.id, { stockCompte: 12 });
      expect(r.body).toMatchObject({ stockCompte: 12, ecart: 2 });
      r = await patchLigne(ligneA.id, { stockCompte: null });
      expect(r.status).toBe(200);
      expect(r.body.stockCompte).toBeNull();
      expect(r.body.ecart).toBeNull();
      r = await patchLigne(ligneA.id, { stockCompte: 5 });
      expect(r.body.ecart).toBe(-5);
      r = await patchLigne(ligneA.id, { stockCompte: '' });
      expect(r.status).toBe(200);
      expect(r.body.stockCompte).toBeNull();
      expect(r.body.ecart).toBeNull();
      r = await patchLigne(ligneA.id, { stockCompte: 7 });
      expect(r.body).toMatchObject({ stockCompte: 7, ecart: -3 });

      // Saisies invalides refusées
      for (const [body, code] of [
        [{ stockCompte: -1 }, 400],
        [{ stockCompte: 2.5 }, 400],
        [{ stockCompte: 'abc' }, 400],
        [{ stockCompte: 7, autre: 1 }, 400],
        [{}, 400],
      ] as Array<[Record<string, any>, number]>) {
        const refus = await patchLigne(ligneA.id, body);
        expect(refus.status).toBe(code);
      }
      const ligneInconnue = await patchLigne('00000000-0000-0000-0000-000000000000', {
        stockCompte: 1,
      });
      expect(ligneInconnue.status).toBe(404);

      // Deuxième ligne : surplus
      r = await patchLigne(ligneB.id, { stockCompte: 6 });
      expect(r.status).toBe(200);
      expect(r.body).toMatchObject({ stockCompte: 6, ecart: 2 });

      // Le comptage seul ne modifie jamais le stock
      expect((await prisma.produit.findUnique({ where: { id: pA.id } }))!.stock).toBe(10);
      expect((await prisma.produit.findUnique({ where: { id: pB.id } }))!.stock).toBe(4);

      const detail = await http().get(`/api/v1/inventaires/${inv.id}`).set(auth());
      expect(detail.status).toBe(200);
      expect(detail.body.resume).toMatchObject({
        nbLignes: 2,
        nbComptes: 2,
        nbNonComptes: 0,
        nbEcarts: 2,
        nbSurplus: 1,
        nbManquants: 1,
        unitesSurplus: 2,
        unitesManquant: 3,
        valorisationSurplus: 2000,
        valorisationManquant: 3000,
        valorisationNette: -1000,
      });

      // Validation
      const validation = await http().post(`/api/v1/inventaires/${inv.id}/valider`).set(auth());
      expect(validation.status).toBe(201);
      expect(validation.body).toMatchObject({
        statut: 'VALIDE',
        ajustements: 2,
      });
      expect(validation.body.valideAt).toBeTruthy();
      expect(validation.body.validePar).toMatchObject({ id: adminUserId });

      // Stocks ajustés aux quantités comptées
      expect((await prisma.produit.findUnique({ where: { id: pA.id } }))!.stock).toBe(7);
      expect((await prisma.produit.findUnique({ where: { id: pB.id } }))!.stock).toBe(6);

      // Mouvements AJUSTEMENT tracés et visibles dans l'historique
      const mvtA = await prisma.mouvementStock.findFirst({
        where: { produitId: pA.id, type: 'AJUSTEMENT', reference: inv.num },
      });
      expect(mvtA).toMatchObject({
        quantite: -3,
        utilisateurId: adminUserId,
        reference: inv.num,
      });
      expect(mvtA!.motif).toContain(`Inventaire ${inv.num}`);
      expect(mvtA!.motif).toContain(`${prefixe} validation`);
      const mvtB = await prisma.mouvementStock.findFirst({
        where: { produitId: pB.id, type: 'AJUSTEMENT', reference: inv.num },
      });
      expect(mvtB).toMatchObject({ quantite: 2, utilisateurId: adminUserId });

      const historique = await http()
        .get(`/api/v1/stock/mouvements?search=${encodeURIComponent(inv.num)}`)
        .set(auth());
      expect(historique.status).toBe(200);
      expect(historique.body.meta.total).toBe(2);
      expect(historique.body.data.every((m: any) => m.type === 'AJUSTEMENT')).toBe(true);

      // Inventaire validé : clôturé, non modifiable, non supprimable
      const apresValidation = await patchLigne(ligneA.id, { stockCompte: 1 });
      expect(apresValidation.status).toBe(400);
      expect(String(apresValidation.body.message)).toContain('clôturé');
      const majApres = await http()
        .patch(`/api/v1/inventaires/${inv.id}`)
        .set(auth())
        .send({ libelle: 'interdit' });
      expect(majApres.status).toBe(400);
      const revalider = await http().post(`/api/v1/inventaires/${inv.id}/valider`).set(auth());
      expect(revalider.status).toBe(400);
      expect(String(revalider.body.message)).toContain('déjà validé');
      const annulerValide = await http()
        .post(`/api/v1/inventaires/${inv.id}/annuler`)
        .set(auth());
      expect(annulerValide.status).toBe(400);
      const supprimerValide = await http().delete(`/api/v1/inventaires/${inv.id}`).set(auth());
      expect(supprimerValide.status).toBe(400);
      expect((await prisma.produit.findUnique({ where: { id: pA.id } }))!.stock).toBe(7);
      expect((await prisma.produit.findUnique({ where: { id: pB.id } }))!.stock).toBe(6);

      // Inventaire partiel : la ligne non comptée reste intacte
      const inv2 = await creerInventaire({ libelle: `${prefixe} partiel`, categorie });
      expect(Number(inv2.num.slice(4))).toBe(Number(inv.num.slice(4)) + 1);
      expect(ligneDe(inv2, pA.id).stockTheorique).toBe(7);
      expect(ligneDe(inv2, pB.id).stockTheorique).toBe(6);
      const ligneB2 = ligneDe(inv2, pB.id);
      const r2 = await http()
        .patch(`/api/v1/inventaires/${inv2.id}/lignes/${ligneB2.id}`)
        .set(auth())
        .send({ stockCompte: 5 });
      expect(r2.status).toBe(200);
      expect(r2.body.ecart).toBe(-1);

      const validation2 = await http().post(`/api/v1/inventaires/${inv2.id}/valider`).set(auth());
      expect(validation2.status).toBe(201);
      expect(validation2.body.ajustements).toBe(1);
      expect(validation2.body.resume).toMatchObject({
        nbLignes: 2,
        nbComptes: 1,
        nbNonComptes: 1,
        nbEcarts: 1,
      });
      expect((await prisma.produit.findUnique({ where: { id: pA.id } }))!.stock).toBe(7);
      expect((await prisma.produit.findUnique({ where: { id: pB.id } }))!.stock).toBe(5);
      expect(
        await prisma.mouvementStock.count({ where: { produitId: pA.id, reference: inv2.num } }),
      ).toBe(0);
      const mvtB2 = await prisma.mouvementStock.findFirst({
        where: { produitId: pB.id, reference: inv2.num, type: 'AJUSTEMENT' },
      });
      expect(mvtB2).toMatchObject({ quantite: -1, utilisateurId: adminUserId });
    });
  });

  describe('Annulation et suppression', () => {
    it('annule sans toucher au stock et supprime les inventaires non validés', async () => {
      const categorie = `${prefixe}-ANNULE`;
      await creerProduit('annule-a', 8, categorie);
      const inv = await creerInventaire({ libelle: `${prefixe} à annuler`, categorie });
      const ligne = inv.lignes[0];
      const compte = await http()
        .patch(`/api/v1/inventaires/${inv.id}/lignes/${ligne.id}`)
        .set(auth())
        .send({ stockCompte: 2 });
      expect(compte.status).toBe(200);

      const annulation = await http().post(`/api/v1/inventaires/${inv.id}/annuler`).set(auth());
      expect(annulation.status).toBe(201);
      expect(annulation.body.statut).toBe('ANNULE');
      expect(annulation.body.valideAt).toBeNull();

      const produit = await prisma.produit.findUnique({ where: { id: ligne.produitId } });
      expect(produit!.stock).toBe(8);
      expect(await prisma.mouvementStock.count({ where: { reference: inv.num } })).toBe(0);

      const validerAnnule = await http().post(`/api/v1/inventaires/${inv.id}/valider`).set(auth());
      expect(validerAnnule.status).toBe(400);
      expect(String(validerAnnule.body.message)).toContain('annulé');
      const annulerDeuxFois = await http()
        .post(`/api/v1/inventaires/${inv.id}/annuler`)
        .set(auth());
      expect(annulerDeuxFois.status).toBe(400);

      const suppression = await http().delete(`/api/v1/inventaires/${inv.id}`).set(auth());
      expect(suppression.status).toBe(200);
      expect((await http().get(`/api/v1/inventaires/${inv.id}`).set(auth())).status).toBe(404);
      expect(
        await prisma.ligneInventaire.count({ where: { inventaireId: inv.id } }),
      ).toBe(0);

      // Suppression directe d'un inventaire en cours (sans annulation)
      const inv2 = await creerInventaire({ libelle: `${prefixe} à supprimer`, categorie });
      const suppression2 = await http().delete(`/api/v1/inventaires/${inv2.id}`).set(auth());
      expect(suppression2.status).toBe(200);
      expect((await http().get(`/api/v1/inventaires/${inv2.id}`).set(auth())).status).toBe(404);
    });
  });
});
