/**
 * Script de migration des données existantes (localStorage JSON) vers PostgreSQL.
 *
 * Usage :
 *   npx ts-node scripts/migrate-data.ts --file ../Sauvegarde/Chams_Entreprise_Sauvegarde_2026-11-16.json --tenant-id <UUID>
 *
 * Prérequis :
 *   - Base de données PostgreSQL accessible
 *   - Tenant créé au préalable
 *   - Variables d'environnement DATABASE_URL configurées
 */

import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';

const prisma = new PrismaClient();

interface OldState {
  clients: any[];
  produits: any[];
  commandes: any[];
  livraisons: any[];
  proformas: any[];
  achats: any[];
  objectifs: Record<string, any>;
}

async function migrate(tenantId: string, filePath: string) {
  console.log('=== Migration des données ===');
  console.log(`Fichier source : ${filePath}`);
  console.log(`Tenant ID : ${tenantId}`);

  const raw = fs.readFileSync(filePath, 'utf-8');
  const state: OldState = JSON.parse(raw);

  // 1. Clients
  console.log(`\n--- Clients (${state.clients?.length || 0}) ---`);
  let clientsMigrated = 0;
  for (const c of state.clients || []) {
    try {
      await prisma.client.create({
        data: {
          tenantId,
          nom: c.nom || 'Sans nom',
          type: c.type || 'Autre',
          quartier: c.quartier || null,
          commune: c.commune || null,
          tel: c.tel || null,
          responsable: c.responsable || null,
          adresse: c.adresse || null,
          notes: c.notes || null,
          remise: c.remise || 0,
          delaiPaiement: c.delaiPaiement || 0,
          caTotal: c.caTotal || 0,
          lastPurchase: c.lastPurchase ? new Date(c.lastPurchase) : null,
        },
      });
      clientsMigrated++;
    } catch (e) {
      console.error(`  Erreur client ${c.nom}:`, e.message);
    }
  }
  console.log(`  ${clientsMigrated} clients migrés.`);

  // 2. Produits
  console.log(`\n--- Produits (${state.produits?.length || 0}) ---`);
  let produitsMigrated = 0;
  for (const p of state.produits || []) {
    try {
      await prisma.produit.create({
        data: {
          tenantId,
          nom: p.nom || 'Sans nom',
          categorie: p.categorie || 'Autre',
          ref: p.ref || null,
          prixAchatHT: p.prixAchatHT || p.prixAchat || 0,
          tvaAchat: p.tvaAchat || false,
          airsi: p.airsi || false,
          prixAchat: p.prixAchat || 0,
          prixAchatFacture: p.prixAchatFacture || p.prixAchat || 0,
          prixVenteHT: p.prixVenteHT || p.prixVente || 0,
          tvaVente: p.tvaVente || false,
          prixVente: p.prixVente || 0,
          prixGros: p.prixGros || null,
          marge: parseFloat(p.marge) || 0,
          stock: p.stock || 0,
          stockReserve: 0,
          seuilAlerte: p.seuilAlerte || 5,
          fournisseur: p.fournisseur?.trim() || null,
          unite: p.unite?.trim() || null,
        },
      });
      produitsMigrated++;
    } catch (e) {
      console.error(`  Erreur produit ${p.nom}:`, e.message);
    }
  }
  console.log(`  ${produitsMigrated} produits migrés.`);

  // 3. Commandes
  console.log(`\n--- Commandes (${state.commandes?.length || 0}) ---`);
  let commandesMigrated = 0;
  for (const c of state.commandes || []) {
    try {
      const commande = await prisma.commande.create({
        data: {
          tenantId,
          num: c.num,
          clientId: c.clientId,
          date: new Date(c.date),
          subtotal: c.subtotal || 0,
          remise: c.remise || 0,
          total: c.total || 0,
          statut: c.statut || 'EN_ATTENTE_VALIDATION',
          paiementStatut: c.paiementStatut || 'NON_PAYE',
          montantPaye: c.montantPaye || 0,
          echeance: c.echeance ? new Date(c.echeance) : null,
          notes: c.notes || null,
          lignes: {
            create: (c.lignes || []).map((l: any) => ({
              produitId: l.produitId,
              produitNom: l.produitNom,
              qte: l.qte,
              prixUnit: l.prixUnit,
              prixAchat: l.prixAchat || 0,
              typePrix: l.typePrix,
            })),
          },
        },
      });
      commandesMigrated++;
    } catch (e) {
      console.error(`  Erreur commande ${c.num}:`, e.message);
    }
  }
  console.log(`  ${commandesMigrated} commandes migrées.`);

  // 4. Proformas
  console.log(`\n--- Proformas (${state.proformas?.length || 0}) ---`);
  let proformasMigrated = 0;
  for (const pf of state.proformas || []) {
    try {
      await prisma.proforma.create({
        data: {
          tenantId,
          ref: pf.ref,
          clientId: pf.clientId,
          date: new Date(pf.date),
          validite: pf.validite || 15,
          subtotal: pf.subtotal || 0,
          remise: pf.remise || 0,
          total: pf.total || 0,
          notes: pf.notes || null,
          statut: pf.statut || 'EN_ATTENTE',
          lignes: {
            create: (pf.lignes || []).map((l: any) => ({
              produitId: l.produitId,
              produitNom: l.produitNom,
              qte: l.qte,
              prixUnit: l.prixUnit,
              typePrix: l.typePrix,
            })),
          },
        },
      });
      proformasMigrated++;
    } catch (e) {
      console.error(`  Erreur proforma ${pf.ref}:`, e.message);
    }
  }
  console.log(`  ${proformasMigrated} proformas migrées.`);

  // 5. Objectifs
  console.log(`\n--- Objectifs ---`);
  let objectifsMigrated = 0;
  const objectifs = state.objectifs || {};
  for (const [mois, obj] of Object.entries(objectifs)) {
    try {
      await prisma.objectif.create({
        data: {
          tenantId,
          mois,
          ca: obj.ca || 0,
          cmds: obj.cmds || 0,
          clients: obj.clients || 0,
        },
      });
      objectifsMigrated++;
    } catch (e) {
      console.error(`  Erreur objectif ${mois}:`, e.message);
    }
  }
  console.log(`  ${objectifsMigrated} objectifs migrés.`);

  console.log('\n=== Migration terminée ===');
  await prisma.$disconnect();
}

// CLI
const args = process.argv.slice(2);
const fileArg = args.find((a) => a.startsWith('--file='))?.split('=')[1];
const tenantArg = args.find((a) => a.startsWith('--tenant-id='))?.split('=')[1];

if (!fileArg || !tenantArg) {
  console.error('Usage: npx ts-node scripts/migrate-data.ts --file=<path> --tenant-id=<UUID>');
  process.exit(1);
}

migrate(tenantArg, fileArg).catch((e) => {
  console.error('Erreur fatale:', e);
  process.exit(1);
});
