import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaClient } from '@prisma/client';

/**
 * Tests e2e Chantier 9 (fiabilisation du cycle de vie des commandes et des livraisons) :
 * - transitions de statut autorisées / refusées, livraison unique (stock jamais décrémenté deux fois) ;
 * - annulation puis réactivation d'une commande (libération / re-réservation du stock et du cumul client) ;
 * - expiration des réservations : jamais pour une commande déjà payée ;
 * - suppression protégée d'une commande possédant des paiements ;
 * - création de tournée fiable (commandes valides, total recalculé, numéro unique, pas de doublon actif) ;
 * - clôture de tournée atomique et idempotente (commande annulée entre-temps ignorée, rôles respectés).
 *
 * Toutes les données créées sont supprimées en fin de suite.
 */
describe('Chantier 9 - cycle de vie des commandes et livraisons (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let adminToken: string;
  let adminId: string;
  let clientToken: string;
  let clientId: string;
  let tenantId: string;
  let livreur1Token: string;
  let livreur2Token: string;
  let livreur1Id: string;
  let livreur2Id: string;

  const suffixe = Date.now();
  const prefixe = `ZZ-C9-${suffixe}`;
  const produitIds: string[] = [];
  const commandeIds: string[] = [];
  const livraisonIds: string[] = [];
  const utilisateurIds: string[] = [];
  const caClientInitial: { caTotal: any; lastPurchase: any } = { caTotal: null, lastPurchase: null };
  let compteurProduit = 0;

  const auth = (token = adminToken) => ({ Authorization: `Bearer ${token}` });

  async function creerProduit(nom: string, stock: number, prixVente = 5000) {
    compteurProduit += 1;
    const produit = await prisma.produit.create({
      data: {
        tenantId,
        nom: `${prefixe}-${String(compteurProduit).padStart(2, '0')}-${nom}`,
        categorie: 'Test C9',
        prixAchatHT: 1000,
        prixAchat: 1000,
        prixAchatFacture: 1000,
        prixVenteHT: prixVente,
        prixVente,
        marge: prixVente - 1000,
        stock,
        stockReserve: 0,
      },
    });
    produitIds.push(produit.id);
    return produit;
  }

  async function creerCommandeClient(produitId: string, qte: number) {
    const res = await request(app.getHttpServer())
      .post('/api/v1/commandes')
      .set(auth(clientToken))
      .send({ lignes: [{ produitId, qte }] })
      .expect(201);
    commandeIds.push(res.body.id);
    return res.body;
  }

  async function creerCommandeDirecte(statut: string, total = 1000) {
    const commande = await prisma.commande.create({
      data: {
        tenantId,
        num: `${prefixe}-DIR-${String(commandeIds.length + 1).padStart(2, '0')}`,
        clientId,
        clientNom: 'Client Test C9',
        date: new Date(),
        subtotal: total,
        remise: 0,
        total,
        statut: statut as any,
        paiementStatut: 'NON_PAYE',
        montantPaye: 0,
      },
    });
    commandeIds.push(commande.id);
    return commande;
  }

  function patchStatut(id: string, statut: string, token = adminToken) {
    return request(app.getHttpServer())
      .patch(`/api/v1/commandes/${id}/statut`)
      .set(auth(token))
      .send({ statut });
  }

  async function detailCommande(id: string) {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/commandes/${id}`)
      .set(auth())
      .expect(200);
    return res.body;
  }

  async function etatProduit(id: string) {
    const produit = await prisma.produit.findUnique({
      where: { id },
      select: { stock: true, stockReserve: true },
    });
    return { stock: produit!.stock, stockReserve: produit!.stockReserve };
  }

  async function caClient() {
    const client = await prisma.client.findUnique({
      where: { id: clientId },
      select: { caTotal: true },
    });
    return Number(client!.caTotal);
  }

  async function compterMouvements(produitId: string, reference: string, type: string) {
    return prisma.mouvementStock.count({ where: { produitId, reference, type: type as any } });
  }

  async function creerTournee(body: Record<string, any>, token = adminToken) {
    const res = await request(app.getHttpServer())
      .post('/api/v1/livraisons')
      .set(auth(token))
      .send(body);
    if (res.status === 201 && res.body?.id) livraisonIds.push(res.body.id);
    return res;
  }

  function terminerTournee(id: string, token = adminToken) {
    return request(app.getHttpServer())
      .patch(`/api/v1/livraisons/${id}/terminer`)
      .set(auth(token));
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

    const loginAdmin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'admin@chams.ci', password: 'Admin123!' });
    expect(loginAdmin.status).toBe(200);
    adminToken = loginAdmin.body.accessToken;
    adminId = loginAdmin.body.user?.id;

    const loginClient = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'client@test.ci', password: 'Client123!' });
    expect(loginClient.status).toBe(200);
    clientToken = loginClient.body.accessToken;
    clientId = loginClient.body.user?.clientId;
    if (!clientId) throw new Error('Le compte client de test doit être rattaché à un client');
    const client = await prisma.client.findUnique({
      where: { id: clientId },
      select: { caTotal: true, lastPurchase: true },
    });
    caClientInitial.caTotal = client!.caTotal;
    caClientInitial.lastPurchase = client!.lastPurchase;

    const bcrypt = require('bcryptjs');
    const passwordHash = await bcrypt.hash('Livreur123!', 12);
    const livreur1 = await prisma.user.create({
      data: {
        tenantId,
        email: `livreur-c9a-${suffixe}@chams.ci`,
        passwordHash,
        nom: 'Livreur',
        prenom: 'Test C9 A',
        role: 'LIVREUR',
        actif: true,
      },
    });
    const livreur2 = await prisma.user.create({
      data: {
        tenantId,
        email: `livreur-c9b-${suffixe}@chams.ci`,
        passwordHash,
        nom: 'Livreur',
        prenom: 'Test C9 B',
        role: 'LIVREUR',
        actif: true,
      },
    });
    livreur1Id = livreur1.id;
    livreur2Id = livreur2.id;
    utilisateurIds.push(livreur1.id, livreur2.id);

    const loginL1 = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: livreur1.email, password: 'Livreur123!' });
    const loginL2 = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: livreur2.email, password: 'Livreur123!' });
    expect(loginL1.status).toBe(200);
    expect(loginL2.status).toBe(200);
    livreur1Token = loginL1.body.accessToken;
    livreur2Token = loginL2.body.accessToken;
  });

  afterAll(async () => {
    try {
      if (livraisonIds.length > 0) {
        await prisma.livraison.deleteMany({ where: { id: { in: livraisonIds } } });
      }
      if (commandeIds.length > 0) {
        await prisma.paiement.deleteMany({ where: { commandeId: { in: commandeIds } } });
        await prisma.historiqueCommande.deleteMany({ where: { commandeId: { in: commandeIds } } });
        await prisma.commande.deleteMany({ where: { id: { in: commandeIds } } });
      }
      if (produitIds.length > 0) {
        await prisma.mouvementStock.deleteMany({ where: { produitId: { in: produitIds } } });
        await prisma.produit.deleteMany({ where: { id: { in: produitIds } } });
      }
      if (clientId && caClientInitial.caTotal !== null) {
        await prisma.client.update({
          where: { id: clientId },
          data: {
            caTotal: caClientInitial.caTotal,
            lastPurchase: caClientInitial.lastPurchase,
          },
        });
      }
      if (utilisateurIds.length > 0) {
        await prisma.user.deleteMany({ where: { id: { in: utilisateurIds } } });
      }
    } finally {
      await prisma.$disconnect();
      await app.close();
    }
  });

  describe('Cycle de vie des commandes et protection du stock', () => {
    it('refuse les statuts invalides et les transitions non autorisées', async () => {
      const produit = await creerProduit('cycle', 20);
      const commande = await creerCommandeClient(produit.id, 3);
      expect(commande.statut).toBe('EN_ATTENTE_VALIDATION');
      expect(Number(commande.total)).toBe(15000);
      expect(await etatProduit(produit.id)).toEqual({ stock: 20, stockReserve: 3 });

      await patchStatut(commande.id, 'TERMINEE').expect(400);
      await patchStatut(commande.id, 'INCONNU').expect(400);
      await patchStatut(commande.id, 'livree').expect(400);

      const retourBrouillon = await patchStatut(commande.id, 'BROUILLON').expect(400);
      expect(retourBrouillon.body.message).toContain('non autorisée');

      // Rien n'a bougé
      const apres = await detailCommande(commande.id);
      expect(apres.statut).toBe('EN_ATTENTE_VALIDATION');
      expect(await etatProduit(produit.id)).toEqual({ stock: 20, stockReserve: 3 });
    });

    it('livre une seule fois : stock décrémenté, double livraison et annulation d’une commande livrée refusées', async () => {
      const produit = await creerProduit('livraison-unique', 20);
      const commande = await creerCommandeClient(produit.id, 3);

      const validee = await patchStatut(commande.id, 'VALIDEE').expect(200);
      expect(validee.body.statut).toBe('VALIDEE');
      expect(validee.body.version).toBe(2);

      const retour = await patchStatut(commande.id, 'EN_ATTENTE_VALIDATION').expect(400);
      expect(retour.body.message).toContain('non autorisée');
      expect((await detailCommande(commande.id)).statut).toBe('VALIDEE');

      await patchStatut(commande.id, 'EN_PREPARATION').expect(200);
      await patchStatut(commande.id, 'PRETE').expect(200);
      await patchStatut(commande.id, 'EXPEDIEE').expect(200);
      // Une commande expédiée n'a pas encore décrémenté le stock physique.
      expect(await etatProduit(produit.id)).toEqual({ stock: 20, stockReserve: 3 });

      const livree = await patchStatut(commande.id, 'LIVREE').expect(200);
      expect(livree.body.statut).toBe('LIVREE');
      expect(await etatProduit(produit.id)).toEqual({ stock: 17, stockReserve: 0 });
      expect(await compterMouvements(produit.id, commande.num, 'SORTIE')).toBe(1);
      expect(
        livree.body.historique.filter((h: any) => h.action === 'LIVRAISON'),
      ).toHaveLength(1);

      const versionLivree = livree.body.version;

      // Re-livrer la même commande est idempotent : aucun mouvement de stock supplémentaire.
      const relivree = await patchStatut(commande.id, 'LIVREE').expect(200);
      expect(relivree.body.statut).toBe('LIVREE');
      expect(relivree.body.version).toBe(versionLivree);
      expect(await etatProduit(produit.id)).toEqual({ stock: 17, stockReserve: 0 });
      expect(await compterMouvements(produit.id, commande.num, 'SORTIE')).toBe(1);
      expect(await compterMouvements(produit.id, commande.num, 'LIBERATION')).toBe(0);

      // LIVREE est terminal : ni retour en arrière, ni annulation.
      for (const cible of ['EXPEDIEE', 'PRETE', 'ANNULEE']) {
        const refus = await patchStatut(commande.id, cible).expect(400);
        expect(refus.body.message).toContain('livrée');
      }
      expect(await etatProduit(produit.id)).toEqual({ stock: 17, stockReserve: 0 });
      expect((await detailCommande(commande.id)).statut).toBe('LIVREE');
    });

    it('annule puis réactive une commande en libérant et re-réservant stock et cumul client', async () => {
      const produit = await creerProduit('annulation', 10);
      const caAvant = await caClient();
      const commande = await creerCommandeClient(produit.id, 2);
      expect(Number(commande.total)).toBe(10000);
      expect(await etatProduit(produit.id)).toEqual({ stock: 10, stockReserve: 2 });
      expect(await caClient()).toBe(caAvant + 10000);

      const annulee = await patchStatut(commande.id, 'ANNULEE').expect(200);
      expect(annulee.body.statut).toBe('ANNULEE');
      expect(await etatProduit(produit.id)).toEqual({ stock: 10, stockReserve: 0 });
      expect(await caClient()).toBe(caAvant);
      expect(await compterMouvements(produit.id, commande.num, 'LIBERATION')).toBe(1);

      // Une commande annulée ne peut pas être livrée ni expédiée directement.
      const versLivree = await patchStatut(commande.id, 'LIVREE').expect(400);
      expect(versLivree.body.message).toContain('annulée');
      const versExpediee = await patchStatut(commande.id, 'EXPEDIEE').expect(400);
      expect(versExpediee.body.message).toContain('annulée');
      expect(await etatProduit(produit.id)).toEqual({ stock: 10, stockReserve: 0 });
      expect(await caClient()).toBe(caAvant);

      // Réactivation : le stock est de nouveau réservé et le montant réintégré au cumul client.
      const reactivee = await patchStatut(commande.id, 'VALIDEE').expect(200);
      expect(reactivee.body.statut).toBe('VALIDEE');
      expect(await etatProduit(produit.id)).toEqual({ stock: 10, stockReserve: 2 });
      expect(await caClient()).toBe(caAvant + 10000);
      expect(await compterMouvements(produit.id, commande.num, 'RESERVATION')).toBe(2);

      // Une annulation définitive remet tout à zéro.
      await patchStatut(commande.id, 'ANNULEE').expect(200);
      expect(await etatProduit(produit.id)).toEqual({ stock: 10, stockReserve: 0 });
      expect(await caClient()).toBe(caAvant);
    });

    it('refuse de supprimer une commande qui possède des paiements', async () => {
      const produit = await creerProduit('suppression', 5);
      const caAvant = await caClient();
      const commande = await creerCommandeClient(produit.id, 1);
      const paiement = await request(app.getHttpServer())
        .post('/api/v1/paiements')
        .set(auth())
        .send({ commandeId: commande.id, montant: 1000, mode: 'ESPECES' })
        .expect(201);

      const refus = await request(app.getHttpServer())
        .delete(`/api/v1/commandes/${commande.id}`)
        .set(auth())
        .expect(400);
      expect(refus.body.message).toContain('paiements');
      expect(await prisma.commande.findUnique({ where: { id: commande.id } })).not.toBeNull();
      expect(await etatProduit(produit.id)).toEqual({ stock: 5, stockReserve: 1 });

      // Après annulation du paiement, la suppression est possible et libère la réservation.
      await request(app.getHttpServer())
        .delete(`/api/v1/paiements/${paiement.body.id}`)
        .set(auth())
        .expect(200);
      await request(app.getHttpServer())
        .delete(`/api/v1/commandes/${commande.id}`)
        .set(auth())
        .expect(200);
      expect(await prisma.commande.findUnique({ where: { id: commande.id } })).toBeNull();
      expect(await etatProduit(produit.id)).toEqual({ stock: 5, stockReserve: 0 });
      expect(await caClient()).toBe(caAvant);
    });
  });

  describe('Expiration des réservations', () => {
    it('n’expire jamais une commande déjà payée et annule les commandes impayées expirées', async () => {
      const produit = await creerProduit('expiration', 10);
      const caAvant = await caClient();

      const payee = await creerCommandeClient(produit.id, 2);
      const paiement = await request(app.getHttpServer())
        .post('/api/v1/paiements')
        .set(auth())
        .send({ commandeId: payee.id, montant: 1000, mode: 'ESPECES' })
        .expect(201);
      expect(Number(paiement.body.montant)).toBe(1000);

      const impayee = await creerCommandeClient(produit.id, 1);

      // Les deux réservations sont dépassées.
      const passe = new Date(Date.now() - 60 * 60 * 1000);
      await prisma.commande.updateMany({
        where: { id: { in: [payee.id, impayee.id] } },
        data: { reservationExpireAt: passe },
      });

      // Toute lecture des commandes déclenche le nettoyage des réservations expirées.
      const liste = await request(app.getHttpServer())
        .get('/api/v1/commandes')
        .query({ search: prefixe, limit: 100 })
        .set(auth())
        .expect(200);
      expect(liste.status).toBe(200);

      const payeeApres = await detailCommande(payee.id);
      expect(payeeApres.statut).toBe('EN_ATTENTE_VALIDATION');
      expect(Number(payeeApres.montantPaye)).toBe(1000);
      expect(payeeApres.paiementStatut).toBe('PARTIELLEMENT_PAYE');
      expect(payeeApres.historique.some((h: any) => h.action === 'EXPIRATION')).toBe(false);

      const impayeeApres = await detailCommande(impayee.id);
      expect(impayeeApres.statut).toBe('ANNULEE');
      expect(impayeeApres.historique.some((h: any) => h.action === 'EXPIRATION')).toBe(true);

      // Seule la réservation de la commande payée reste active (2 unités).
      expect(await etatProduit(produit.id)).toEqual({ stock: 10, stockReserve: 2 });
      expect(await caClient()).toBe(caAvant + 10000);
    });
  });

  describe('Livraisons fiables', () => {
    it('crée une tournée avec total recalculé et numéro séquentiel, puis la clôture atomiquement', async () => {
      const produit = await creerProduit('tournee', 30);
      const commandeA = await creerCommandeClient(produit.id, 2); // 10000
      const commandeB = await creerCommandeClient(produit.id, 1); // 5000
      await patchStatut(commandeA.id, 'VALIDEE').expect(200);
      await patchStatut(commandeB.id, 'VALIDEE').expect(200);

      const creation = await creerTournee({
        cmdIds: [commandeA.id, commandeB.id],
        total: 1, // ignoré : recalculé côté serveur
        commission: 500,
        carburant: 1000,
      });
      expect(creation.status).toBe(201);
      const tournee = creation.body;
      expect(tournee.num).toMatch(/^[A-Z0-9]+-\d+$/);
      expect(Number(tournee.total)).toBe(15000);
      expect(Number(tournee.commission)).toBe(500);
      expect(Number(tournee.carburant)).toBe(1000);
      expect(tournee.statut).toBe('PLANIFIEE');
      expect(tournee.nbCommandes).toBe(2);
      expect(tournee.cmdIds.sort()).toEqual([commandeA.id, commandeB.id].sort());

      const detailA = await detailCommande(commandeA.id);
      const detailB = await detailCommande(commandeB.id);
      expect(detailA.statut).toBe('EXPEDIEE');
      expect(detailB.statut).toBe('EXPEDIEE');
      expect(detailA.historique.some((h: any) => h.details?.includes(tournee.num))).toBe(true);
      expect(detailB.historique.some((h: any) => h.details?.includes(tournee.num))).toBe(true);
      // L'expédition ne touche pas au stock physique.
      expect(await etatProduit(produit.id)).toEqual({ stock: 30, stockReserve: 3 });

      // Une commande déjà dans une tournée active ne peut pas être ajoutée à une autre.
      const doublon = await creerTournee({ cmdIds: [commandeA.id] });
      expect(doublon.status).toBe(400);
      expect(doublon.body.message).toContain('tournée active');

      // Clôture : les deux commandes sont livrées, le stock est décrémenté une seule fois.
      const cloture = await terminerTournee(tournee.id).expect(200);
      expect(cloture.body.statut).toBe('TERMINEE');
      expect((await detailCommande(commandeA.id)).statut).toBe('LIVREE');
      expect((await detailCommande(commandeB.id)).statut).toBe('LIVREE');
      expect(await etatProduit(produit.id)).toEqual({ stock: 27, stockReserve: 0 });
      expect(await compterMouvements(produit.id, commandeA.num, 'SORTIE')).toBe(1);
      expect(await compterMouvements(produit.id, commandeB.num, 'SORTIE')).toBe(1);
      const detailALivre = await detailCommande(commandeA.id);
      expect(
        detailALivre.historique.some(
          (h: any) => h.action === 'LIVRAISON' && h.details?.includes(tournee.num),
        ),
      ).toBe(true);

      // Idempotence : une tournée déjà terminée ne peut pas être re-clôturée.
      const reCloture = await terminerTournee(tournee.id).expect(400);
      expect(reCloture.body.message).toContain('déjà terminée');
      expect(await etatProduit(produit.id)).toEqual({ stock: 27, stockReserve: 0 });
      expect(await compterMouvements(produit.id, commandeA.num, 'SORTIE')).toBe(1);
      expect(await compterMouvements(produit.id, commandeB.num, 'SORTIE')).toBe(1);
    });

    it('refuse les commandes inconnues, annulées, livrées ou brouillon et les paramètres invalides', async () => {
      const produit = await creerProduit('validation', 10);
      const annulee = await creerCommandeClient(produit.id, 1);
      await patchStatut(annulee.id, 'ANNULEE').expect(200);
      const livree = await creerCommandeClient(produit.id, 1);
      await patchStatut(livree.id, 'LIVREE').expect(200);
      const brouillon = await creerCommandeDirecte('BROUILLON');
      const etatAvant = await etatProduit(produit.id); // stock 9, réserve 0

      const inconnue = await creerTournee({
        cmdIds: ['00000000-0000-4000-8000-000000000000'],
      });
      expect(inconnue.status).toBe(400);
      expect(inconnue.body.message).toContain('introuvable');

      const surAnnulee = await creerTournee({ cmdIds: [annulee.id] });
      expect(surAnnulee.status).toBe(400);
      expect(surAnnulee.body.message).toContain('annulée');

      const surLivree = await creerTournee({ cmdIds: [livree.id] });
      expect(surLivree.status).toBe(400);
      expect(surLivree.body.message).toContain('déjà livrée');

      const surBrouillon = await creerTournee({ cmdIds: [brouillon.id] });
      expect(surBrouillon.status).toBe(400);
      expect(surBrouillon.body.message).toContain('brouillon');

      const sansCommande = await creerTournee({ cmdIds: [] });
      expect(sansCommande.status).toBe(400);
      const sansTableau = await creerTournee({});
      expect(sansTableau.status).toBe(400);

      const statutTerminee = await creerTournee({ cmdIds: [brouillon.id], statut: 'TERMINEE' });
      expect(statutTerminee.status).toBe(400);
      const statutAnnulee = await creerTournee({ cmdIds: [brouillon.id], statut: 'ANNULEE' });
      expect(statutAnnulee.status).toBe(400);

      const commissionNegative = await creerTournee({ cmdIds: [brouillon.id], commission: -100 });
      expect(commissionNegative.status).toBe(400);
      const carburantNegative = await creerTournee({ cmdIds: [brouillon.id], carburant: -1 });
      expect(carburantNegative.status).toBe(400);

      const mauvaisLivreur = await creerTournee({ cmdIds: [brouillon.id], livreurId: adminId });
      expect(mauvaisLivreur.status).toBe(400);
      expect(mauvaisLivreur.body.message).toContain('Livreur');
      const livreurInconnu = await creerTournee({
        cmdIds: [brouillon.id],
        livreurId: '00000000-0000-4000-8000-000000000000',
      });
      expect(livreurInconnu.status).toBe(400);
      expect(livreurInconnu.body.message).toContain('Livreur introuvable');

      // Aucun de ces refus n'a modifié les statuts ni le stock.
      expect((await detailCommande(annulee.id)).statut).toBe('ANNULEE');
      expect((await detailCommande(livree.id)).statut).toBe('LIVREE');
      expect(await etatProduit(produit.id)).toEqual(etatAvant);
    });

    it('ignore une commande annulée avant la clôture, gère les rôles et l’assignation du livreur', async () => {
      const produit = await creerProduit('cloture', 20);
      const commandeE = await creerCommandeClient(produit.id, 1);
      const commandeF = await creerCommandeClient(produit.id, 1);
      await patchStatut(commandeE.id, 'VALIDEE').expect(200);
      await patchStatut(commandeF.id, 'VALIDEE').expect(200);

      const creationL2 = await creerTournee({ cmdIds: [commandeE.id, commandeF.id] });
      expect(creationL2.status).toBe(201);
      const tourneeL2 = creationL2.body;
      expect(await etatProduit(produit.id)).toEqual({ stock: 20, stockReserve: 2 });

      // La commande E est annulée alors que la tournée est encore active.
      await patchStatut(commandeE.id, 'ANNULEE').expect(200);
      expect(await etatProduit(produit.id)).toEqual({ stock: 20, stockReserve: 1 });

      // La clôture livre uniquement F, sans bloquer sur E qui reste annulée.
      await terminerTournee(tourneeL2.id).expect(200);
      expect((await detailCommande(commandeE.id)).statut).toBe('ANNULEE');
      expect((await detailCommande(commandeF.id)).statut).toBe('LIVREE');
      expect(await etatProduit(produit.id)).toEqual({ stock: 19, stockReserve: 0 });
      expect(await compterMouvements(produit.id, commandeE.num, 'SORTIE')).toBe(0);
      expect(await compterMouvements(produit.id, commandeF.num, 'SORTIE')).toBe(1);

      // Rôles et assignation : une tournée assignée au livreur 1 ne peut être clôturée que par lui
      // (ou par un admin), et le livreur 2 ne la voit même pas dans sa liste.
      const commandeG = await creerCommandeClient(produit.id, 1);
      await patchStatut(commandeG.id, 'VALIDEE').expect(200);
      const creationL4 = await creerTournee({
        cmdIds: [commandeG.id],
        livreurId: livreur1Id,
      });
      expect(creationL4.status).toBe(201);
      const tourneeL4 = creationL4.body;
      expect(tourneeL4.livreurId).toBe(livreur1Id);

      const refusClient = await creerTournee({ cmdIds: [commandeG.id] }, clientToken);
      expect(refusClient.status).toBe(403);
      const refusLivreurCreation = await creerTournee({ cmdIds: [commandeG.id] }, livreur1Token);
      expect(refusLivreurCreation.status).toBe(403);

      const listeL1 = await request(app.getHttpServer())
        .get('/api/v1/livraisons')
        .set(auth(livreur1Token))
        .expect(200);
      expect(listeL1.body.data.some((l: any) => l.id === tourneeL4.id)).toBe(true);
      const listeL2 = await request(app.getHttpServer())
        .get('/api/v1/livraisons')
        .set(auth(livreur2Token))
        .expect(200);
      expect(listeL2.body.data.some((l: any) => l.id === tourneeL4.id)).toBe(false);

      const refusLivreur2 = await terminerTournee(tourneeL4.id, livreur2Token);
      expect(refusLivreur2.status).toBe(403);
      expect(refusLivreur2.body.message).toContain('pas assignée');
      expect((await detailCommande(commandeG.id)).statut).toBe('EXPEDIEE');

      const refusAnonyme = await request(app.getHttpServer())
        .patch(`/api/v1/livraisons/${tourneeL4.id}/terminer`)
        .expect(401);
      expect(refusAnonyme.status).toBe(401);

      // Le livreur assigné peut clôturer sa tournée : la commande G est livrée.
      const clotureL4 = await terminerTournee(tourneeL4.id, livreur1Token);
      expect(clotureL4.status).toBe(200);
      expect(clotureL4.body.statut).toBe('TERMINEE');
      expect((await detailCommande(commandeG.id)).statut).toBe('LIVREE');
      expect(await etatProduit(produit.id)).toEqual({ stock: 18, stockReserve: 0 });

      // Admin re-clôture : refus propre (400), pas d'erreur serveur.
      const reCloture = await terminerTournee(tourneeL4.id);
      expect(reCloture.status).toBe(400);
      expect(reCloture.body.message).toContain('déjà terminée');

      // Tournée inconnue
      const inconnue = await terminerTournee('00000000-0000-4000-8000-000000000000');
      expect(inconnue.status).toBe(404);

      // Un client ne peut pas changer le statut d'une commande.
      const refusStatutClient = await patchStatut(commandeG.id, 'ANNULEE', clientToken);
      expect(refusStatutClient.status).toBe(403);
      expect((await detailCommande(commandeG.id)).statut).toBe('LIVREE');
    });
  });
});
