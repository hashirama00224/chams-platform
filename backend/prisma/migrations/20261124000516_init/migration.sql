-- CreateTable
CREATE TABLE `tenants` (
    `id` VARCHAR(191) NOT NULL,
    `nom` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `actif` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `tenants_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `users` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `passwordHash` VARCHAR(191) NOT NULL,
    `nom` VARCHAR(191) NOT NULL,
    `prenom` VARCHAR(191) NOT NULL,
    `role` ENUM('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL', 'COMPTABLE', 'GESTIONNAIRE_STOCK', 'CAISSIER', 'PREPARATEUR', 'LIVREUR', 'CLIENT') NOT NULL DEFAULT 'CLIENT',
    `clientId` VARCHAR(191) NULL,
    `actif` BOOLEAN NOT NULL DEFAULT true,
    `lastLogin` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `users_tenantId_idx`(`tenantId`),
    UNIQUE INDEX `users_tenantId_email_key`(`tenantId`, `email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `refresh_tokens` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `token` VARCHAR(191) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `refresh_tokens_token_key`(`token`),
    INDEX `refresh_tokens_userId_idx`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `clients` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `nom` VARCHAR(191) NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `quartier` VARCHAR(191) NULL,
    `commune` VARCHAR(191) NULL,
    `tel` VARCHAR(191) NULL,
    `responsable` VARCHAR(191) NULL,
    `adresse` VARCHAR(191) NULL,
    `notes` VARCHAR(191) NULL,
    `remise` DOUBLE NOT NULL DEFAULT 0,
    `delaiPaiement` INTEGER NOT NULL DEFAULT 0,
    `plafondCredit` DOUBLE NOT NULL DEFAULT 0,
    `caTotal` DOUBLE NOT NULL DEFAULT 0,
    `lastPurchase` DATETIME(3) NULL,
    `actif` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `clients_tenantId_idx`(`tenantId`),
    INDEX `clients_tenantId_nom_idx`(`tenantId`, `nom`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `produits` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `nom` VARCHAR(191) NOT NULL,
    `categorie` VARCHAR(191) NOT NULL,
    `ref` VARCHAR(191) NULL,
    `codeBarres` VARCHAR(191) NULL,
    `prixAchatHT` DOUBLE NOT NULL,
    `tvaAchat` BOOLEAN NOT NULL DEFAULT false,
    `airsi` BOOLEAN NOT NULL DEFAULT false,
    `prixAchat` DOUBLE NOT NULL,
    `prixAchatFacture` DOUBLE NOT NULL,
    `prixVenteHT` DOUBLE NOT NULL,
    `tvaVente` BOOLEAN NOT NULL DEFAULT false,
    `prixVente` DOUBLE NOT NULL,
    `prixGros` DOUBLE NULL,
    `marge` DOUBLE NOT NULL,
    `stock` INTEGER NOT NULL DEFAULT 0,
    `stockReserve` INTEGER NOT NULL DEFAULT 0,
    `seuilAlerte` INTEGER NOT NULL DEFAULT 5,
    `stockMin` INTEGER NOT NULL DEFAULT 0,
    `stockMax` INTEGER NOT NULL DEFAULT 0,
    `fournisseur` VARCHAR(191) NULL,
    `unite` VARCHAR(191) NULL,
    `datePeremption` DATETIME(3) NULL,
    `numeroLot` VARCHAR(191) NULL,
    `actif` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `produits_tenantId_idx`(`tenantId`),
    INDEX `produits_tenantId_categorie_idx`(`tenantId`, `categorie`),
    INDEX `produits_tenantId_nom_idx`(`tenantId`, `nom`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `mouvements_stock` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `produitId` VARCHAR(191) NOT NULL,
    `type` ENUM('ENTREE', 'SORTIE', 'AJUSTEMENT', 'RESERVATION', 'LIBERATION', 'PERTE', 'TRANSFERT') NOT NULL,
    `quantite` INTEGER NOT NULL,
    `motif` VARCHAR(191) NULL,
    `reference` VARCHAR(191) NULL,
    `utilisateurId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `mouvements_stock_tenantId_produitId_idx`(`tenantId`, `produitId`),
    INDEX `mouvements_stock_tenantId_createdAt_idx`(`tenantId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `commandes` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `num` VARCHAR(191) NOT NULL,
    `clientId` VARCHAR(191) NOT NULL,
    `date` DATETIME(3) NOT NULL,
    `subtotal` DOUBLE NOT NULL,
    `remise` DOUBLE NOT NULL DEFAULT 0,
    `total` DOUBLE NOT NULL,
    `statut` ENUM('BROUILLON', 'EN_ATTENTE_VALIDATION', 'VALIDEE', 'EN_PREPARATION', 'PARTIELLEMENT_DISPONIBLE', 'PRETE', 'EXPEDIEE', 'LIVREE', 'ANNULEE') NOT NULL DEFAULT 'EN_ATTENTE_VALIDATION',
    `paiementStatut` ENUM('PAYE_COMPTANT', 'NON_PAYE', 'PARTIELLEMENT_PAYE') NOT NULL DEFAULT 'NON_PAYE',
    `montantPaye` DOUBLE NOT NULL DEFAULT 0,
    `echeance` DATETIME(3) NULL,
    `notes` VARCHAR(191) NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `commandes_tenantId_idx`(`tenantId`),
    INDEX `commandes_tenantId_clientId_idx`(`tenantId`, `clientId`),
    INDEX `commandes_tenantId_statut_idx`(`tenantId`, `statut`),
    INDEX `commandes_tenantId_date_idx`(`tenantId`, `date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `lignes_commande` (
    `id` VARCHAR(191) NOT NULL,
    `commandeId` VARCHAR(191) NOT NULL,
    `produitId` VARCHAR(191) NOT NULL,
    `produitNom` VARCHAR(191) NOT NULL,
    `qte` INTEGER NOT NULL,
    `prixUnit` DOUBLE NOT NULL,
    `prixAchat` DOUBLE NOT NULL,
    `typePrix` VARCHAR(191) NULL,

    INDEX `lignes_commande_commandeId_idx`(`commandeId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `historique_commande` (
    `id` VARCHAR(191) NOT NULL,
    `commandeId` VARCHAR(191) NOT NULL,
    `action` VARCHAR(191) NOT NULL,
    `details` VARCHAR(191) NULL,
    `utilisateurId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `historique_commande_commandeId_idx`(`commandeId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `paiements` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `commandeId` VARCHAR(191) NULL,
    `clientId` VARCHAR(191) NULL,
    `montant` DOUBLE NOT NULL,
    `mode` ENUM('ESPECES', 'ORANGE_MONEY', 'WAVE', 'MTN_MONEY', 'VIREMENT', 'CREDIT', 'CHEQUE') NOT NULL,
    `reference` VARCHAR(191) NULL,
    `date` DATETIME(3) NOT NULL,
    `utilisateurId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `paiements_tenantId_idx`(`tenantId`),
    INDEX `paiements_tenantId_clientId_idx`(`tenantId`, `clientId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fournisseurs` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `nom` VARCHAR(191) NOT NULL,
    `contact` VARCHAR(191) NULL,
    `tel` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `adresse` VARCHAR(191) NULL,
    `conditionsPaiement` VARCHAR(191) NULL,
    `delaiLivraison` INTEGER NULL,
    `evaluation` DOUBLE NULL,
    `actif` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `fournisseurs_tenantId_idx`(`tenantId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `achats` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `date` DATETIME(3) NOT NULL,
    `fournisseurId` VARCHAR(191) NULL,
    `total` DOUBLE NOT NULL,
    `modePaiement` ENUM('ESPECES', 'ORANGE_MONEY', 'WAVE', 'MTN_MONEY', 'VIREMENT', 'CREDIT', 'CHEQUE') NOT NULL,
    `notes` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `achats_tenantId_idx`(`tenantId`),
    INDEX `achats_tenantId_date_idx`(`tenantId`, `date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `lignes_achat` (
    `id` VARCHAR(191) NOT NULL,
    `achatId` VARCHAR(191) NOT NULL,
    `produitId` VARCHAR(191) NOT NULL,
    `produitNom` VARCHAR(191) NOT NULL,
    `qte` INTEGER NOT NULL,
    `prixUnit` DOUBLE NOT NULL,

    INDEX `lignes_achat_achatId_idx`(`achatId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `livraisons` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `num` VARCHAR(191) NOT NULL,
    `date` DATETIME(3) NOT NULL,
    `livreurId` VARCHAR(191) NULL,
    `cmdIds` JSON NOT NULL,
    `total` DOUBLE NOT NULL,
    `commission` DOUBLE NOT NULL DEFAULT 0,
    `carburant` DOUBLE NOT NULL DEFAULT 0,
    `statut` ENUM('PLANIFIEE', 'EN_COURS', 'TERMINEE', 'ANNULEE') NOT NULL DEFAULT 'PLANIFIEE',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `livraisons_tenantId_idx`(`tenantId`),
    INDEX `livraisons_tenantId_date_idx`(`tenantId`, `date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `proformas` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `ref` VARCHAR(191) NOT NULL,
    `clientId` VARCHAR(191) NOT NULL,
    `date` DATETIME(3) NOT NULL,
    `validite` INTEGER NOT NULL DEFAULT 15,
    `subtotal` DOUBLE NOT NULL,
    `remise` DOUBLE NOT NULL DEFAULT 0,
    `total` DOUBLE NOT NULL,
    `notes` VARCHAR(191) NULL,
    `statut` ENUM('EN_ATTENTE', 'ACCEPTEE', 'REFUSEE', 'EXPIREE') NOT NULL DEFAULT 'EN_ATTENTE',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `proformas_tenantId_idx`(`tenantId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `lignes_proforma` (
    `id` VARCHAR(191) NOT NULL,
    `proformaId` VARCHAR(191) NOT NULL,
    `produitId` VARCHAR(191) NOT NULL,
    `produitNom` VARCHAR(191) NOT NULL,
    `qte` INTEGER NOT NULL,
    `prixUnit` DOUBLE NOT NULL,
    `typePrix` VARCHAR(191) NULL,

    INDEX `lignes_proforma_proformaId_idx`(`proformaId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ecritures_comptables` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `date` DATETIME(3) NOT NULL,
    `journal` VARCHAR(191) NOT NULL,
    `compte` VARCHAR(191) NOT NULL,
    `libelle` VARCHAR(191) NOT NULL,
    `debit` DOUBLE NOT NULL DEFAULT 0,
    `credit` DOUBLE NOT NULL DEFAULT 0,
    `reference` VARCHAR(191) NULL,
    `validee` BOOLEAN NOT NULL DEFAULT false,
    `valideePar` VARCHAR(191) NULL,
    `valideeAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ecritures_comptables_tenantId_compte_idx`(`tenantId`, `compte`),
    INDEX `ecritures_comptables_tenantId_date_idx`(`tenantId`, `date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `comptes_bancaires` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `nom` VARCHAR(191) NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `solde` DOUBLE NOT NULL DEFAULT 0,
    `devise` VARCHAR(191) NOT NULL DEFAULT 'XOF',
    `actif` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `comptes_bancaires_tenantId_idx`(`tenantId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `mouvements_tresorerie` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `compteId` VARCHAR(191) NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `montant` DOUBLE NOT NULL,
    `date` DATETIME(3) NOT NULL,
    `libelle` VARCHAR(191) NOT NULL,
    `reference` VARCHAR(191) NULL,
    `utilisateurId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `mouvements_tresorerie_tenantId_compteId_idx`(`tenantId`, `compteId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `notifications` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NULL,
    `type` VARCHAR(191) NOT NULL,
    `titre` VARCHAR(191) NOT NULL,
    `message` VARCHAR(191) NOT NULL,
    `lue` BOOLEAN NOT NULL DEFAULT false,
    `canal` VARCHAR(191) NOT NULL,
    `statut` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `notifications_tenantId_userId_idx`(`tenantId`, `userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `audit_logs` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NULL,
    `action` VARCHAR(191) NOT NULL,
    `entite` VARCHAR(191) NOT NULL,
    `entiteId` VARCHAR(191) NULL,
    `details` JSON NULL,
    `ipAddress` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `audit_logs_tenantId_createdAt_idx`(`tenantId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sync_operations` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `deviceId` VARCHAR(191) NOT NULL,
    `operationId` VARCHAR(191) NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `entite` VARCHAR(191) NOT NULL,
    `payload` JSON NOT NULL,
    `statut` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `appliedAt` DATETIME(3) NULL,

    UNIQUE INDEX `sync_operations_operationId_key`(`operationId`),
    INDEX `sync_operations_tenantId_deviceId_idx`(`tenantId`, `deviceId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `objectifs` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `mois` VARCHAR(191) NOT NULL,
    `ca` DOUBLE NOT NULL DEFAULT 0,
    `cmds` INTEGER NOT NULL DEFAULT 0,
    `clients` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `objectifs_tenantId_idx`(`tenantId`),
    UNIQUE INDEX `objectifs_tenantId_mois_key`(`tenantId`, `mois`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_clientId_fkey` FOREIGN KEY (`clientId`) REFERENCES `clients`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refresh_tokens` ADD CONSTRAINT `refresh_tokens_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `clients` ADD CONSTRAINT `clients_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `produits` ADD CONSTRAINT `produits_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `mouvements_stock` ADD CONSTRAINT `mouvements_stock_produitId_fkey` FOREIGN KEY (`produitId`) REFERENCES `produits`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `commandes` ADD CONSTRAINT `commandes_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `commandes` ADD CONSTRAINT `commandes_clientId_fkey` FOREIGN KEY (`clientId`) REFERENCES `clients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `lignes_commande` ADD CONSTRAINT `lignes_commande_commandeId_fkey` FOREIGN KEY (`commandeId`) REFERENCES `commandes`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `lignes_commande` ADD CONSTRAINT `lignes_commande_produitId_fkey` FOREIGN KEY (`produitId`) REFERENCES `produits`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `historique_commande` ADD CONSTRAINT `historique_commande_commandeId_fkey` FOREIGN KEY (`commandeId`) REFERENCES `commandes`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `paiements` ADD CONSTRAINT `paiements_commandeId_fkey` FOREIGN KEY (`commandeId`) REFERENCES `commandes`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `paiements` ADD CONSTRAINT `paiements_clientId_fkey` FOREIGN KEY (`clientId`) REFERENCES `clients`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fournisseurs` ADD CONSTRAINT `fournisseurs_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `achats` ADD CONSTRAINT `achats_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `achats` ADD CONSTRAINT `achats_fournisseurId_fkey` FOREIGN KEY (`fournisseurId`) REFERENCES `fournisseurs`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `lignes_achat` ADD CONSTRAINT `lignes_achat_achatId_fkey` FOREIGN KEY (`achatId`) REFERENCES `achats`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `lignes_achat` ADD CONSTRAINT `lignes_achat_produitId_fkey` FOREIGN KEY (`produitId`) REFERENCES `produits`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `livraisons` ADD CONSTRAINT `livraisons_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `livraisons` ADD CONSTRAINT `livraisons_livreurId_fkey` FOREIGN KEY (`livreurId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `proformas` ADD CONSTRAINT `proformas_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `proformas` ADD CONSTRAINT `proformas_clientId_fkey` FOREIGN KEY (`clientId`) REFERENCES `clients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `lignes_proforma` ADD CONSTRAINT `lignes_proforma_proformaId_fkey` FOREIGN KEY (`proformaId`) REFERENCES `proformas`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `lignes_proforma` ADD CONSTRAINT `lignes_proforma_produitId_fkey` FOREIGN KEY (`produitId`) REFERENCES `produits`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ecritures_comptables` ADD CONSTRAINT `ecritures_comptables_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `comptes_bancaires` ADD CONSTRAINT `comptes_bancaires_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `mouvements_tresorerie` ADD CONSTRAINT `mouvements_tresorerie_compteId_fkey` FOREIGN KEY (`compteId`) REFERENCES `comptes_bancaires`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `mouvements_tresorerie` ADD CONSTRAINT `mouvements_tresorerie_utilisateurId_fkey` FOREIGN KEY (`utilisateurId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
