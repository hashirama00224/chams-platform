# Rapport Phase 2 — WhatsApp, approvisionnements, tournées, proposition, exports

Date : 02/12/2026  
Branche : `lot-correction`  
Périmètre : Web + PWA (le backend NestJS alimente aussi l’APK Capacitor).

## 1. Fonctionnalités livrées

### 1.1 WhatsApp clients
- `GET /api/v1/whatsapp/modeles` : 6 modèles (relance, proposition, promo, confirmation de livraison, rappel de paiement, bienvenue).
- `GET /api/v1/whatsapp/clients` : clients actifs enrichis (solde, nombre de commandes, dernière commande).
- `POST /api/v1/whatsapp/message` : variables résolues côté serveur (prénom, montant, produits habituels, date…), message final et lien `https://wa.me/...`.
- `POST /api/v1/whatsapp/journal` + `GET /api/v1/whatsapp/historique` : journalisation dans `AuditLog` (`WHATSAPP_ENVOI`), visible dans l’écran.
- Page `/admin/whatsapp` : liste clients, choix du modèle, variables contextuelles, aperçu type WhatsApp, copie, ouverture de WhatsApp, journalisation.

### 1.2 Commandes fournisseur automatiques
- `GET /api/v1/approvisionnements/suggestions` : produits dont le disponible (`stock - stockReserve`) est sous le seuil, regroupés par fournisseur (fiche fournisseur ou nom libre), quantité suggérée et coût estimé.
- `POST /api/v1/approvisionnements/generer` : création d’un `Achat` par fournisseur (statut « à réceptionner », `modePaiement = CREDIT`), sans incrément de stock — le stock est mis à jour lors de la réception dans le module Achats existant.
- `GET /api/v1/approvisionnements/commandes` : dernières commandes générées.
- Page `/admin/commandes-fournisseur` : sélection par fournisseur/produit, quantités ajustables, coût sélectionné, génération et historique.

### 1.3 Feuille de tournée & vue livreur
- `GET /api/v1/rapports/feuille-tournee/:livraisonId` : tournée + commandes + clients (adresse, téléphone), nb de colis, montant à encaisser, entreprise.
- Page `/admin/tournees` : liste des tournées, aperçu imprimable (PDF via impression navigateur), clôture de tournée.
- Rôles : ajout de méta `roles` sur chaque route `/admin/*`, garde de navigation et sidebar filtrée par rôle.
- `LIVREUR` :
  - connexion → redirection automatique vers `/admin/tournees` ;
  - menu limité (Commandes, Livraisons, Mes tournées, Bons de livraison, Paramètres) ;
  - API `GET /livraisons` filtrée sur ses tournées (+ non assignées) ;
  - lecture/clôture d’une tournée d’un autre livreur refusée (`403`).
- Les autres rôles staff (COMMERCIAL, COMPTABLE, GESTIONNAIRE_STOCK, CAISSIER, PREPARATEUR) disposent aussi d’un accès `/admin` filtré, au lieu d’être bloqués à l’entrée.
- `GET /parametres` ouvert en lecture aux PREPARATEUR/LIVREUR (nécessaire à l’affichage de l’entreprise sur la feuille).

### 1.4 Proposition commerciale
- `GET /api/v1/rapports/proposition/:clientId` : produits habituels du client (complétés par les meilleures ventes puis le catalogue), prix public/gros, stock disponible, remise client, conditions.
- Page `/admin/proposition` : sélection client, quantités, type de prix, remise, totaux recalculés, aperçu imprimable et envoi WhatsApp (journalisé).

### 1.5 Exports Excel/CSV
- `GET /api/v1/exports` : entités disponibles (clients, produits, commandes, achats, stock, écritures).
- `GET /api/v1/exports/:entite?debut=&fin=` : CSV UTF-8 (BOM), séparateur `;`, échappement des guillemets/retours ligne, en-tête `Content-Disposition`, dates filtrées sur commandes/achats/écritures.
- Page `/admin/exports` : période optionnelle, téléchargement direct (Blob), retour utilisateur.

## 2. Corrections apportées pendant la phase
- `LivraisonsService.terminer` appelle désormais `CommandesService.updateStatut(..., 'LIVREE')` : le stock physique est décrémenté et la réservation libérée (auparavant seul le statut changeait, sans mise à jour du stock).
- Liste des livraisons inclut le livreur (affichage des tournées).
- CORS expose `Content-Disposition` pour nommer correctement les fichiers exportés.
- Aperçus de documents : couleur de texte forcée en mode sombre (contraste lisible) ; survol des tableaux adapté au thème sombre.
- Redirection après connexion basée sur le rôle (`auth.homePath`) au lieu de « admin sinon dashboard ».

## 3. Preuves

### 3.1 Builds
- Backend : `npm run build` → OK.
- Frontend : `npm run build` → OK, PWA générée (`dist/sw.js`, 57 entrées précachées).

### 3.2 Tests
- `npm test` → 1 suite, 1 test OK.
- `npm run test:e2e -- --runInBand` → **6 suites, 40 tests OK**, dont la nouvelle suite `test/phase2.e2e-spec.ts` (12 tests) :
  - WhatsApp : modèles, clients, message + lien, journalisation/historique ;
  - approvisionnements : suggestions, génération, rejet d’une commande vide ;
  - feuille de tournée : création + contenu + 404 ;
  - proposition : lignes et prix ;
  - exports : liste, CSV (BOM + `;`), entité inconnue.
- Nettoyage `afterAll` : achat, lignes d’achat, livraison, logs d’audit, restauration du statut de commande. Vérification post-tests : 2 utilisateurs, 2 proformas, 2 commandes, 0 achat de test, 1 livraison de démonstration (`LIV-001`), 0 log WhatsApp/auto résiduel.

### 3.3 Vérification navigateur (http://localhost:5173, admin@chams.ci)
- `/admin/whatsapp` : 6 clients, sélection d’un client, message généré avec variables et aperçu, **0 erreur console**.
- `/admin/commandes-fournisseur` : 24 produits en alerte, 4 fournisseurs, coût 470 241 FCFA, **0 erreur console**.
- `/admin/tournees` : LIV-001, aperçu complet (CMD-002, 3 colis, 6 410 FCFA à encaisser), **0 erreur console**.
- `/admin/proposition` : client PHARMACIE MAIRIE GUIGLO, 12 lignes, total 26 040 FCFA, aperçu, **0 erreur console**.
- `/admin/exports` : 6 entités, téléchargement `clients-2026-12-02.csv` vérifié (en-tête + BOM), **0 erreur console**.
- Vue LIVREUR (compte temporaire créé puis supprimé) : redirection vers `/admin/tournees`, menu restreint, `403` supprimé après ouverture de `GET /parametres` au rôle, aucune erreur console ; accès à `/admin/finances` renvoyé vers `/admin/tournees`.

## 4. Limites connues
- WhatsApp : ouverture de `wa.me` (l’utilisateur envoie depuis son application) ; pas d’API WhatsApp Business officielle.
- Exports : CSV (Excel compatible) ; pas encore de `.xlsx` natif.
- PDF : impression navigateur (« Enregistrer au format PDF »), pas d’archivage serveur.
- Hors périmètre Phase 2 : test APK physique, FORCE RLS, tests de synchronisation hors ligne, 2FA, monitoring, sauvegardes.
