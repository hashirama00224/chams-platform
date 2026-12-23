-- Améliorations boutique client : photos produits, réinitialisation du mot de passe,
-- suppression du refresh token stocké en clair.

-- Photo produit : data URL (téléversée depuis l'admin) ou URL https externe.
ALTER TABLE "produits" ADD COLUMN "imageUrl" TEXT;

-- Réinitialisation de mot de passe : hash SHA-256 du jeton + expiration.
ALTER TABLE "users" ADD COLUMN "resetTokenHash" TEXT;
ALTER TABLE "users" ADD COLUMN "resetTokenExpiresAt" TIMESTAMP(3);
CREATE UNIQUE INDEX "users_resetTokenHash_key" ON "users"("resetTokenHash");

-- Le refresh token en clair n'est plus stocké : seul le hash sert à la rotation.
ALTER TABLE "refresh_tokens" DROP COLUMN "token";
