/**
 * S0.6 — Applique l'isolation PostgreSQL :
 *   - rôle applicatif non superuser / non BYPASSRLS / non propriétaire,
 *   - ENABLE + FORCE ROW LEVEL SECURITY sur toutes les tables à tenantId,
 *   - politiques USING/WITH CHECK basées sur `app.tenant_id` (SET LOCAL).
 *
 * À exécuter avec une connexion propriétaire ou superuser :
 *   DATABASE_URL_ADMIN=postgresql://owner:...@host/db npm run db:rls
 *
 * Variables optionnelles :
 *   APP_DB_ROLE (défaut : chams_app)
 *   APP_DB_PASSWORD (défaut : chams_app)
 */
import { PrismaClient } from '@prisma/client';

const TABLES_TENANT = [
  'parametres_entreprise',
  'users',
  'clients',
  'produits',
  'mouvements_stock',
  'commandes',
  'paiements',
  'fournisseurs',
  'achats',
  'livraisons',
  'proformas',
  'ecritures_comptables',
  'comptes_bancaires',
  'mouvements_tresorerie',
  'notifications',
  'audit_logs',
  'sync_operations',
  'objectifs',
  'inventaires',
];

const urlAdmin = process.env.DATABASE_URL_ADMIN || process.env.DATABASE_URL;
if (!urlAdmin) throw new Error('DATABASE_URL_ADMIN (ou DATABASE_URL) est requis.');

const ROLE = process.env.APP_DB_ROLE || 'chams_app';
const MOT_DE_PASSE = process.env.APP_DB_PASSWORD || 'chams_app';

if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(ROLE)) {
  throw new Error(`APP_DB_ROLE invalide : ${ROLE}`);
}

const nomBase = decodeURIComponent(new URL(urlAdmin).pathname.replace(/^\//, ''));
if (!nomBase) throw new Error('Impossible de déterminer la base cible.');

const echapperLitteral = (valeur: string) => valeur.replace(/'/g, "''");

async function main() {
  const admin = new PrismaClient({ datasources: { db: { url: urlAdmin } } });
  try {
    console.log(`RLS sur « ${nomBase} » — rôle applicatif « ${ROLE} »`);

    const existant = await admin.$queryRawUnsafe<Array<{ exists: boolean }>>(
      `SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = $1) AS exists`,
      ROLE,
    );

    if (!existant[0].exists) {
      await admin.$executeRawUnsafe(
        `CREATE ROLE "${ROLE}" LOGIN PASSWORD '${echapperLitteral(MOT_DE_PASSE)}' ` +
          `NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS NOINHERIT`,
      );
      console.log('1/4 rôle applicatif créé');
    } else {
      await admin.$executeRawUnsafe(
        `ALTER ROLE "${ROLE}" WITH LOGIN PASSWORD '${echapperLitteral(MOT_DE_PASSE)}' ` +
          `NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS NOINHERIT`,
      );
      console.log('1/4 rôle applicatif mis à jour');
    }

    await admin.$executeRawUnsafe(`GRANT CONNECT ON DATABASE "${nomBase}" TO "${ROLE}"`);
    await admin.$executeRawUnsafe(`GRANT USAGE ON SCHEMA public TO "${ROLE}"`);
    await admin.$executeRawUnsafe(
      `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO "${ROLE}"`,
    );
    await admin.$executeRawUnsafe(
      `GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO "${ROLE}"`,
    );
    await admin.$executeRawUnsafe(
      `ALTER DEFAULT PRIVILEGES IN SCHEMA public ` +
        `GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO "${ROLE}"`,
    );
    await admin.$executeRawUnsafe(
      `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO "${ROLE}"`,
    );
    console.log('2/4 privilèges accordés');

    for (const table of TABLES_TENANT) {
      await admin.$executeRawUnsafe(`ALTER TABLE "${table}" ENABLE ROW LEVEL SECURITY`);
      await admin.$executeRawUnsafe(`ALTER TABLE "${table}" FORCE ROW LEVEL SECURITY`);
      await admin.$executeRawUnsafe(`DROP POLICY IF EXISTS tenant_isolation ON "${table}"`);
      await admin.$executeRawUnsafe(
        `CREATE POLICY tenant_isolation ON "${table}" ` +
          `USING ("tenantId" = current_setting('app.tenant_id', true)::text) ` +
          `WITH CHECK ("tenantId" = current_setting('app.tenant_id', true)::text)`,
      );
    }
    console.log(`3/4 FORCE RLS + politiques appliquées sur ${TABLES_TENANT.length} tables`);

    const forcées = await admin.$queryRawUnsafe<Array<{ relname: string }>>(
      `SELECT c.relname
         FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relname = ANY($1::text[])
          AND c.relrowsecurity AND c.relforcerowsecurity`,
      TABLES_TENANT,
    );
    if (forcées.length !== TABLES_TENANT.length) {
      throw new Error(
        `RLS forcée sur ${forcées.length}/${TABLES_TENANT.length} tables seulement`,
      );
    }
    console.log('4/4 vérification FORCE RLS OK');
  } finally {
    await admin.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
