-- Chantier 5 : inventaire physique (campagnes de comptage, écarts et ajustements).
-- CreateEnum
CREATE TYPE "StatutInventaire" AS ENUM ('EN_COURS', 'VALIDE', 'ANNULE');

-- CreateTable
CREATE TABLE "inventaires" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "num" TEXT NOT NULL,
    "libelle" TEXT,
    "categorie" TEXT,
    "statut" "StatutInventaire" NOT NULL DEFAULT 'EN_COURS',
    "notes" TEXT,
    "utilisateurId" TEXT,
    "valideParId" TEXT,
    "valideAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inventaires_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lignes_inventaire" (
    "id" TEXT NOT NULL,
    "inventaireId" TEXT NOT NULL,
    "produitId" TEXT NOT NULL,
    "produitNom" TEXT NOT NULL,
    "produitRef" TEXT,
    "codeBarres" TEXT,
    "categorie" TEXT,
    "unite" TEXT,
    "prixAchat" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "stockTheorique" INTEGER NOT NULL,
    "stockCompte" INTEGER,
    "ecart" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lignes_inventaire_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "inventaires_tenantId_statut_idx" ON "inventaires"("tenantId", "statut");

-- CreateIndex
CREATE INDEX "inventaires_tenantId_createdAt_idx" ON "inventaires"("tenantId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "inventaires_tenantId_num_key" ON "inventaires"("tenantId", "num");

-- CreateIndex
CREATE INDEX "lignes_inventaire_inventaireId_idx" ON "lignes_inventaire"("inventaireId");

-- CreateIndex
CREATE UNIQUE INDEX "lignes_inventaire_inventaireId_produitId_key" ON "lignes_inventaire"("inventaireId", "produitId");

-- AddForeignKey
ALTER TABLE "inventaires" ADD CONSTRAINT "inventaires_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lignes_inventaire" ADD CONSTRAINT "lignes_inventaire_inventaireId_fkey" FOREIGN KEY ("inventaireId") REFERENCES "inventaires"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lignes_inventaire" ADD CONSTRAINT "lignes_inventaire_produitId_fkey" FOREIGN KEY ("produitId") REFERENCES "produits"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Isolation multi-tenant (RLS forcée) sur la nouvelle table à tenantId,
-- comme les autres tables protégées par scripts/setup-rls.ts.
ALTER TABLE "inventaires" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "inventaires" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "inventaires";
CREATE POLICY tenant_isolation ON "inventaires"
  USING ("tenantId" = current_setting('app.tenant_id', true)::text)
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true)::text);

-- Privilèges du rôle applicatif sur les nouvelles tables, s'il existe déjà
-- (sinon scripts/setup-rls.ts s'en charge).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'chams_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "inventaires", "lignes_inventaire" TO "chams_app";
  END IF;
END
$$;
