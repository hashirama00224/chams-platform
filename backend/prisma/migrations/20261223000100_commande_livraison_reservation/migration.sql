-- Mode de réception (retrait / livraison), coordonnées de livraison
-- et expiration de la réservation de stock des commandes en attente.

ALTER TABLE "commandes" ADD COLUMN "modeLivraison" TEXT;
ALTER TABLE "commandes" ADD COLUMN "adresseLivraison" TEXT;
ALTER TABLE "commandes" ADD COLUMN "telephoneLivraison" TEXT;
ALTER TABLE "commandes" ADD COLUMN "reservationExpireAt" TIMESTAMP(3);

CREATE INDEX "commandes_tenantId_statut_reservationExpireAt_idx"
  ON "commandes"("tenantId", "statut", "reservationExpireAt");
