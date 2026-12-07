/**
 * S0.11 — Vérifie qu'un déploiement part de zéro :
 *   1. crée une base vide (nom terminé par `_test`),
 *   2. applique `prisma migrate deploy`,
 *   3. exécute le seed de production minimal (un tenant + un admin),
 *   4. démarre l'API compilée et authentifie l'admin créé.
 *
 * La base cible est recréée à chaque exécution. Le rôle de DATABASE_URL doit
 * avoir le droit CREATEDB (cas des environnements de dev/CI).
 *
 * Usage :
 *   DATABASE_URL=postgresql://user:pass@localhost:5432/chams \
 *     npm run test:migrations
 */
import { PrismaClient } from '@prisma/client';
import { execFileSync, spawn } from 'child_process';
import * as path from 'path';

const RACINE = path.resolve(__dirname, '..');
const NOM_BASE = process.env.MIGRATION_DB_NAME || 'chams_migration_test';
const DB_ADMIN = process.env.MIGRATION_DB_ADMIN || 'postgres';
const EMAIL = 'admin@migration.ci';
const MOT_DE_PASSE = 'MotDePasseMigration123!';
const SLUG = 'migration-demo';
const PORT = Number(process.env.MIGRATION_PORT || 3211);

if (!NOM_BASE.endsWith('_test')) {
  throw new Error(`Refus : la base « ${NOM_BASE} » ne se termine pas par _test.`);
}

const urlSource = process.env.DATABASE_URL;
if (!urlSource) throw new Error('DATABASE_URL est requis (connexion au serveur PostgreSQL).');

const urlCible = new URL(urlSource);
urlCible.pathname = `/${NOM_BASE}`;

const urlAdmin = new URL(urlSource);
urlAdmin.pathname = `/${DB_ADMIN}`;

const BIN_PRISMA = path.join(RACINE, 'node_modules', 'prisma', 'build', 'index.js');
const BIN_TS_NODE = path.join(RACINE, 'node_modules', 'ts-node', 'dist', 'bin.js');
const BIN_NEST = path.join(RACINE, 'node_modules', '@nestjs', 'cli', 'bin', 'nest.js');

async function recreerBase() {
  const admin = new PrismaClient({ datasources: { db: { url: urlAdmin.toString() } } });
  try {
    await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${NOM_BASE}" WITH (FORCE)`);
    await admin.$executeRawUnsafe(`CREATE DATABASE "${NOM_BASE}"`);
  } finally {
    await admin.$disconnect();
  }
}

async function compter() {
  const prisma = new PrismaClient({ datasources: { db: { url: urlCible.toString() } } });
  try {
    const [tenants, users, migrations] = await Promise.all([
      prisma.tenant.count(),
      prisma.user.count(),
      prisma.$queryRawUnsafe<Array<{ count: bigint }>>(
        'SELECT COUNT(*)::bigint AS count FROM "_prisma_migrations" WHERE finished_at IS NOT NULL',
      ),
    ]);
    return { tenants, users, migrations: Number(migrations[0].count) };
  } finally {
    await prisma.$disconnect();
  }
}

function demarrerApi() {
  const env = {
    ...process.env,
    DATABASE_URL: urlCible.toString(),
    DEFAULT_TENANT_SLUG: SLUG,
    JWT_SECRET: 'migration-jwt-secret',
    JWT_REFRESH_SECRET: 'migration-refresh-secret',
    PORT: String(PORT),
    NODE_ENV: 'production',
  };

  const child = spawn(process.execPath, ['dist/src/main.js'], {
    cwd: RACINE,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let sortie = '';
  child.stdout?.on('data', (d) => (sortie += d.toString()));
  child.stderr?.on('data', (d) => (sortie += d.toString()));
  return { child, sortie: () => sortie };
}

async function attendreLogin() {
  const { child, sortie } = demarrerApi();
  const limite = Date.now() + 45_000;
  try {
    while (Date.now() < limite) {
      if (child.exitCode !== null) {
        throw new Error(`L'API s'est arrêtée (code ${child.exitCode}).\n${sortie()}`);
      }
      try {
        const res = await fetch(`http://127.0.0.1:${PORT}/api/v1/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: EMAIL, password: MOT_DE_PASSE }),
        });
        if (res.ok) {
          const corps = (await res.json()) as { accessToken?: string; user?: { role?: string } };
          if (corps.accessToken) return corps.user?.role || 'inconnu';
        }
      } catch {
        /* API pas encore prête */
      }
      await new Promise((r) => setTimeout(r, 500));
    }
    throw new Error(`L'API n'a pas répondu dans les 45 s.\n${sortie()}`);
  } finally {
    child.kill();
  }
}

async function main() {
  console.log(`S0.11 — base vide « ${NOM_BASE} »`);
  await recreerBase();
  console.log('1/4 base vide créée');

  const env = { ...process.env, DATABASE_URL: urlCible.toString() };
  execFileSync(process.execPath, [BIN_PRISMA, 'migrate', 'deploy'], {
    cwd: RACINE,
    env,
    stdio: 'inherit',
  });
  console.log('2/4 migrations appliquées (prisma migrate deploy)');

  execFileSync(process.execPath, [BIN_TS_NODE, 'prisma/seed.prod.ts'], {
    cwd: RACINE,
    env: {
      ...env,
      ADMIN_EMAIL: EMAIL,
      ADMIN_PASSWORD: MOT_DE_PASSE,
      TENANT_SLUG: SLUG,
      TENANT_NOM: 'Migration Demo',
    },
    stdio: 'inherit',
  });
  console.log('3/4 seed de production minimal exécuté');

  execFileSync(process.execPath, [BIN_NEST, 'build'], { cwd: RACINE, env, stdio: 'inherit' });
  const role = await attendreLogin();
  console.log(`4/4 API démarrée et login admin OK (rôle ${role})`);

  const compteurs = await compter();
  console.log(
    `Preuves : ${compteurs.migrations} migration(s) appliquée(s), ` +
      `${compteurs.tenants} tenant(s), ${compteurs.users} utilisateur(s)`,
  );
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
