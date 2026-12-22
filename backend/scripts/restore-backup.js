#!/usr/bin/env node
/**
 * Restauration de la sauvegarde JSON (export de l'ancienne application)
 * vers la base PostgreSQL Chams (Prisma).
 *
 * Usage :
 *   DATABASE_URL="postgresql://..." node scripts/restore-backup.js
 *
 * Options (variables d'environnement) :
 *   TENANT_ID     : id du tenant cible (défaut : tenant Railway chams-demo)
 *   BACKUP_FILE   : chemin du fichier JSON (défaut : ../Sauvegarde/...)
 *   CLEAN=1       : vide les données du tenant avant restauration
 */

const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');

const prisma = new PrismaClient();

const DEFAULT_TENANT_ID = '7e890f77-f559-4971-a020-bc4c33fab6f9';
const TENANT_ID = process.env.TENANT_ID || DEFAULT_TENANT_ID;

const BACKUP_FILE =
  process.env.BACKUP_FILE ||
  path.join(__dirname, '..', '..', '..', 'Sauvegarde', 'Chams_Entreprise_Sauvegarde_2026-11-16.json');

function num(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function dateOrNull(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function dateOrNow(value) {
  return dateOrNull(value) || new Date();
}

const STATUTS_PROFORMA = {
  'en attente': 'EN_ATTENTE',
  acceptee: 'ACCEPTEE',
  'acceptée': 'ACCEPTEE',
  refusee: 'REFUSEE',
  'refusée': 'REFUSEE',
  expiree: 'EXPIREE',
  'expirée': 'EXPIREE',
  EN_ATTENTE: 'EN_ATTENTE',
  ACCEPTEE: 'ACCEPTEE',
  REFUSEE: 'REFUSEE',
  EXPIREE: 'EXPIREE',
};

function statutProforma(value) {
  const key = String(value || '').trim();
  return STATUTS_PROFORMA[key] || STATUTS_PROFORMA[key.toLowerCase()] || 'EN_ATTENTE';
}

async function main() {
  if (!fs.existsSync(BACKUP_FILE)) {
    console.error('❌ Fichier de sauvegarde non trouvé :', BACKUP_FILE);
    process.exit(1);
  }

  console.log('📖 Lecture de la sauvegarde :', BACKUP_FILE);
  const backup = JSON.parse(fs.readFileSync(BACKUP_FILE, 'utf-8'));

  console.log('🔌 Connexion à la base de données…');
  await prisma.$connect();

  try {
    const tenant = await prisma.tenant.findUnique({ where: { id: TENANT_ID } });
    if (!tenant) {
      console.error('❌ Tenant introuvable :', TENANT_ID);
      console.log('   Vérifiez TENANT_ID ou créez le tenant (seed) avant de relancer.');
      process.exit(1);
    }
    console.log(`✅ Tenant : ${tenant.nom} (${tenant.slug})`);

    if (process.env.CLEAN === '1') {
      await cleanTenant();
    }

    // ---------------- CLIENTS ----------------
    const clients = Array.isArray(backup.clients) ? backup.clients : [];
    if (clients.length) {
      console.log(`📦 Clients : ${clients.length}`);
      for (const c of clients) {
        const data = {
          tenantId: TENANT_ID,
          nom: c.nom || 'Sans nom',
          type: c.type || 'Autre',
          quartier: c.quartier || null,
          commune: c.commune || null,
          tel: c.tel || null,
          responsable: c.responsable || null,
          adresse: c.adresse || null,
          notes: c.notes || null,
          remise: num(c.remise),
          delaiPaiement: num(c.delaiPaiement),
          plafondCredit: num(c.plafondCredit),
          caTotal: num(c.caTotal),
          lastPurchase: dateOrNull(c.lastPurchase),
          actif: c.actif !== false,
        };
        await prisma.client.upsert({
          where: { id: String(c.id) },
          update: data,
          create: { id: String(c.id), ...data },
        });
      }
      console.log('✅ Clients restaurés');
    }

    // ---------------- PRODUITS ----------------
    const produits = Array.isArray(backup.produits) ? backup.produits : [];
    if (produits.length) {
      console.log(`📦 Produits : ${produits.length}`);
      for (const p of produits) {
        const prixAchat = num(p.prixAchat);
        const prixVente = num(p.prixVente);
        const data = {
          tenantId: TENANT_ID,
          nom: p.nom || 'Produit sans nom',
          categorie: p.categorie || 'Autre',
          ref: p.ref || null,
          codeBarres: p.codeBarres || null,
          prixAchatHT: num(p.prixAchatHT, prixAchat),
          tvaAchat: p.tvaAchat === true,
          airsi: p.airsi === true,
          prixAchat,
          prixAchatFacture: num(p.prixAchatFacture, prixAchat),
          prixVenteHT: num(p.prixVenteHT, prixVente),
          tvaVente: p.tvaVente === true,
          prixVente,
          prixGros: p.prixGros === null || p.prixGros === undefined ? null : num(p.prixGros),
          marge: num(p.marge, prixVente > 0 ? ((prixVente - prixAchat) / prixVente) * 100 : 0),
          stock: Math.trunc(num(p.stock)),
          stockReserve: Math.trunc(num(p.stockReserve)),
          seuilAlerte: Math.trunc(num(p.seuilAlerte, 5)),
          stockMin: Math.trunc(num(p.stockMin)),
          stockMax: Math.trunc(num(p.stockMax)),
          fournisseur: p.fournisseur || null,
          unite: p.unite || null,
          datePeremption: dateOrNull(p.datePeremption),
          numeroLot: p.numeroLot || null,
          actif: p.actif !== false,
        };
        await prisma.produit.upsert({
          where: { id: String(p.id) },
          update: data,
          create: { id: String(p.id), ...data },
        });
      }
      console.log('✅ Produits restaurés');
    }

    // ---------------- FOURNISSEURS ----------------
    const fournisseurs = Array.isArray(backup.fournisseurs) ? backup.fournisseurs : [];
    for (const f of fournisseurs) {
      const data = {
        tenantId: TENANT_ID,
        nom: f.nom || 'Fournisseur',
        contact: f.contact || null,
        tel: f.tel || null,
        email: f.email || null,
        adresse: f.adresse || null,
        conditionsPaiement: f.conditionsPaiement || null,
        delaiLivraison: f.delaiLivraison === null || f.delaiLivraison === undefined ? null : Math.trunc(num(f.delaiLivraison)),
        evaluation: f.evaluation === null || f.evaluation === undefined ? null : num(f.evaluation),
        actif: f.actif !== false,
      };
      await prisma.fournisseur.upsert({
        where: { id: String(f.id) },
        update: data,
        create: { id: String(f.id), ...data },
      });
    }
    if (fournisseurs.length) console.log(`✅ Fournisseurs restaurés (${fournisseurs.length})`);

    // ---------------- COMMANDES ----------------
    const commandes = Array.isArray(backup.commandes) ? backup.commandes : [];
    for (const c of commandes) {
      const { lignes, ...rest } = c;
      const data = {
        tenantId: TENANT_ID,
        num: rest.num || `CMD-${String(rest.id).slice(-6)}`,
        clientId: String(rest.clientId),
        clientNom: rest.clientNom || '',
        date: dateOrNow(rest.date),
        subtotal: num(rest.subtotal),
        remise: num(rest.remise),
        total: num(rest.total),
        statut: rest.statut || 'EN_ATTENTE_VALIDATION',
        paiementStatut: rest.paiementStatut || 'NON_PAYE',
        montantPaye: num(rest.montantPaye),
        echeance: dateOrNull(rest.echeance),
        notes: rest.notes || null,
      };
      await prisma.commande.upsert({
        where: { id: String(rest.id) },
        update: data,
        create: { id: String(rest.id), ...data },
      });
      for (const l of lignes || []) {
        const ligneData = {
          commandeId: String(rest.id),
          produitId: String(l.produitId),
          produitNom: l.produitNom || '',
          qte: Math.trunc(num(l.qte)),
          prixUnit: num(l.prixUnit),
          prixAchat: num(l.prixAchat),
          typePrix: l.typePrix || null,
        };
        if (l.id) {
          await prisma.ligneCommande.upsert({
            where: { id: String(l.id) },
            update: ligneData,
            create: { id: String(l.id), ...ligneData },
          });
        } else {
          await prisma.ligneCommande.create({ data: ligneData });
        }
      }
    }
    if (commandes.length) console.log(`✅ Commandes restaurées (${commandes.length})`);

    // ---------------- ACHATS ----------------
    const achats = Array.isArray(backup.achats) ? backup.achats : [];
    for (const a of achats) {
      const { lignes, ...rest } = a;
      const data = {
        tenantId: TENANT_ID,
        date: dateOrNow(rest.date),
        fournisseurId: rest.fournisseurId ? String(rest.fournisseurId) : null,
        total: num(rest.total),
        modePaiement: rest.modePaiement || 'ESPECES',
        notes: rest.notes || null,
      };
      await prisma.achat.upsert({
        where: { id: String(rest.id) },
        update: data,
        create: { id: String(rest.id), ...data },
      });
      for (const l of lignes || []) {
        const ligneData = {
          achatId: String(rest.id),
          produitId: String(l.produitId),
          produitNom: l.produitNom || '',
          qte: Math.trunc(num(l.qte)),
          prixUnit: num(l.prixUnit),
        };
        if (l.id) {
          await prisma.ligneAchat.upsert({
            where: { id: String(l.id) },
            update: ligneData,
            create: { id: String(l.id), ...ligneData },
          });
        } else {
          await prisma.ligneAchat.create({ data: ligneData });
        }
      }
    }
    if (achats.length) console.log(`✅ Achats restaurés (${achats.length})`);

    // ---------------- LIVRAISONS ----------------
    const livraisons = Array.isArray(backup.livraisons) ? backup.livraisons : [];
    for (const l of livraisons) {
      const data = {
        tenantId: TENANT_ID,
        num: l.num || `LIV-${String(l.id).slice(-6)}`,
        date: dateOrNow(l.date),
        livreurId: l.livreurId || null,
        cmdIds: Array.isArray(l.cmdIds) ? l.cmdIds.map(String) : [],
        total: num(l.total),
        commission: num(l.commission),
        carburant: num(l.carburant),
        statut: l.statut || 'PLANIFIEE',
      };
      await prisma.livraison.upsert({
        where: { id: String(l.id) },
        update: data,
        create: { id: String(l.id), ...data },
      });
    }
    if (livraisons.length) console.log(`✅ Livraisons restaurées (${livraisons.length})`);

    // ---------------- PROFORMAS ----------------
    const proformas = Array.isArray(backup.proformas) ? backup.proformas : [];
    for (const pf of proformas) {
      const { lignes, ...rest } = pf;
      const data = {
        tenantId: TENANT_ID,
        ref: rest.ref || `PRO-${String(rest.id).slice(-6)}`,
        clientId: String(rest.clientId),
        date: dateOrNow(rest.date),
        validite: Math.trunc(num(rest.validite, 15)),
        subtotal: num(rest.subtotal),
        remise: num(rest.remise),
        total: num(rest.total),
        notes: rest.notes || null,
        statut: statutProforma(rest.statut),
        commandeGenereeId: rest.commandeGenereeId || null,
      };
      await prisma.proforma.upsert({
        where: { id: String(rest.id) },
        update: data,
        create: { id: String(rest.id), ...data },
      });
      for (const l of lignes || []) {
        const ligneData = {
          proformaId: String(rest.id),
          produitId: String(l.produitId),
          produitNom: l.produitNom || '',
          qte: Math.trunc(num(l.qte)),
          prixUnit: num(l.prixUnit),
          typePrix: l.typePrix || null,
        };
        if (l.id) {
          await prisma.ligneProforma.upsert({
            where: { id: String(l.id) },
            update: ligneData,
            create: { id: String(l.id), ...ligneData },
          });
        } else {
          await prisma.ligneProforma.create({ data: ligneData });
        }
      }
    }
    if (proformas.length) console.log(`✅ Proformas restaurées (${proformas.length})`);

    // ---------------- OBJECTIFS ----------------
    if (backup.objectifs && typeof backup.objectifs === 'object') {
      const entries = Object.entries(backup.objectifs);
      for (const [mois, data] of entries) {
        await prisma.objectif.upsert({
          where: { tenantId_mois: { tenantId: TENANT_ID, mois } },
          update: { ca: num(data.ca), cmds: Math.trunc(num(data.cmds)), clients: Math.trunc(num(data.clients)) },
          create: {
            tenantId: TENANT_ID,
            mois,
            ca: num(data.ca),
            cmds: Math.trunc(num(data.cmds)),
            clients: Math.trunc(num(data.clients)),
          },
        });
      }
      if (entries.length) console.log(`✅ Objectifs restaurés (${entries.length})`);
    }

    const totals = {
      clients: await prisma.client.count({ where: { tenantId: TENANT_ID } }),
      produits: await prisma.produit.count({ where: { tenantId: TENANT_ID } }),
      proformas: await prisma.proforma.count({ where: { tenantId: TENANT_ID } }),
      commandes: await prisma.commande.count({ where: { tenantId: TENANT_ID } }),
    };
    console.log('\n📊 Totaux en base pour ce tenant :', totals);
    console.log('\n🎉 Restauration terminée avec succès !');
  } catch (error) {
    console.error('❌ Erreur lors de la restauration :', error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

async function cleanTenant() {
  console.log('🧹 Nettoyage des données du tenant…');
  const where = { tenantId: TENANT_ID };
  await prisma.ligneProforma.deleteMany({ where: { proforma: { tenantId: TENANT_ID } } });
  await prisma.proforma.deleteMany({ where });
  await prisma.paiement.deleteMany({ where });
  await prisma.ligneCommande.deleteMany({ where: { commande: { tenantId: TENANT_ID } } });
  await prisma.historiqueCommande.deleteMany({ where: { commande: { tenantId: TENANT_ID } } });
  await prisma.commande.deleteMany({ where });
  await prisma.ligneAchat.deleteMany({ where: { achat: { tenantId: TENANT_ID } } });
  await prisma.achat.deleteMany({ where });
  await prisma.livraison.deleteMany({ where });
  await prisma.mouvementStock.deleteMany({ where });
  await prisma.produit.deleteMany({ where });
  await prisma.client.deleteMany({ where });
  await prisma.fournisseur.deleteMany({ where });
  await prisma.objectif.deleteMany({ where });
  console.log('✅ Données du tenant nettoyées');
}

main();
