-- CreateEnum
CREATE TYPE "Role" AS ENUM ('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL', 'COMPTABLE', 'GESTIONNAIRE_STOCK', 'CAISSIER', 'PREPARATEUR', 'LIVREUR', 'CLIENT');

-- CreateEnum
CREATE TYPE "MouvementType" AS ENUM ('ENTREE', 'SORTIE', 'AJUSTEMENT', 'RESERVATION', 'LIBERATION', 'PERTE', 'TRANSFERT');

-- CreateEnum
CREATE TYPE "StatutCommande" AS ENUM ('BROUILLON', 'EN_ATTENTE_VALIDATION', 'VALIDEE', 'EN_PREPARATION', 'PARTIELLEMENT_DISPONIBLE', 'PRETE', 'EXPEDIEE', 'LIVREE', 'ANNULEE');

-- CreateEnum
CREATE TYPE "StatutPaiement" AS ENUM ('PAYE_COMPTANT', 'NON_PAYE', 'PARTIELLEMENT_PAYE');

-- CreateEnum
CREATE TYPE "ModePaiement" AS ENUM ('ESPECES', 'ORANGE_MONEY', 'WAVE', 'MTN_MONEY', 'VIREMENT', 'CREDIT', 'CHEQUE');

-- CreateEnum
CREATE TYPE "StatutLivraison" AS ENUM ('PLANIFIEE', 'EN_COURS', 'TERMINEE', 'ANNULEE');

-- CreateEnum
CREATE TYPE "StatutProforma" AS ENUM ('EN_ATTENTE', 'ACCEPTEE', 'REFUSEE', 'EXPIREE');

-- CreateTable
CREATE TABLE "tenants" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parametres_entreprise" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "nomEntreprise" TEXT NOT NULL DEFAULT 'CHAMS ENTREPRISE GROUPS',
    "slogan" TEXT NOT NULL DEFAULT 'Soci├®t├® de distribution',
    "adresse" TEXT NOT NULL DEFAULT 'Abidjan, C├┤te d''Ivoire',
    "telephone" TEXT,
    "email" TEXT,
    "siteWeb" TEXT,
    "rccm" TEXT,
    "compteContribuable" TEXT,
    "devise" TEXT NOT NULL DEFAULT 'XOF',
    "tvaTaux" DECIMAL(65,30) NOT NULL DEFAULT 18,
    "logoUrl" TEXT,
    "conditionsPaiement" TEXT,
    "mentionsLegales" TEXT,
    "delaiPaiementDefaut" INTEGER NOT NULL DEFAULT 0,
    "plafondCreditDefaut" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "prefixeCommande" TEXT NOT NULL DEFAULT 'CMD',
    "prefixeProforma" TEXT NOT NULL DEFAULT 'PRO',
    "prefixeLivraison" TEXT NOT NULL DEFAULT 'LIV',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "parametres_entreprise_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "prenom" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'CLIENT',
    "clientId" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "lastLogin" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clients" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "quartier" TEXT,
    "commune" TEXT,
    "tel" TEXT,
    "responsable" TEXT,
    "adresse" TEXT,
    "notes" TEXT,
    "remise" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "delaiPaiement" INTEGER NOT NULL DEFAULT 0,
    "plafondCredit" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "caTotal" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "lastPurchase" TIMESTAMP(3),
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "clients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "produits" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "categorie" TEXT NOT NULL,
    "ref" TEXT,
    "codeBarres" TEXT,
    "prixAchatHT" DECIMAL(65,30) NOT NULL,
    "tvaAchat" BOOLEAN NOT NULL DEFAULT false,
    "airsi" BOOLEAN NOT NULL DEFAULT false,
    "prixAchat" DECIMAL(65,30) NOT NULL,
    "prixAchatFacture" DECIMAL(65,30) NOT NULL,
    "prixVenteHT" DECIMAL(65,30) NOT NULL,
    "tvaVente" BOOLEAN NOT NULL DEFAULT false,
    "prixVente" DECIMAL(65,30) NOT NULL,
    "prixGros" DECIMAL(65,30),
    "marge" DECIMAL(65,30) NOT NULL,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "stockReserve" INTEGER NOT NULL DEFAULT 0,
    "seuilAlerte" INTEGER NOT NULL DEFAULT 5,
    "stockMin" INTEGER NOT NULL DEFAULT 0,
    "stockMax" INTEGER NOT NULL DEFAULT 0,
    "fournisseur" TEXT,
    "unite" TEXT,
    "datePeremption" TIMESTAMP(3),
    "numeroLot" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "produits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mouvements_stock" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "produitId" TEXT NOT NULL,
    "type" "MouvementType" NOT NULL,
    "quantite" INTEGER NOT NULL,
    "motif" TEXT,
    "reference" TEXT,
    "utilisateurId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mouvements_stock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "commandes" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "num" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "clientNom" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "subtotal" DECIMAL(65,30) NOT NULL,
    "remise" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "total" DECIMAL(65,30) NOT NULL,
    "statut" "StatutCommande" NOT NULL DEFAULT 'EN_ATTENTE_VALIDATION',
    "paiementStatut" "StatutPaiement" NOT NULL DEFAULT 'NON_PAYE',
    "montantPaye" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "echeance" TIMESTAMP(3),
    "notes" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "commandes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lignes_commande" (
    "id" TEXT NOT NULL,
    "commandeId" TEXT NOT NULL,
    "produitId" TEXT NOT NULL,
    "produitNom" TEXT NOT NULL,
    "qte" INTEGER NOT NULL,
    "prixUnit" DECIMAL(65,30) NOT NULL,
    "prixAchat" DECIMAL(65,30) NOT NULL,
    "typePrix" TEXT,

    CONSTRAINT "lignes_commande_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "historique_commande" (
    "id" TEXT NOT NULL,
    "commandeId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "details" TEXT,
    "utilisateurId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "historique_commande_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "paiements" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "commandeId" TEXT,
    "clientId" TEXT,
    "montant" DECIMAL(65,30) NOT NULL,
    "mode" "ModePaiement" NOT NULL,
    "reference" TEXT,
    "date" TIMESTAMP(3) NOT NULL,
    "utilisateurId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "paiements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fournisseurs" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "contact" TEXT,
    "tel" TEXT,
    "email" TEXT,
    "adresse" TEXT,
    "conditionsPaiement" TEXT,
    "delaiLivraison" INTEGER,
    "evaluation" DECIMAL(65,30),
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fournisseurs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "achats" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "fournisseurId" TEXT,
    "total" DECIMAL(65,30) NOT NULL,
    "modePaiement" "ModePaiement" NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "achats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lignes_achat" (
    "id" TEXT NOT NULL,
    "achatId" TEXT NOT NULL,
    "produitId" TEXT NOT NULL,
    "produitNom" TEXT NOT NULL,
    "qte" INTEGER NOT NULL,
    "prixUnit" DECIMAL(65,30) NOT NULL,

    CONSTRAINT "lignes_achat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "livraisons" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "num" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "livreurId" TEXT,
    "cmdIds" TEXT[],
    "total" DECIMAL(65,30) NOT NULL,
    "commission" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "carburant" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "statut" "StatutLivraison" NOT NULL DEFAULT 'PLANIFIEE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "livraisons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "proformas" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "ref" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "validite" INTEGER NOT NULL DEFAULT 15,
    "subtotal" DECIMAL(65,30) NOT NULL,
    "remise" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "total" DECIMAL(65,30) NOT NULL,
    "notes" TEXT,
    "statut" "StatutProforma" NOT NULL DEFAULT 'EN_ATTENTE',
    "commandeGenereeId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "proformas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lignes_proforma" (
    "id" TEXT NOT NULL,
    "proformaId" TEXT NOT NULL,
    "produitId" TEXT NOT NULL,
    "produitNom" TEXT NOT NULL,
    "qte" INTEGER NOT NULL,
    "prixUnit" DECIMAL(65,30) NOT NULL,
    "typePrix" TEXT,

    CONSTRAINT "lignes_proforma_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ecritures_comptables" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "journal" TEXT NOT NULL,
    "compte" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "debit" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "credit" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "reference" TEXT,
    "validee" BOOLEAN NOT NULL DEFAULT false,
    "valideePar" TEXT,
    "valideeAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ecritures_comptables_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comptes_bancaires" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "solde" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "devise" TEXT NOT NULL DEFAULT 'XOF',
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "comptes_bancaires_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mouvements_tresorerie" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "compteId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "montant" DECIMAL(65,30) NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "libelle" TEXT NOT NULL,
    "reference" TEXT,
    "utilisateurId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mouvements_tresorerie_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "userId" TEXT,
    "type" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "lue" BOOLEAN NOT NULL DEFAULT false,
    "canal" TEXT NOT NULL,
    "statut" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "userId" TEXT,
    "action" TEXT NOT NULL,
    "entite" TEXT NOT NULL,
    "entiteId" TEXT,
    "details" JSONB,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sync_operations" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "operationId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "entite" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "statut" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "appliedAt" TIMESTAMP(3),

    CONSTRAINT "sync_operations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "objectifs" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "mois" TEXT NOT NULL,
    "ca" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "cmds" INTEGER NOT NULL DEFAULT 0,
    "clients" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "objectifs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tenants_slug_key" ON "tenants"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "parametres_entreprise_tenantId_key" ON "parametres_entreprise"("tenantId");

-- CreateIndex
CREATE INDEX "users_tenantId_idx" ON "users"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "users_tenantId_email_key" ON "users"("tenantId", "email");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_tokenHash_key" ON "refresh_tokens"("tokenHash");

-- CreateIndex
CREATE INDEX "refresh_tokens_userId_idx" ON "refresh_tokens"("userId");

-- CreateIndex
CREATE INDEX "clients_tenantId_idx" ON "clients"("tenantId");

-- CreateIndex
CREATE INDEX "clients_tenantId_nom_idx" ON "clients"("tenantId", "nom");

-- CreateIndex
CREATE INDEX "produits_tenantId_idx" ON "produits"("tenantId");

-- CreateIndex
CREATE INDEX "produits_tenantId_categorie_idx" ON "produits"("tenantId", "categorie");

-- CreateIndex
CREATE INDEX "produits_tenantId_nom_idx" ON "produits"("tenantId", "nom");

-- CreateIndex
CREATE INDEX "mouvements_stock_tenantId_produitId_idx" ON "mouvements_stock"("tenantId", "produitId");

-- CreateIndex
CREATE INDEX "mouvements_stock_tenantId_createdAt_idx" ON "mouvements_stock"("tenantId", "createdAt");

-- CreateIndex
CREATE INDEX "commandes_tenantId_idx" ON "commandes"("tenantId");

-- CreateIndex
CREATE INDEX "commandes_tenantId_clientId_idx" ON "commandes"("tenantId", "clientId");

-- CreateIndex
CREATE INDEX "commandes_tenantId_statut_idx" ON "commandes"("tenantId", "statut");

-- CreateIndex
CREATE INDEX "commandes_tenantId_date_idx" ON "commandes"("tenantId", "date");

-- CreateIndex
CREATE INDEX "lignes_commande_commandeId_idx" ON "lignes_commande"("commandeId");

-- CreateIndex
CREATE INDEX "historique_commande_commandeId_idx" ON "historique_commande"("commandeId");

-- CreateIndex
CREATE INDEX "paiements_tenantId_idx" ON "paiements"("tenantId");

-- CreateIndex
CREATE INDEX "paiements_tenantId_clientId_idx" ON "paiements"("tenantId", "clientId");

-- CreateIndex
CREATE INDEX "fournisseurs_tenantId_idx" ON "fournisseurs"("tenantId");

-- CreateIndex
CREATE INDEX "achats_tenantId_idx" ON "achats"("tenantId");

-- CreateIndex
CREATE INDEX "achats_tenantId_date_idx" ON "achats"("tenantId", "date");

-- CreateIndex
CREATE INDEX "lignes_achat_achatId_idx" ON "lignes_achat"("achatId");

-- CreateIndex
CREATE INDEX "livraisons_tenantId_idx" ON "livraisons"("tenantId");

-- CreateIndex
CREATE INDEX "livraisons_tenantId_date_idx" ON "livraisons"("tenantId", "date");

-- CreateIndex
CREATE INDEX "proformas_tenantId_idx" ON "proformas"("tenantId");

-- CreateIndex
CREATE INDEX "lignes_proforma_proformaId_idx" ON "lignes_proforma"("proformaId");

-- CreateIndex
CREATE INDEX "ecritures_comptables_tenantId_compte_idx" ON "ecritures_comptables"("tenantId", "compte");

-- CreateIndex
CREATE INDEX "ecritures_comptables_tenantId_date_idx" ON "ecritures_comptables"("tenantId", "date");

-- CreateIndex
CREATE INDEX "comptes_bancaires_tenantId_idx" ON "comptes_bancaires"("tenantId");

-- CreateIndex
CREATE INDEX "mouvements_tresorerie_tenantId_compteId_idx" ON "mouvements_tresorerie"("tenantId", "compteId");

-- CreateIndex
CREATE INDEX "notifications_tenantId_userId_idx" ON "notifications"("tenantId", "userId");

-- CreateIndex
CREATE INDEX "audit_logs_tenantId_createdAt_idx" ON "audit_logs"("tenantId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "sync_operations_operationId_key" ON "sync_operations"("operationId");

-- CreateIndex
CREATE INDEX "sync_operations_tenantId_deviceId_idx" ON "sync_operations"("tenantId", "deviceId");

-- CreateIndex
CREATE INDEX "objectifs_tenantId_idx" ON "objectifs"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "objectifs_tenantId_mois_key" ON "objectifs"("tenantId", "mois");

-- AddForeignKey
ALTER TABLE "parametres_entreprise" ADD CONSTRAINT "parametres_entreprise_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clients" ADD CONSTRAINT "clients_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "produits" ADD CONSTRAINT "produits_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mouvements_stock" ADD CONSTRAINT "mouvements_stock_produitId_fkey" FOREIGN KEY ("produitId") REFERENCES "produits"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commandes" ADD CONSTRAINT "commandes_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commandes" ADD CONSTRAINT "commandes_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lignes_commande" ADD CONSTRAINT "lignes_commande_commandeId_fkey" FOREIGN KEY ("commandeId") REFERENCES "commandes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lignes_commande" ADD CONSTRAINT "lignes_commande_produitId_fkey" FOREIGN KEY ("produitId") REFERENCES "produits"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historique_commande" ADD CONSTRAINT "historique_commande_commandeId_fkey" FOREIGN KEY ("commandeId") REFERENCES "commandes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "paiements" ADD CONSTRAINT "paiements_commandeId_fkey" FOREIGN KEY ("commandeId") REFERENCES "commandes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "paiements" ADD CONSTRAINT "paiements_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fournisseurs" ADD CONSTRAINT "fournisseurs_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "achats" ADD CONSTRAINT "achats_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "achats" ADD CONSTRAINT "achats_fournisseurId_fkey" FOREIGN KEY ("fournisseurId") REFERENCES "fournisseurs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lignes_achat" ADD CONSTRAINT "lignes_achat_achatId_fkey" FOREIGN KEY ("achatId") REFERENCES "achats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lignes_achat" ADD CONSTRAINT "lignes_achat_produitId_fkey" FOREIGN KEY ("produitId") REFERENCES "produits"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "livraisons" ADD CONSTRAINT "livraisons_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "livraisons" ADD CONSTRAINT "livraisons_livreurId_fkey" FOREIGN KEY ("livreurId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proformas" ADD CONSTRAINT "proformas_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proformas" ADD CONSTRAINT "proformas_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lignes_proforma" ADD CONSTRAINT "lignes_proforma_proformaId_fkey" FOREIGN KEY ("proformaId") REFERENCES "proformas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lignes_proforma" ADD CONSTRAINT "lignes_proforma_produitId_fkey" FOREIGN KEY ("produitId") REFERENCES "produits"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ecritures_comptables" ADD CONSTRAINT "ecritures_comptables_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comptes_bancaires" ADD CONSTRAINT "comptes_bancaires_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mouvements_tresorerie" ADD CONSTRAINT "mouvements_tresorerie_compteId_fkey" FOREIGN KEY ("compteId") REFERENCES "comptes_bancaires"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mouvements_tresorerie" ADD CONSTRAINT "mouvements_tresorerie_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

