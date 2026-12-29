import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaClient } from '@prisma/client';

/**
 * Tests e2e Chantier 6 (lots et péremption) :
 * - saisie / modification du numéro de lot et de la date de péremption ;
 * - alertes de péremption (produits périmés / bientôt périmés, stock > 0) ;
 * - écran Péremption : statistiques, filtres, horizon, recherche, pagination ;
 * - notifications automatiques (déduplication quotidienne) ;
 * - compteurs du tableau de bord ;
 * - contrôle des rôles.
 *
 * Toutes les données créées sont supprimées en fin de suite.
 */
describe('Chantier 6 - lots et péremption (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let adminToken: string;
  let clientToken: string;
  let tenantId: string;
  let comptableId: string | null = null;

  const suffixe = Date.now();
  const prefixe = `ZZ-C6-${suffixe}`;
  const noms = {
    perime: `${prefixe}-perime`,
    proche: `${prefixe}-proche`,
    limite: `${prefixe}-limite`,
    ok: `${prefixe}-ok`,
    sansDate: `${prefixe}-sans-date`,
    maj: `${prefixe}-maj`,
    perimeZero: `${prefixe}-perime-zero`,
    procheZero: `${prefixe}-proche-zero`,
  };
  const ids: Record<string, string> = {};
  const debutSuite = new Date();
  const TYPES_PEREMPTION = ['PRODUIT_PERIME', 'PEREMPTION_PROCHE'];

  const auth = () => ({ Authorization: `Bearer ${adminToken}` });

  function dateRelative(jours: number): string {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + jours);
    return d.toISOString().slice(0, 10);
  }

  async function creerProduit(cle: string, options: {
    stock: number;
    prixAchat: number;
    datePeremption?: string;
    numeroLot?: string;
  }) {
    const res = await request(app.getHttpServer())
      .post('/api/v1/produits')
      .set(auth())
      .send({
        nom: noms[cle as keyof typeof noms],
        categorie: 'Test',
        prixAchat: options.prixAchat,
        prixAchatHT: options.prixAchat,
        prixAchatFacture: options.prixAchat,
        prixVente: options.prixAchat * 2,
        prixVenteHT: options.prixAchat * 2,
        stock: options.stock,
        seuilAlerte: 2,
        datePeremption: options.datePeremption ?? '',
        numeroLot: options.numeroLot ?? '',
      });
    expect(res.status).toBe(201);
    ids[cle] = res.body.id;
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
      const tousIds = Object.values(ids);
      await prisma.notification.deleteMany({
        where: {
          tenantId,
          type: { in: TYPES_PEREMPTION },
          createdAt: { gte: debutSuite },
        },
      });
      if (tousIds.length > 0) {
        await prisma.mouvementStock.deleteMany({ where: { produitId: { in: tousIds } } });
        await prisma.produit.deleteMany({ where: { id: { in: tousIds } } });
      }
      if (comptableId) {
        await prisma.user.deleteMany({ where: { id: comptableId } });
      }
    } finally {
      await prisma.$disconnect();
      await app.close();
    }
  });

  describe('Saisie et modification du lot et de la date de péremption', () => {
    it('crée les produits de test avec leur lot et leur date', async () => {
      const perime = await creerProduit('perime', { stock: 8, prixAchat: 500, datePeremption: dateRelative(-10), numeroLot: 'LOT-PERIME' });
      expect(perime.numeroLot).toBe('LOT-PERIME');
      expect(String(perime.datePeremption).slice(0, 10)).toBe(dateRelative(-10));

      await creerProduit('proche', { stock: 5, prixAchat: 1000, datePeremption: dateRelative(10), numeroLot: 'LOT-PROCHE' });
      await creerProduit('limite', { stock: 3, prixAchat: 200, datePeremption: dateRelative(30), numeroLot: 'LOT-LIMITE' });
      await creerProduit('ok', { stock: 7, prixAchat: 2500, datePeremption: dateRelative(120), numeroLot: 'LOT-OK' });
      await creerProduit('sansDate', { stock: 2, prixAchat: 100, numeroLot: '' });
      await creerProduit('maj', { stock: 1, prixAchat: 100 });
      await creerProduit('perimeZero', { stock: 0, prixAchat: 500, datePeremption: dateRelative(-5), numeroLot: 'LOT-PZ' });
      await creerProduit('procheZero', { stock: 0, prixAchat: 1000, datePeremption: dateRelative(5), numeroLot: 'LOT-PRZ' });

      // Un lot vide est stocké à null (pas de chaîne vide en base).
      const sansDate = await request(app.getHttpServer())
        .get(`/api/v1/produits/${ids.sansDate}`)
        .set(auth())
        .expect(200);
      expect(sansDate.body.numeroLot).toBeNull();
      expect(sansDate.body.datePeremption).toBeNull();
    });

    it('modifie puis efface le lot et la date de péremption', async () => {
      const patch = await request(app.getHttpServer())
        .patch(`/api/v1/produits/${ids.maj}`)
        .set(auth())
        .send({ numeroLot: 'LOT-MAJ-01', datePeremption: dateRelative(5) })
        .expect(200);
      expect(patch.body.numeroLot).toBe('LOT-MAJ-01');
      expect(String(patch.body.datePeremption).slice(0, 10)).toBe(dateRelative(5));

      const efface = await request(app.getHttpServer())
        .patch(`/api/v1/produits/${ids.maj}`)
        .set(auth())
        .send({ numeroLot: '', datePeremption: '' })
        .expect(200);
      expect(efface.body.numeroLot).toBeNull();
      expect(efface.body.datePeremption).toBeNull();
      // Modifier le lot/la date ne crée aucun mouvement de stock.
      const mouvements = await prisma.mouvementStock.count({ where: { produitId: ids.maj } });
      expect(mouvements).toBe(1); // uniquement le stock initial
    });
  });

  describe('Alertes de péremption', () => {
    it('liste les produits périmés et bientôt périmés encore en stock', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/produits/alertes')
        .set(auth())
        .expect(200);

      expect(Array.isArray(res.body.ruptures)).toBe(true);
      expect(Array.isArray(res.body.faibles)).toBe(true);
      expect(res.body.seuilPeremptionJours).toBe(30);
      expect(Array.isArray(res.body.perimes)).toBe(true);
      expect(Array.isArray(res.body.bientotPerimes)).toBe(true);

      const idsPerimes = res.body.perimes.map((p: any) => p.id);
      expect(idsPerimes).toContain(ids.perime);
      expect(idsPerimes).not.toContain(ids.perimeZero);
      const perime = res.body.perimes.find((p: any) => p.id === ids.perime);
      expect(perime).toMatchObject({
        numeroLot: 'LOT-PERIME',
        statutPeremption: 'PERIME',
        prixAchat: 500,
        stock: 8,
      });
      expect(perime.joursAvantPeremption).toBeLessThan(0);

      const idsProches = res.body.bientotPerimes.map((p: any) => p.id);
      expect(idsProches).toContain(ids.proche);
      expect(idsProches).toContain(ids.limite);
      expect(idsProches).not.toContain(ids.procheZero);
      expect(idsProches).not.toContain(ids.ok);
      expect(idsProches).not.toContain(ids.sansDate);
      const proche = res.body.bientotPerimes.find((p: any) => p.id === ids.proche);
      expect(proche.statutPeremption).toBe('PROCHE');
      expect(proche.joursAvantPeremption).toBe(10);
      expect(res.body.totalPeremption).toBeGreaterThanOrEqual(3);
    });
  });

  describe('Écran Péremption (liste, filtres, statistiques)', () => {
    it('retourne statistiques, tri par urgence et pagination', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/produits/peremption')
        .query({ search: prefixe, limit: 3, page: 1 })
        .set(auth())
        .expect(200);

      expect(res.body.data).toHaveLength(3);
      expect(res.body.meta).toMatchObject({ page: 1, limit: 3, total: 8, totalPages: 3 });
      // Le produit le plus périmé (J-10) arrive en premier.
      expect(res.body.data[0].id).toBe(ids.perime);
      expect(res.body.data[0].statutPeremption).toBe('PERIME');
      expect(res.body.data[0].valeurStock).toBe(4000);

      const page3 = await request(app.getHttpServer())
        .get('/api/v1/produits/peremption')
        .query({ search: prefixe, limit: 3, page: 3 })
        .set(auth())
        .expect(200);
      expect(page3.body.data).toHaveLength(2);
      // Les produits sans date arrivent en dernier.
      expect(page3.body.data.map((p: any) => p.statutPeremption)).toEqual(['SANS_DATE', 'SANS_DATE']);

      // Les statistiques portent sur tout le catalogue actif, pas seulement les 3 lignes.
      const stats = res.body.stats;
      expect(stats.total).toBeGreaterThanOrEqual(8);
      expect(stats.perimes).toBeGreaterThanOrEqual(2);
      expect(stats.proches).toBeGreaterThanOrEqual(2);
      expect(stats.ok).toBeGreaterThanOrEqual(1);
      expect(stats.sansDate).toBeGreaterThanOrEqual(2);
      expect(stats.seuilJours).toBe(30);
      expect(stats.valeurPerimee).toBeGreaterThanOrEqual(4000);
      expect(stats.valeurProche).toBeGreaterThanOrEqual(5600);
      expect(stats.valeurTotale).toBeGreaterThanOrEqual(4000 + 5600 + 17500);
    });

    it('filtre par statut et par horizon (jours)', async () => {
      const perimes = await request(app.getHttpServer())
        .get('/api/v1/produits/peremption')
        .query({ search: prefixe, statut: 'PERIME', limit: 50 })
        .set(auth())
        .expect(200);
      expect(perimes.body.meta.total).toBe(2);
      expect(perimes.body.data.map((p: any) => p.id).sort()).toEqual([ids.perime, ids.perimeZero].sort());
      expect(perimes.body.data.every((p: any) => p.statutPeremption === 'PERIME')).toBe(true);

      const proches30 = await request(app.getHttpServer())
        .get('/api/v1/produits/peremption')
        .query({ search: prefixe, statut: 'PROCHE', jours: 30, limit: 50 })
        .set(auth())
        .expect(200);
      expect(proches30.body.data.map((p: any) => p.id).sort()).toEqual(
        [ids.proche, ids.limite, ids.procheZero].sort(),
      );
      expect(proches30.body.stats.seuilJours).toBe(30);

      // Horizon plus court : le produit à J+30 n'est plus « proche ».
      const proches15 = await request(app.getHttpServer())
        .get('/api/v1/produits/peremption')
        .query({ search: prefixe, statut: 'PROCHE', jours: 15, limit: 50 })
        .set(auth())
        .expect(200);
      expect(proches15.body.data.map((p: any) => p.id)).toContain(ids.proche);
      expect(proches15.body.data.map((p: any) => p.id)).not.toContain(ids.limite);
      expect(proches15.body.stats.seuilJours).toBe(15);

      const ok = await request(app.getHttpServer())
        .get('/api/v1/produits/peremption')
        .query({ search: prefixe, statut: 'OK', limit: 50 })
        .set(auth())
        .expect(200);
      expect(ok.body.data.map((p: any) => p.id)).toEqual([ids.ok]);

      const sansDate = await request(app.getHttpServer())
        .get('/api/v1/produits/peremption')
        .query({ search: prefixe, statut: 'SANS_DATE', limit: 50 })
        .set(auth())
        .expect(200);
      expect(sansDate.body.data.map((p: any) => p.id).sort()).toEqual([ids.sansDate, ids.maj].sort());
    });

    it('recherche par lot ou par nom et tolère un horizon invalide', async () => {
      const parLot = await request(app.getHttpServer())
        .get('/api/v1/produits/peremption')
        .query({ search: 'LOT-PROCHE' })
        .set(auth())
        .expect(200);
      expect(parLot.body.meta.total).toBe(1);
      expect(parLot.body.data[0].id).toBe(ids.proche);

      const parNom = await request(app.getHttpServer())
        .get('/api/v1/produits/peremption')
        .query({ search: noms.ok })
        .set(auth())
        .expect(200);
      expect(parNom.body.meta.total).toBe(1);
      expect(parNom.body.data[0].numeroLot).toBe('LOT-OK');
      expect(parNom.body.data[0].joursAvantPeremption).toBe(120);

      const horizonInvalide = await request(app.getHttpServer())
        .get('/api/v1/produits/peremption')
        .query({ search: prefixe, jours: 'abc' })
        .set(auth())
        .expect(200);
      expect(horizonInvalide.body.stats.seuilJours).toBe(30);

      const limite = await request(app.getHttpServer())
        .get('/api/v1/produits/peremption')
        .query({ search: prefixe, limit: 999 })
        .set(auth())
        .expect(200);
      expect(limite.body.meta.limit).toBe(200);
    });
  });

  describe('Notifications et tableau de bord', () => {
    it('génère une notification unique par jour pour les périmés et les proches', async () => {
      const premiere = await request(app.getHttpServer())
        .post('/api/v1/notifications/generer')
        .set(auth())
        .expect(201);

      const debutJour = new Date();
      debutJour.setHours(0, 0, 0, 0);
      const notifs = await prisma.notification.findMany({
        where: {
          tenantId,
          userId: null,
          type: { in: TYPES_PEREMPTION },
          createdAt: { gte: debutJour },
        },
      });
      const types = notifs.map((n) => n.type);
      expect(types).toEqual(expect.arrayContaining(TYPES_PEREMPTION));

      const perime = notifs.find((n) => n.type === 'PRODUIT_PERIME');
      expect(perime?.titre).toMatch(/périmé/i);
      expect(perime?.message).toContain(noms.perime);
      expect(perime?.message).toContain('LOT-PERIME');
      // Les produits sans stock ne déclenchent pas d'alerte de péremption.
      expect(perime?.message).not.toContain(noms.perimeZero);

      const proche = notifs.find((n) => n.type === 'PEREMPTION_PROCHE');
      expect(proche?.message).toContain(noms.proche);
      expect(proche?.message).toContain(noms.limite);
      expect(proche?.message).not.toContain(noms.procheZero);
      expect(proche?.message).not.toContain(noms.ok);

      // Deuxième appel le même jour : rien de recréé (déduplication).
      const seconde = await request(app.getHttpServer())
        .post('/api/v1/notifications/generer')
        .set(auth())
        .expect(201);
      expect(premiere.body).toHaveProperty('generated');
      expect(seconde.body.generated).toBe(0);
    });

    it('expose les compteurs de péremption dans le tableau de bord', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/finances/dashboard')
        .set(auth())
        .expect(200);
      expect(res.body.nbProduitsPerimes).toBeGreaterThanOrEqual(1);
      expect(res.body.nbProduitsPeremptionProche).toBeGreaterThanOrEqual(2);
    });
  });

  describe('Contrôle des rôles', () => {
    it('refuse les requêtes sans authentification ou avec un rôle client', async () => {
      await request(app.getHttpServer()).get('/api/v1/produits/peremption').expect(401);
      await request(app.getHttpServer())
        .get('/api/v1/produits/peremption')
        .set({ Authorization: `Bearer ${clientToken}` })
        .expect(403);
      await request(app.getHttpServer())
        .get('/api/v1/produits/alertes')
        .set({ Authorization: `Bearer ${clientToken}` })
        .expect(403);
    });

    it('autorise la lecture au comptable mais pas la modification du produit', async () => {
      const bcrypt = require('bcryptjs');
      const passwordHash = await bcrypt.hash('Comptable123!', 12);
      const comptable = await prisma.user.create({
        data: {
          tenantId,
          email: `comptable-c6-${suffixe}@chams.ci`,
          passwordHash,
          nom: 'Comptable',
          prenom: 'Test C6',
          role: 'COMPTABLE',
          actif: true,
        },
      });
      comptableId = comptable.id;

      const login = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: comptable.email, password: 'Comptable123!' })
        .expect(200);
      const token = login.body.accessToken;

      const lecture = await request(app.getHttpServer())
        .get('/api/v1/produits/peremption')
        .set({ Authorization: `Bearer ${token}` })
        .expect(200);
      expect(Array.isArray(lecture.body.data)).toBe(true);

      await request(app.getHttpServer())
        .patch(`/api/v1/produits/${ids.maj}`)
        .set({ Authorization: `Bearer ${token}` })
        .send({ numeroLot: 'INTERDIT' })
        .expect(403);
    });
  });
});
