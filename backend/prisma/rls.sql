-- Row-Level Security (RLS) pour CHAMS ENTREPRISE GROUPS
-- Isolation multi-tenant au niveau PostgreSQL
-- Note: Prisma utilise camelCase pour les colonnes, d'où les guillemets

-- Activer RLS sur toutes les tables métier
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE produits ENABLE ROW LEVEL SECURITY;
ALTER TABLE commandes ENABLE ROW LEVEL SECURITY;
ALTER TABLE achats ENABLE ROW LEVEL SECURITY;
ALTER TABLE livraisons ENABLE ROW LEVEL SECURITY;
ALTER TABLE proformas ENABLE ROW LEVEL SECURITY;
ALTER TABLE fournisseurs ENABLE ROW LEVEL SECURITY;
ALTER TABLE comptes_bancaires ENABLE ROW LEVEL SECURITY;
ALTER TABLE mouvements_tresorerie ENABLE ROW LEVEL SECURITY;
ALTER TABLE ecritures_comptables ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE sync_operations ENABLE ROW LEVEL SECURITY;
ALTER TABLE objectifs ENABLE ROW LEVEL SECURITY;
ALTER TABLE mouvements_stock ENABLE ROW LEVEL SECURITY;

-- Créer les politiques d'isolation par tenant
-- Utilisation de current_setting avec cast en text (les colonnes sont text, pas uuid)
CREATE POLICY tenant_isolation_clients ON clients
  USING ("tenantId" = current_setting('app.tenant_id', true)::text);

CREATE POLICY tenant_isolation_produits ON produits
  USING ("tenantId" = current_setting('app.tenant_id', true)::text);

CREATE POLICY tenant_isolation_commandes ON commandes
  USING ("tenantId" = current_setting('app.tenant_id', true)::text);

CREATE POLICY tenant_isolation_achats ON achats
  USING ("tenantId" = current_setting('app.tenant_id', true)::text);

CREATE POLICY tenant_isolation_livraisons ON livraisons
  USING ("tenantId" = current_setting('app.tenant_id', true)::text);

CREATE POLICY tenant_isolation_proformas ON proformas
  USING ("tenantId" = current_setting('app.tenant_id', true)::text);

CREATE POLICY tenant_isolation_fournisseurs ON fournisseurs
  USING ("tenantId" = current_setting('app.tenant_id', true)::text);

CREATE POLICY tenant_isolation_comptes ON comptes_bancaires
  USING ("tenantId" = current_setting('app.tenant_id', true)::text);

CREATE POLICY tenant_isolation_mouvements_treso ON mouvements_tresorerie
  USING ("tenantId" = current_setting('app.tenant_id', true)::text);

CREATE POLICY tenant_isolation_ecritures ON ecritures_comptables
  USING ("tenantId" = current_setting('app.tenant_id', true)::text);

CREATE POLICY tenant_isolation_notifications ON notifications
  USING ("tenantId" = current_setting('app.tenant_id', true)::text);

CREATE POLICY tenant_isolation_audit ON audit_logs
  USING ("tenantId" = current_setting('app.tenant_id', true)::text);

CREATE POLICY tenant_isolation_sync ON sync_operations
  USING ("tenantId" = current_setting('app.tenant_id', true)::text);

CREATE POLICY tenant_isolation_objectifs ON objectifs
  USING ("tenantId" = current_setting('app.tenant_id', true)::text);

CREATE POLICY tenant_isolation_mouvements_stock ON mouvements_stock
  USING ("tenantId" = current_setting('app.tenant_id', true)::text);

-- NOTE: FORCE RLS désactivé pour permettre le fonctionnement de l'application.
-- RLS est activé (ENABLE) mais pas forcé (NO FORCE) pour le propriétaire de la table.
-- Cela permet à l'application (qui se connecte en tant que propriétaire) de fonctionner
-- tout en gardant les politiques RLS comme couche de défense supplémentaire.
-- En production, implémenter un middleware qui définit le contexte tenant par requête
-- pour activer FORCE RLS de manière sécurisée.
--
-- Pour activer FORCE RLS en production (après implémentation du middleware) :
-- ALTER TABLE clients FORCE ROW LEVEL SECURITY;
-- (répéter pour toutes les tables)

-- Vérification
SELECT tablename, policyname FROM pg_policies WHERE schemaname = 'public';