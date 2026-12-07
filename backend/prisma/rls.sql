-- Row-Level Security (RLS) — CHAMS ENTREPRISE GROUPS
-- Isolation multi-tenant au niveau PostgreSQL (S0.6)
--
-- Ce fichier est la référence DBA. L'application automatise exactement les
-- mêmes opérations via `npm run db:rls` (scripts/setup-rls.ts), qui crée aussi
-- le rôle applicatif et accorde les privilèges.
--
-- Prérequis :
--   * exécuter avec un rôle propriétaire des tables ou superuser ;
--   * l'application se connecte avec un rôle DISTINCT, non superuser,
--     non BYPASSRLS et non propriétaire (ex. chams_app) ;
--   * chaque transaction applicative exécute :
--       SELECT set_config('app.tenant_id', $tenantId, true);
--     (`SET LOCAL`, porté par la transaction de la requête).
--
-- Tables possédant une colonne "tenantId" (18) :
--   parametres_entreprise, users, clients, produits, mouvements_stock,
--   commandes, paiements, fournisseurs, achats, livraisons, proformas,
--   ecritures_comptables, comptes_bancaires, mouvements_tresorerie,
--   notifications, audit_logs, sync_operations, objectifs.

-- 1. Rôle applicatif (adapter le mot de passe via une variable d'environnement)
-- CREATE ROLE chams_app LOGIN PASSWORD '***'
--   NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS NOINHERIT;
-- GRANT CONNECT ON DATABASE chams TO chams_app;
-- GRANT USAGE ON SCHEMA public TO chams_app;
-- GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO chams_app;
-- GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO chams_app;
-- ALTER DEFAULT PRIVILEGES IN SCHEMA public
--   GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO chams_app;
-- ALTER DEFAULT PRIVILEGES IN SCHEMA public
--   GRANT USAGE, SELECT ON SEQUENCES TO chams_app;

-- 2. Activation + FORCE + politiques (USING et WITH CHECK)
ALTER TABLE parametres_entreprise ENABLE ROW LEVEL SECURITY;
ALTER TABLE parametres_entreprise FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON parametres_entreprise;
CREATE POLICY tenant_isolation ON parametres_entreprise
  USING ("tenantId" = current_setting('app.tenant_id', true)::text)
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true)::text);

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE users FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON users;
CREATE POLICY tenant_isolation ON users
  USING ("tenantId" = current_setting('app.tenant_id', true)::text)
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true)::text);

ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON clients;
CREATE POLICY tenant_isolation ON clients
  USING ("tenantId" = current_setting('app.tenant_id', true)::text)
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true)::text);

ALTER TABLE produits ENABLE ROW LEVEL SECURITY;
ALTER TABLE produits FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON produits;
CREATE POLICY tenant_isolation ON produits
  USING ("tenantId" = current_setting('app.tenant_id', true)::text)
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true)::text);

ALTER TABLE mouvements_stock ENABLE ROW LEVEL SECURITY;
ALTER TABLE mouvements_stock FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON mouvements_stock;
CREATE POLICY tenant_isolation ON mouvements_stock
  USING ("tenantId" = current_setting('app.tenant_id', true)::text)
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true)::text);

ALTER TABLE commandes ENABLE ROW LEVEL SECURITY;
ALTER TABLE commandes FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON commandes;
CREATE POLICY tenant_isolation ON commandes
  USING ("tenantId" = current_setting('app.tenant_id', true)::text)
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true)::text);

ALTER TABLE paiements ENABLE ROW LEVEL SECURITY;
ALTER TABLE paiements FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON paiements;
CREATE POLICY tenant_isolation ON paiements
  USING ("tenantId" = current_setting('app.tenant_id', true)::text)
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true)::text);

ALTER TABLE fournisseurs ENABLE ROW LEVEL SECURITY;
ALTER TABLE fournisseurs FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON fournisseurs;
CREATE POLICY tenant_isolation ON fournisseurs
  USING ("tenantId" = current_setting('app.tenant_id', true)::text)
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true)::text);

ALTER TABLE achats ENABLE ROW LEVEL SECURITY;
ALTER TABLE achats FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON achats;
CREATE POLICY tenant_isolation ON achats
  USING ("tenantId" = current_setting('app.tenant_id', true)::text)
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true)::text);

ALTER TABLE livraisons ENABLE ROW LEVEL SECURITY;
ALTER TABLE livraisons FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON livraisons;
CREATE POLICY tenant_isolation ON livraisons
  USING ("tenantId" = current_setting('app.tenant_id', true)::text)
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true)::text);

ALTER TABLE proformas ENABLE ROW LEVEL SECURITY;
ALTER TABLE proformas FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON proformas;
CREATE POLICY tenant_isolation ON proformas
  USING ("tenantId" = current_setting('app.tenant_id', true)::text)
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true)::text);

ALTER TABLE ecritures_comptables ENABLE ROW LEVEL SECURITY;
ALTER TABLE ecritures_comptables FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON ecritures_comptables;
CREATE POLICY tenant_isolation ON ecritures_comptables
  USING ("tenantId" = current_setting('app.tenant_id', true)::text)
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true)::text);

ALTER TABLE comptes_bancaires ENABLE ROW LEVEL SECURITY;
ALTER TABLE comptes_bancaires FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON comptes_bancaires;
CREATE POLICY tenant_isolation ON comptes_bancaires
  USING ("tenantId" = current_setting('app.tenant_id', true)::text)
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true)::text);

ALTER TABLE mouvements_tresorerie ENABLE ROW LEVEL SECURITY;
ALTER TABLE mouvements_tresorerie FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON mouvements_tresorerie;
CREATE POLICY tenant_isolation ON mouvements_tresorerie
  USING ("tenantId" = current_setting('app.tenant_id', true)::text)
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true)::text);

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON notifications;
CREATE POLICY tenant_isolation ON notifications
  USING ("tenantId" = current_setting('app.tenant_id', true)::text)
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true)::text);

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON audit_logs;
CREATE POLICY tenant_isolation ON audit_logs
  USING ("tenantId" = current_setting('app.tenant_id', true)::text)
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true)::text);

ALTER TABLE sync_operations ENABLE ROW LEVEL SECURITY;
ALTER TABLE sync_operations FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON sync_operations;
CREATE POLICY tenant_isolation ON sync_operations
  USING ("tenantId" = current_setting('app.tenant_id', true)::text)
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true)::text);

ALTER TABLE objectifs ENABLE ROW LEVEL SECURITY;
ALTER TABLE objectifs FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON objectifs;
CREATE POLICY tenant_isolation ON objectifs
  USING ("tenantId" = current_setting('app.tenant_id', true)::text)
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true)::text);

-- 3. Contrôle
SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname = 'public'
   AND c.relname IN (
     'parametres_entreprise','users','clients','produits','mouvements_stock',
     'commandes','paiements','fournisseurs','achats','livraisons','proformas',
     'ecritures_comptables','comptes_bancaires','mouvements_tresorerie',
     'notifications','audit_logs','sync_operations','objectifs'
   )
 ORDER BY c.relname;
