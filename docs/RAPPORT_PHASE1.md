# Rapport Phase 1 — Documents & Administration

Date : 1er décembre 2026
Périmètre : 5 fonctionnalités prioritaires

## 1. Fonctionnalités livrées

| # | Fonctionnalité | Statut | Routes | Preuves |
|---|---|---|---|---|
| 1 | Gestion des utilisateurs | ✅ | `/admin/utilisateurs` | Création UI, désactivation UI, tests e2e |
| 2 | Paramètres entreprise | ✅ | `/admin/parametres` | Enregistrement UI, tests e2e, préfixes appliqués (ref `DEV-004` vérifiée) |
| 3 | Rapport mensuel PDF | ✅ | `/admin/rapport` | Données réelles affichées, document généré (6 530 car.) |
| 4 | Bons de livraison | ✅ | `/admin/bons-livraison` | Aperçu CMD-002, document généré (5 884 car.) |
| 5 | Factures proforma | ✅ | `/admin/proformas` | Création UI PRO-002, conversion CMD-002, document généré (5 169 car.) |

## 2. Architecture backend

### Nouveaux modules

```
backend/src/modules/
├── parametres/       # ParametresService + Controller (GET / PATCH)
├── utilisateurs/     # CRUD utilisateurs + réinitialisation mot de passe
├── proformas/        # CRUD proformas + conversion en commande
└── rapports/         # Rapport mensuel + bon de livraison
```

### Nouveaux endpoints (API v1)

| Méthode | Route | Rôles | Description |
|---|---|---|---|
| GET | `/parametres` | Tous | Paramètres du tenant (création auto si absents) |
| PATCH | `/parametres` | SUPER_ADMIN, ADMIN, DIRECTEUR | Mise à jour |
| GET | `/utilisateurs` | SUPER_ADMIN, ADMIN, DIRECTEUR | Liste (sans hash) |
| GET | `/utilisateurs/:id` | SUPER_ADMIN, ADMIN, DIRECTEUR | Détail |
| POST | `/utilisateurs` | SUPER_ADMIN, ADMIN | Création (bcrypt 12) |
| PATCH | `/utilisateurs/:id` | SUPER_ADMIN, ADMIN | Modification |
| PATCH | `/utilisateurs/:id/mot-de-passe` | SUPER_ADMIN, ADMIN | Réinitialisation + invalidation sessions |
| DELETE | `/utilisateurs/:id` | SUPER_ADMIN, ADMIN | Désactivation (soft delete) |
| GET | `/proformas` | Admin, Directeur, Commercial, Comptable | Liste + filtres |
| GET | `/proformas/:id` | idem | Détail |
| POST | `/proformas` | Admin, Directeur, Commercial | Création (totaux recalculés serveur) |
| PATCH | `/proformas/:id` | Admin, Directeur, Commercial | Modification |
| PATCH | `/proformas/:id/statut` | Admin, Directeur, Commercial | Changement de statut |
| POST | `/proformas/:id/convertir` | Admin, Directeur, Commercial | Conversion en commande + réservation stock |
| DELETE | `/proformas/:id` | SUPER_ADMIN, ADMIN, DIRECTEUR | Suppression (bloquée si convertie) |
| GET | `/rapports/mois-disponibles` | Admin, Directeur, Commercial, Comptable | Mois avec activité |
| GET | `/rapports/mensuel?mois=YYYY-MM` | idem | Agrégats complets |
| GET | `/rapports/bon-livraison/:commandeId` | Admin, Directeur, Commercial, Comptable, Préparateur, Livreur | Données BL + entreprise |

### Modèle de données

- `ParametresEntreprise` : identité, coordonnées, fiscalité, préfixes de numérotation.
- `Proforma.commandeGenereeId` : traçabilité de la conversion et blocage des doubles conversions.

Les préfixes configurés (`prefixeCommande`, `prefixeProforma`, `prefixeLivraison`) sont réellement utilisés par les services de création de commandes, proformas et livraisons.

Migration appliquée via `prisma db push` (ajout non destructif), client Prisma régénéré.

## 3. Frontend

| Fichier | Rôle |
|---|---|
| `views/admin/ParametresView.vue` | Formulaire complet (identité, fiscalité, numérotation) |
| `views/admin/UtilisateursView.vue` | Table, création/édition, activation, réinitialisation MDP |
| `views/admin/RapportView.vue` | KPIs, graphique 6 mois, tops clients/produits, catégories, impression PDF |
| `views/admin/BonsLivraisonView.vue` | Sélection commande, aperçu document, signatures, impression |
| `views/admin/ProformasView.vue` | Liste, formulaire multi-lignes, aperçu, conversion, impression |
| `utils/documents.js` | Impression PDF (fenêtre dédiée), formats, échappement HTML, logo absolu |

Sidebar admin enrichie de deux sections : **Documents** (Rapport, Bons, Proformas) et **Système** (Utilisateurs, Paramètres).

## 4. Sécurité

- Tous les endpoints sont protégés par `JwtAuthGuard` + `RolesGuard`.
- Isolation multi-tenant : chaque requête filtre sur `req.user.tenantId`.
- Mots de passe hashés bcrypt (12 rounds) ; jamais renvoyés par l'API.
- Un ADMIN ne peut pas créer/attribuer le rôle SUPER_ADMIN.
- Impossible de se désactiver, se supprimer ou modifier son propre rôle.
- La désactivation et la réinitialisation de mot de passe suppriment tous les refresh tokens.
- Les totaux des proformas sont recalculés côté serveur (aucune confiance au client).
- La conversion vérifie la disponibilité du stock avant réservation.
- Double conversion bloquée (`commandeGenereeId`).
- L'interface applique les mêmes rôles que l'API : la création/édition/conversion de proforma est réservée aux admins, directeurs et commerciaux ; la suppression aux admins et directeurs ; les paramètres et la gestion des utilisateurs sont en lecture seule pour les directeurs, éditables uniquement par les admins.

## 5. Preuves d'exécution

### Builds

```
backend  : npm run build        → succès (nest build)
frontend : npm run build        → succès (1,98 s, PWA 52 entrées)
```

### Tests e2e Phase 1

```
npm run test:e2e -- --runInBand

PASS test/phase1.e2e-spec.ts
  Paramètres entreprise ............ 2/2
  Utilisateurs ..................... 2/2
  Proformas & bon de livraison ..... 5/5
  Rapport mensuel .................. 3/3
PASS test/auth.e2e.spec.ts
PASS test/clients.e2e.spec.ts
PASS test/comptabilite.e2e.spec.ts
PASS test/isolation.e2e.spec.ts
Test Suites: 5 passed, 5 total
Tests:       27 passed, 27 total
```

Les tests Phase 1 nettoient leurs données en fin de suite (proforma, commande,
réservation de stock, compteur client, paramètres modifiés). Vérifié par deux
exécutions consécutives : `27 passed` les deux fois.

### Tests unitaires

```
npm test  →  1 suite, 1 test
```

Les suites e2e sont désormais exclues de `npm test` et réservées à `npm run test:e2e`.

### Vérifications navigateur (données réelles)

- `/admin/proformas` : PRO-002 créée depuis l'UI (3 × 2 170 − 100 = 6 410 FCFA), conversion → `CMD-002`.
- `/admin/bons-livraison` : aperçu CMD-002 avec client, lignes, totaux, signatures.
- `/admin/rapport` : CA 3 840 FCFA, bénéfice 508 FCFA, marge 13,2 %, top client et top produit affichés.
- `/admin/parametres` : téléphone et RCCM enregistrés, repris dans l'en-tête des documents.
- `/admin/utilisateurs` : utilisateur créé puis désactivé, badge « Désactivé ».
- Aucune erreur console sur les 5 pages.

### Génération des documents

Les boutons « Imprimer / Exporter en PDF » produisent un document HTML autonome puis ouvrent la boîte d'impression du navigateur (impression papier ou « Enregistrer au format PDF »). Vérifié par interception de `window.open` :

| Document | Taille générée | Contrôles |
|---|---|---|
| Rapport mensuel | 6 530 caractères | titre, entreprise, client, appel `window.print` |
| Bon de livraison | 5 884 caractères | titre, entreprise, signatures |
| Facture proforma | 5 169 caractères | titre, entreprise, client, total |

## 6. Limites connues

- L'export PDF utilise l'impression native du navigateur (pas de moteur PDF serveur). Avantage : aucune dépendance lourde, rendu fidèle.
- Les documents ne sont pas archivés côté serveur.
- Les tests e2e créent puis suppriment leurs données ; la base de démonstration conserve volontairement `PRO-001`/`CMD-001` et `PRO-002`/`CMD-002` comme exemples.
- Les rôles `COMMERCIAL` et `COMPTABLE` ne peuvent pas encore accéder à l'espace `/admin` (garde de navigation historique limitée aux admins/directeurs) alors que l'API les autorise sur les proformas. À aligner en Phase 2.

## 7. Prochaines étapes (Phase 2)

1. WhatsApp Clients (messages contextualisés).
2. Commande fournisseur automatique sur stock faible.
3. Vue livreur (feuille de tournée imprimable).
4. Proposition commerciale.
5. Exports Excel / CSV.
