/**
 * Seed de production — aucun compte de démonstration.
 *
 * Variables obligatoires :
 *   ADMIN_EMAIL, ADMIN_PASSWORD, TENANT_SLUG, TENANT_NOM
 *
 * Refuse les mots de passe de démonstration connus.
 */
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const MOTS_DE_PASSE_INTERDITS = ['Admin123!', 'Client123!', 'password', 'changeme'];

async function main() {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  const slug = (process.env.TENANT_SLUG || '').trim();
  const nom = (process.env.TENANT_NOM || '').trim();

  const manquants = [
    !email && 'ADMIN_EMAIL',
    !password && 'ADMIN_PASSWORD',
    !slug && 'TENANT_SLUG',
    !nom && 'TENANT_NOM',
  ].filter(Boolean);

  if (manquants.length) {
    throw new Error(`Variables manquantes pour le seed de production : ${manquants.join(', ')}`);
  }
  if (!email.includes('@')) throw new Error('ADMIN_EMAIL invalide');
  if (password.length < 12) throw new Error('ADMIN_PASSWORD doit contenir au moins 12 caractères');
  if (MOTS_DE_PASSE_INTERDITS.includes(password)) {
    throw new Error('ADMIN_PASSWORD utilise un mot de passe de démonstration interdit');
  }

  const tenant = await prisma.tenant.upsert({
    where: { slug },
    update: { nom, actif: true },
    create: { nom, slug, actif: true },
  });

  // Ne jamais écraser un compte existant : le mot de passe, le rôle et l'état
  // de l'administrateur peuvent avoir été modifiés depuis le dernier déploiement.
  const existant = await prisma.user.findUnique({
    where: { tenantId_email: { tenantId: tenant.id, email } },
  });
  if (existant) {
    console.log(`Administrateur existant conservé : ${email}`);
  } else {
    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.user.create({
      data: {
        tenantId: tenant.id,
        email,
        passwordHash,
        nom: 'Admin',
        prenom: nom,
        role: 'ADMIN',
        actif: true,
      },
    });
    console.log(`Administrateur créé : ${email}`);
  }

  await prisma.parametresEntreprise.upsert({
    where: { tenantId: tenant.id },
    update: {},
    create: { tenantId: tenant.id, nomEntreprise: nom },
  });

  console.log(`Tenant de production prêt : ${nom} (${tenant.id})`);
  console.log(`Administrateur : ${email}`);
  console.log('Aucun compte de démonstration créé.');
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
