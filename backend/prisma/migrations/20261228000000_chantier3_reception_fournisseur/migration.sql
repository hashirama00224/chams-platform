-- Chantier 3 : réception fournisseur (quantité déjà reçue par ligne d'achat)
-- et identification fiable des commandes fournisseur générées automatiquement.
ALTER TABLE "lignes_achat" ADD COLUMN "qteRecue" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "achats" ADD COLUMN "estApprovisionnement" BOOLEAN NOT NULL DEFAULT false;
