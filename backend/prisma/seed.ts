import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('=== Seed de la base de données ===');

  // Créer un tenant de test
  const tenant = await prisma.tenant.upsert({
    where: { slug: 'chams-demo' },
    update: {},
    create: {
      nom: 'Chams Entreprise Groups (Demo)',
      slug: 'chams-demo',
      actif: true,
    },
  });
  console.log(`Tenant créé : ${tenant.nom} (${tenant.id})`);

  // Créer un super admin
  const adminPassword = await bcrypt.hash('Admin123!', 12);
  const admin = await prisma.user.upsert({
    where: { tenantId_email: { tenantId: tenant.id, email: 'admin@chams.ci' } },
    update: {},
    create: {
      tenantId: tenant.id,
      email: 'admin@chams.ci',
      passwordHash: adminPassword,
      nom: 'Admin',
      prenom: 'Chams',
      role: 'ADMIN',
    },
  });
  console.log(`Admin créé : ${admin.email} (mot de passe: Admin123!)`);

  // Créer un client de test avec compte
  const client = await prisma.client.create({
    data: {
      tenantId: tenant.id,
      nom: 'Pharmacie Test',
      type: 'Pharmacie',
      quartier: 'Cocody',
      commune: 'Cocody',
      tel: '+2250700000000',
      adresse: 'Abidjan, Cocody',
      caTotal: 0,
    },
  });

  const clientPassword = await bcrypt.hash('Client123!', 12);
  const clientUser = await prisma.user.create({
    data: {
      tenantId: tenant.id,
      email: 'client@test.ci',
      passwordHash: clientPassword,
      nom: 'Test',
      prenom: 'Client',
      role: 'CLIENT',
      clientId: client.id,
    },
  });
  console.log(`Client créé : ${client.nom} (${client.id})`);
  console.log(`Compte client : ${clientUser.email} (mot de passe: Client123!)`);

  console.log('\n=== Seed terminé ===');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
