/**
 * Seed déterministe pour la base de tests (`*_test`).
 * Ce fichier n'est jamais exécuté en production.
 */
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const PRODUITS = [
  { nom: 'Paracétamol 500mg', categorie: 'Médicament', prixAchatHT: 700, prixVenteHT: 1000, stock: 120, seuilAlerte: 10 },
  { nom: 'Eau minérale 1,5L', categorie: 'Boisson', prixAchatHT: 250, prixVenteHT: 400, stock: 300, seuilAlerte: 30 },
  { nom: 'Savon de Marseille', categorie: 'Hygiène', prixAchatHT: 400, prixVenteHT: 650, stock: 80, seuilAlerte: 15 },
  { nom: 'Riz parfumé 5kg', categorie: 'Alimentaire', prixAchatHT: 3500, prixVenteHT: 4500, stock: 40, seuilAlerte: 8 },
  { nom: 'Café moulu 250g', categorie: 'Alimentaire', prixAchatHT: 1800, prixVenteHT: 2600, stock: 2, seuilAlerte: 10 },
];

async function creerTenant(nom: string, slug: string, emailAdmin: string, mdpAdmin: string) {
  const tenant = await prisma.tenant.upsert({
    where: { slug },
    update: { nom, actif: true },
    create: { nom, slug, actif: true },
  });

  const passwordHash = await bcrypt.hash(mdpAdmin, 12);
  const admin = await prisma.user.upsert({
    where: { tenantId_email: { tenantId: tenant.id, email: emailAdmin } },
    update: { passwordHash, actif: true },
    create: {
      tenantId: tenant.id,
      email: emailAdmin,
      passwordHash,
      nom: 'Admin',
      prenom: nom,
      role: 'ADMIN',
      actif: true,
    },
  });

  return { tenant, admin };
}

async function main() {
  console.log('=== Seed de test (base _test) ===');

  const { tenant: tenantA } = await creerTenant(
    'Chams Entreprise Groups (Demo)',
    'chams-demo',
    'admin@chams.ci',
    'Admin123!',
  );
  const { tenant: tenantB } = await creerTenant(
    'Tenant B (test isolation)',
    'chams-tenant-b',
    'admin-b@chams.ci',
    'AdminB123!',
  );

  // Paramètres entreprise A
  await prisma.parametresEntreprise.upsert({
    where: { tenantId: tenantA.id },
    update: {},
    create: { tenantId: tenantA.id, nomEntreprise: 'Chams Entreprise Groups' },
  });

  // Client A + compte client
  let clientA = await prisma.client.findFirst({
    where: { tenantId: tenantA.id, nom: 'Pharmacie Test' },
  });
  if (!clientA) {
    clientA = await prisma.client.create({
      data: {
        tenantId: tenantA.id,
        nom: 'Pharmacie Test',
        type: 'Pharmacie',
        quartier: 'Cocody',
        commune: 'Cocody',
        tel: '+2250700000000',
        adresse: 'Abidjan, Cocody',
        remise: 0,
      },
    });
  }
  const clientPassword = await bcrypt.hash('Client123!', 12);
  await prisma.user.upsert({
    where: { tenantId_email: { tenantId: tenantA.id, email: 'client@test.ci' } },
    update: { passwordHash: clientPassword, clientId: clientA.id, actif: true },
    create: {
      tenantId: tenantA.id,
      email: 'client@test.ci',
      passwordHash: clientPassword,
      nom: 'Test',
      prenom: 'Client',
      role: 'CLIENT',
      clientId: clientA.id,
      actif: true,
    },
  });

  // Client B
  let clientB = await prisma.client.findFirst({
    where: { tenantId: tenantB.id, nom: 'Client Tenant B' },
  });
  if (!clientB) {
    clientB = await prisma.client.create({
      data: {
        tenantId: tenantB.id,
        nom: 'Client Tenant B',
        type: 'Boutique',
        tel: '+2250700000001',
        adresse: 'Abidjan, Yopougon',
      },
    });
  }

  // Fournisseur A
  let fournisseurA = await prisma.fournisseur.findFirst({
    where: { tenantId: tenantA.id, nom: 'Fournisseur Test' },
  });
  if (!fournisseurA) {
    fournisseurA = await prisma.fournisseur.create({
      data: {
        tenantId: tenantA.id,
        nom: 'Fournisseur Test',
        contact: 'M. Koffi',
        tel: '+2250700000002',
      },
    });
  }

  // Produits A
  for (const p of PRODUITS) {
    const tvaVente = true;
    const prixVente = Math.round(p.prixVenteHT * 1.18);
    const existant = await prisma.produit.findFirst({
      where: { tenantId: tenantA.id, nom: p.nom },
    });
    const data = {
      tenantId: tenantA.id,
      nom: p.nom,
      categorie: p.categorie,
      prixAchatHT: p.prixAchatHT,
      prixAchat: Math.round(p.prixAchatHT * 1.18),
      prixAchatFacture: Math.round(p.prixAchatHT * 1.18),
      prixVenteHT: p.prixVenteHT,
      prixVente,
      prixGros: Math.round(prixVente * 0.9),
      marge: 20,
      stock: p.stock,
      stockReserve: 0,
      seuilAlerte: p.seuilAlerte,
      tvaVente,
      fournisseur: fournisseurA.nom,
      actif: true,
    };
    if (existant) {
      await prisma.produit.update({ where: { id: existant.id }, data });
    } else {
      await prisma.produit.create({ data });
    }
  }

  // Commande de démonstration stable (nécessaire aux suites tournées / rapports)
  const commandeExistante = await prisma.commande.findFirst({
    where: { tenantId: tenantA.id },
  });
  if (!commandeExistante) {
    const produit = await prisma.produit.findFirst({
      where: { tenantId: tenantA.id, nom: PRODUITS[0].nom },
    });
    if (produit) {
      const total = Number(produit.prixVente);
      await prisma.commande.create({
        data: {
          tenantId: tenantA.id,
          num: 'CMD-SEED-001',
          clientId: clientA.id,
          clientNom: clientA.nom,
          date: new Date(),
          subtotal: total,
          remise: 0,
          total,
          statut: 'EN_ATTENTE_VALIDATION',
          paiementStatut: 'NON_PAYE',
          montantPaye: 0,
          notes: 'Commande de seed (test)',
          lignes: {
            create: [
              {
                produitId: produit.id,
                produitNom: produit.nom,
                qte: 1,
                prixUnit: produit.prixVente,
                prixAchat: produit.prixAchat,
                typePrix: 'public',
              },
            ],
          },
          historique: {
            create: [
              {
                action: 'CREATION',
                details: 'Commande de seed (test)',
              },
            ],
          },
        },
      });
      await prisma.produit.update({
        where: { id: produit.id },
        data: { stockReserve: { increment: 1 } },
      });
    }
  }

  // Produit B (pour l'isolation)
  const produitB = await prisma.produit.findFirst({
    where: { tenantId: tenantB.id, nom: 'Produit Tenant B' },
  });
  if (!produitB) {
    await prisma.produit.create({
      data: {
        tenantId: tenantB.id,
        nom: 'Produit Tenant B',
        categorie: 'Divers',
        prixAchatHT: 1000,
        prixAchat: 1180,
        prixAchatFacture: 1180,
        prixVenteHT: 1500,
        prixVente: 1770,
        marge: 20,
        stock: 50,
        actif: true,
      },
    });
  }

  console.log(`Tenant A : ${tenantA.id}`);
  console.log(`Tenant B : ${tenantB.id}`);
  console.log(`Client A : ${clientA.id}`);
  console.log(`Client B : ${clientB.id}`);
  console.log('=== Seed de test terminé ===');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
