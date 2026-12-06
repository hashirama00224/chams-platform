# DOSSIER COMPLET DU PROJET — CHAMS ENTREPRISE GROUPS

> **But de ce document.** Il est écrit pour être lu **seul**, sans accès au code source, par une IA ou un consultant qui doit donner un avis critique sur le projet. Il décrit le métier, l'architecture, le modèle de données, les règles de gestion, les écrans, la sécurité, l'état d'avancement et les faiblesses connues.
>
> **Périmètre.** Application web « Chams Entreprise Groups » (distribution B2B, Abidjan, Côte d'Ivoire), composée d'un frontend Vue 3, d'un backend NestJS, d'une base PostgreSQL, d'une PWA et d'une coque Android.
>
> **Nature du document.** Document statique de synthèse, rédigé à partir du code réel. Les constats marqués « vérifié » ont été confirmés par lecture du code ou par appel HTTP. Les secrets, mots de passe de production et données clients réelles ne figurent pas ici.

---

## Table des matières

0. [Guide de lecture](#0-guide-de-lecture)
1. [Résumé exécutif](#1-résumé-exécutif)
2. [Contexte métier et acteurs](#2-contexte-métier-et-acteurs)
3. [Architecture technique](#3-architecture-technique)
4. [Arborescence du dépôt](#4-arborescence-du-dépôt)
5. [Modèle de données](#5-modèle-de-données)
6. [Règles métier détaillées](#6-règles-métier-détaillées)
7. [API HTTP](#7-api-http)
8. [Sécurité et multi-tenant](#8-sécurité-et-multi-tenant)
9. [Frontend : routing, design system, offline](#9-frontend--routing-design-system-offline)
10. [Écrans, menu par menu](#10-écrans-menu-par-menu)
11. [Documents imprimés et exports](#11-documents-imprimés-et-exports)
12. [Tests, build et qualité](#12-tests-build-et-qualité)
13. [État d'avancement](#13-état-davancement)
14. [Dettes techniques et risques](#14-dettes-techniques-et-risques)
15. [Questions posées à l'IA relectrice](#15-questions-posées-à-lia-relectrice)
16. [Annexes](#16-annexes)

---

## 0. Guide de lecture

| Symbole | Signification |
|---|---|
| ✅ | Implémenté et cohérent avec le reste du code |
| ⚠️ | Partiellement implémenté, ou implémenté avec une limite notable |
| ❌ | Absent ou non branché |
| 🔴 | Risque fonctionnel, sécurité ou intégrité des données |

**Conventions du document**

- « Tenant » = entreprise cliente de la plateforme (isolation multi-tenant).
- « Point de vente » = client B2B de Chams (pharmacie, boutique, restaurant…), appelé `Client` dans le code.
- « Commande » = commande d'un point de vente à Chams.
- « Achat » = approvisionnement de Chams auprès d'un fournisseur.
- Les montants sont en **FCFA (XOF)**, entiers.
- Les dates sont stockées en `DateTime` UTC et affichées en `fr-FR`.

---

## 1. Résumé exécutif

### 1.1 Le produit

Chams Entreprise Groups est une **plateforme de gestion et de distribution B2B** destinée à une entreprise qui vend des produits à des points de vente (pharmacies, boutiques, supérettes, restaurants) dans la région d'Abidjan.

Elle couvre la chaîne complète :

1. **Référentiels** : points de vente, produits, fournisseurs.
2. **Vente** : commandes clients, proformas, propositions commerciales, bons de livraison.
3. **Stock** : stock physique, stock réservé, alertes, mouvements, prévisions.
4. **Logistique** : livraisons, tournées, feuilles de route livreur.
5. **Finance** : chiffre d'affaires, bénéfice, créances, trésorerie, comptabilité OHADA.
6. **Pilotage** : tableau de bord, objectifs, score clients, relances, suggestions.
7. **Communication** : modèles WhatsApp, historique d'envoi.
8. **Administration** : utilisateurs, rôles, paramètres entreprise, exports CSV.
9. **Espace client** : dashboard, commandes, nouvelle commande, solde, profil.
10. **Hors-ligne** : PWA, IndexedDB (Dexie), file de synchronisation.

### 1.2 Chiffres clés

| Indicateur | Valeur |
|---|---|
| Écrans Vue | 38 (31 admin, 5 client, 2 auth) |
| Modules backend NestJS | 20 |
| Routes HTTP | ≈ 95 |
| Modèles Prisma | 24 |
| Rôles | 10 |
| Tests frontend | 35 (moteur de calculs) |
| Tests backend | 1 unitaire + 40 e2e (selon README) |
| Base | PostgreSQL 16 |
| Frontend | Vue 3.5, Vite 8, Pinia, Vue Router, Tailwind 4, PWA, Capacitor Android |
| Backend | NestJS 10, Prisma 5, JWT, bcrypt, Helmet, Throttler, Swagger |

### 1.3 Maturité

Le projet est un **MVP avancé, proche d'un pilote réel**, avec un backend fonctionnellement riche et une interface récemment refondue (thème sombre « dark glassmorphism »). Il n'est **pas encore prêt pour une production multi-clients** sans corriger plusieurs points critiques listés au §14.

### 1.4 Forces

1. **Couverture métier large** : peu de PIM/ERP légers couvrent à la fois vente, stock, livraison, comptabilité et relances dans un seul outil.
2. **Modèle de données cohérent** : un `tenantId` partout, des statuts explicites, un historique de commande, des mouvements de stock.
3. **Règles métier centralisées** côté frontend (`calculs.js`) et répliquées côté backend, avec 35 tests unitaires.
4. **PWA + Android + mode hors-ligne** : adapté aux livreurs et aux zones à réseau instable.
5. **Documents imprimables** (bon de livraison, proforma, proposition, feuille de tournée, rapport) directement exploitables.

### 1.5 Faiblesses majeures

1. 🔴 **Inscription publique cassée** : le frontend envoie un champ `role` que le backend refuse (`400 property role should not exist`). Vérifié par appel HTTP.
2. 🔴 **Compte client créé sans `clientId`** : après inscription, l'espace client est vide et la commande est impossible.
3. 🔴 **Contrôles d'accès incomplets** : un client peut créer une commande avec un autre `clientId`, un `total` arbitraire ou un statut `LIVREE`.
4. 🔴 **Isolation multi-tenant non garantie** : RLS activée mais non forcée, contexte posé sur une connexion mutualisée, plusieurs écritures non filtrées par tenant.
5. ⚠️ **Fonctions annoncées mais non branchées** : comptabilité automatique, modèle `Objectif`, paiements en ligne, Redis.
6. ⚠️ **Validation des entrées faible** : la plupart des `POST/PATCH` acceptent `@Body() data: any` (assignation de masse).
7. ⚠️ **Performance** : plusieurs écrans chargent 100 à 500 lignes puis filtrent en mémoire ; boucles N+1 dans les suggestions.

---

## 2. Contexte métier et acteurs

### 2.1 L'entreprise

- **Activité** : distribution de produits auprès de points de vente.
- **Zone** : Abidjan, Côte d'Ivoire.
- **Devise** : XOF (FCFA), montants entiers.
- **Fiscalité** : TVA 18 %, AIRSI 5 % sur les factures d'achat, comptabilité inspirée du plan OHADA.
- **Organisation** : une entreprise principale, plusieurs profils métier, des clients B2B, des fournisseurs, des livreurs.

### 2.2 Les rôles

| Rôle | Mission | Accès principal |
|---|---|---|
| `SUPER_ADMIN` | Administration plateforme | Tout, y compris création d'autres SUPER_ADMIN |
| `ADMIN` | Direction opérationnelle | Presque tout |
| `DIRECTEUR` | Direction / pilotage | Presque tout, lecture finance |
| `COMMERCIAL` | Vente et relation client | Clients, produits, commandes, proformas, propositions, WhatsApp, relances, score |
| `COMPTABLE` | Finance et comptabilité | Finances, trésorerie, comptabilité, écritures, grand livre, bilan, achats |
| `GESTIONNAIRE_STOCK` | Stock et achats | Produits, fournisseurs, achats, approvisionnements, alertes |
| `CAISSIER` | Encaissement | Clients, trésorerie, paramètres |
| `PREPARATEUR` | Préparation commandes | Commandes, livraisons, tournées, bons de livraison |
| `LIVREUR` | Livraison | Ses tournées, livraisons, bons de livraison |
| `CLIENT` | Point de vente | Son dashboard, ses commandes, son solde, son profil |

**Page d'accueil par rôle** (frontend) :

- ADMIN / SUPER_ADMIN / DIRECTEUR → `/admin`
- LIVREUR / PREPARATEUR → `/admin/tournees`
- COMMERCIAL → `/admin/commandes`
- COMPTABLE → `/admin/finances`
- GESTIONNAIRE_STOCK → `/admin/produits`
- CAISSIER → `/admin/clients`
- CLIENT → `/dashboard`

### 2.3 Flux métier nominal

1. **Création du point de vente** (client B2B) avec type, quartier, téléphone, remise, délai et plafond de crédit.
2. **Catalogue produit** : prix d'achat HT, TVA, AIRSI, prix de vente, prix gros, marge, seuil d'alerte, stock.
3. **Commande client** : le client (ou un commercial) sélectionne des produits ; le stock est **réservé**.
4. **Validation** : la commande passe de `EN_ATTENTE_VALIDATION` à `VALIDEE`.
5. **Préparation** : `EN_PREPARATION`, puis `PRETE`.
6. **Livraison** : une livraison est créée avec un livreur et une liste de commandes ; les commandes passent `EXPEDIEE`.
7. **Clôture de tournée** : les commandes passent `LIVREE` ; le stock physique est décrémenté et la réservation libérée.
8. **Encaissement** : mise à jour du montant payé et du statut de paiement (espèces, Orange Money, Wave, MTN, virement, crédit, chèque).
9. **Comptabilité** : écritures manuelles (vente 411/701, achat 601/401) ; validation ; balance ; grand livre ; compte de résultat.
10. **Pilotage** : CA, bénéfice, créances, objectifs, score clients, relances, suggestions de réapprovisionnement.

### 2.4 Flux alternatifs

- **Rupture de stock** : la création de commande est refusée si `stock - stockReserve < quantité`.
- **Annulation** : libération de la réservation, historique, statut `ANNULEE`.
- **Impayé** : créance calculée comme `total - montantPaye`, retard si `echeance < aujourd'hui`.
- **Hors-ligne** : les opérations sont stockées dans IndexedDB puis poussées via `/sync/push`.
- **Proforma** : document non comptable, convertible en commande (réservation du stock, statut `ACCEPTEE`).

---

## 3. Architecture technique

### 3.1 Vue d'ensemble

```
┌──────────────────────────────────────────────────────────────┐
│  Navigateur (desktop/mobile)  ·  PWA  ·  APK Android          │
│  Vue 3 + Vite + Pinia + Vue Router + Tailwind + CSS custom    │
│  IndexedDB (Dexie) + Service Worker (Workbox)                 │
└───────────────────────────┬──────────────────────────────────┘
                            │ HTTPS / REST JSON
                            │ Authorization: Bearer <accessToken>
                            ▼
┌──────────────────────────────────────────────────────────────┐
│  API NestJS (préfixe /api/v1)                                │
│  JWT Guard · Roles Guard · Ownership Guard · Tenant Interceptor│
│  20 modules métier · ValidationPipe · Helmet · Throttler      │
│  Swagger sur /api/docs                                        │
└───────────────────────────┬──────────────────────────────────┘
                            │ Prisma Client
                            ▼
┌──────────────────────────────────────────────────────────────┐
│  PostgreSQL 16                                               │
│  24 modèles · 1 migration initiale · politiques RLS (non forcées)│
└──────────────────────────────────────────────────────────────┘
```

### 3.2 Frontend

| Élément | Choix |
|---|---|
| Framework | Vue 3.5 (`<script setup>`) |
| Build | Vite 8 |
| État global | Pinia (un seul store : `auth`) |
| Routage | Vue Router 5, `createWebHistory` |
| CSS | Tokens CSS maison + Tailwind 4 (utilitaires ponctuels) |
| Graphiques | `chart.js` et `vue-chartjs` installés mais **non utilisés** |
| Dates | `date-fns` installé mais **non utilisé** |
| PWA | `vite-plugin-pwa`, Workbox, `registerType: autoUpdate` |
| Offline | Dexie (IndexedDB), file `syncQueue`, `useSync` |
| Android | Capacitor 8 (dossier `android/`) |
| Tests | Vitest + jsdom, 35 tests sur les calculs |

**Design system** : thème sombre « dark glassmorphism » (fond bleu nuit, surfaces en verre translucide, accent bleu `#3D5AFE → #5B7CFF`, or `#F9A825`). Trois feuilles :

- `src/styles/tokens.css` : palette, rayons, ombres, alias historiques.
- `src/original.css` : composants de base (cartes, tableaux, boutons, modales, formulaires, impression).
- `src/style.css` : topbar, sidebar, responsive, menus, fil d'Ariane.
- `src/styles/login.css` : pages de connexion/inscription.

**Accessibilité** : `:focus-visible`, `prefers-reduced-motion`, contrastes vérifiés, labels associés automatiquement (`utils/a11y.js`).

### 3.3 Backend

| Élément | Choix |
|---|---|
| Framework | NestJS 10 |
| ORM | Prisma 5 |
| Base | PostgreSQL 16 |
| Auth | JWT access 15 min + refresh 7 jours, rotation, cookie HttpOnly + body |
| Mots de passe | bcrypt, coût 12 |
| Sécurité | Helmet, CORS credentials, Throttler 100 req/min, ValidationPipe |
| Documentation | Swagger `/api/docs` |
| Logs | `pino` / `pino-http` en dépendances (usage à vérifier) |
| Tests | Jest + Supertest, e2e sur base réelle |

**Modules** : `auth`, `clients`, `produits`, `commandes`, `fournisseurs`, `achats`, `approvisionnements`, `livraisons`, `tresorerie`, `comptabilite`, `finances`, `sync`, `suggestions`, `notifications`, `parametres`, `utilisateurs`, `proformas`, `rapports`, `whatsapp`, `exports`.

### 3.4 Infrastructure de développement

- `docker-compose.yml` : PostgreSQL 16 + Redis 7.
- **Redis est déclaré mais non utilisé** par le backend (pas de cache, pas de file).
- PostgreSQL exposé sur `5432`, Redis sur `6379`.
- Backend sur `3000`, frontend sur `5173`.
- `DATABASE_URL=postgresql://chams:chams@localhost:5432/chams`.
- Variables : `JWT_SECRET`, `JWT_REFRESH_SECRET`, `CORS_ORIGINS`, `VITE_API_URL`, `PORT`, `NODE_ENV`.

> ⚠️ `JWT_REFRESH_SECRET` est **obligatoire au démarrage** mais **non utilisé** : les access et refresh tokens sont signés avec le même `JWT_SECRET`.

### 3.5 Déploiement

- CI GitHub Actions : build + tests frontend, build + tests backend + e2e sur PostgreSQL.
- CD : build sur tag `v*`, construction d'une image Docker backend (push commenté, donc **déploiement non automatisé**).
- Aucun reverse proxy, aucune configuration TLS, aucun orchestrateur décrit dans le dépôt.

---

## 4. Arborescence du dépôt

```
chams-platform/
├── frontend/
│   ├── src/
│   │   ├── main.js                 # bootstrap Vue, Pinia, router, a11y
│   │   ├── App.vue                 # router-view + offline + toasts + confirm
│   │   ├── router/index.js         # 38 routes + guard de rôles
│   │   ├── stores/auth.js          # session, login, register, logout, homePath
│   │   ├── services/api.js         # axios + injection JWT + refresh auto
│   │   ├── layouts/                # AdminLayout, ClientLayout
│   │   ├── views/
│   │   │   ├── auth/               # Login, Register
│   │   │   ├── admin/              # 31 écrans
│   │   │   └── client/             # 5 écrans
│   │   ├── components/common/      # 14 composants (boutons, cartes, modales…)
│   │   ├── composables/            # toast, confirm, tri, sync
│   │   ├── offline/db.js           # Dexie
│   │   ├── utils/                  # calculs, documents, exports, a11y
│   │   └── styles/                 # tokens, login
│   ├── tests/calculs.test.js
│   ├── android/                    # Capacitor
│   ├── public/                     # logo, icônes PWA
│   └── vite.config.js              # PWA + manifest
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma           # 24 modèles
│   │   ├── seed.ts                 # tenant + admin + client de démo
│   │   ├── rls.sql                 # politiques RLS
│   │   └── migrations/             # 1 migration initiale
│   ├── src/
│   │   ├── main.ts                 # bootstrap, CORS, Swagger, validation
│   │   ├── app.module.ts           # 20 modules
│   │   ├── common/                 # guards, interceptors, utils
│   │   ├── prisma/prisma.service.ts
│   │   └── modules/                # 20 modules métier
│   └── test/                       # e2e auth, clients, isolation, comptabilité
├── shared/types.ts
├── docs/                           # rapports de refonte UI/UX, captures
├── scripts/migrate-data.ts
├── docker-compose.yml
└── README.md
```

---

## 5. Modèle de données

### 5.1 Principes

- **Multi-tenant par colonne** : chaque table métier possède `tenantId`.
- **Identifiants UUID** générés par Prisma.
- **Montants en `Decimal`** PostgreSQL, convertis en `number` avant envoi au frontend.
- **Suppression logique** fréquente : `actif = false` (clients, produits, utilisateurs) plutôt que `DELETE`.
- **Traçabilité partielle** : `HistoriqueCommande`, `MouvementStock`, `AuditLog` (peu utilisé).

### 5.2 Les 24 modèles

#### Tenant & paramètres

| Modèle | Rôle | Champs clés |
|---|---|---|
| `Tenant` | Entreprise cliente | `nom`, `slug` unique, `actif` |
| `ParametresEntreprise` | Identité et réglages | `nomEntreprise`, `adresse`, `téléphone`, `RCCM`, `devise`, `tvaTaux`, `logoUrl`, `conditionsPaiement`, `mentionsLegales`, `delaiPaiementDefaut`, `plafondCreditDefaut`, préfixes `CMD/PRO/LIV` |

#### Utilisateurs & sécurité

| Modèle | Rôle | Champs clés |
|---|---|---|
| `User` | Compte | `tenantId`, `email` (unique par tenant), `passwordHash`, `role`, `clientId?`, `actif`, `lastLogin` |
| `RefreshToken` | Sessions | `userId`, `tokenHash` unique, `token` en clair, `expiresAt` |

#### Référentiels

| Modèle | Rôle | Champs clés |
|---|---|---|
| `Client` | Point de vente | `nom`, `type`, `quartier`, `commune`, `tel`, `responsable`, `remise`, `delaiPaiement`, `plafondCredit`, `caTotal`, `lastPurchase`, `actif` |
| `Produit` | Article | `nom`, `categorie`, `ref`, `codeBarres`, `prixAchatHT`, `tvaAchat`, `airsi`, `prixAchat`, `prixAchatFacture`, `prixVenteHT`, `tvaVente`, `prixVente`, `prixGros`, `marge`, `stock`, `stockReserve`, `seuilAlerte`, `stockMin`, `stockMax`, `fournisseur`, `unite`, `datePeremption`, `numeroLot`, `actif` |
| `Fournisseur` | Fournisseur | `nom`, `contact`, `tel`, `email`, `adresse`, `conditionsPaiement`, `delaiLivraison`, `evaluation`, `actif` |

#### Vente

| Modèle | Rôle | Champs clés |
|---|---|---|
| `Commande` | Commande client | `num`, `clientId`, `clientNom`, `date`, `subtotal`, `remise`, `total`, `statut`, `paiementStatut`, `montantPaye`, `echeance`, `notes`, `version` |
| `LigneCommande` | Ligne | `produitId`, `produitNom`, `qte`, `prixUnit`, `prixAchat`, `typePrix` |
| `HistoriqueCommande` | Journal | `action`, `details`, `utilisateurId` |
| `Paiement` | Encaissement | `commandeId?`, `clientId?`, `montant`, `mode`, `reference`, `date` |
| `Proforma` | Devis | `ref`, `clientId`, `date`, `validite` (jours), `subtotal`, `remise`, `total`, `statut`, `commandeGenereeId` |
| `LigneProforma` | Ligne | `produitId`, `produitNom`, `qte`, `prixUnit`, `typePrix` |

#### Achat & stock

| Modèle | Rôle | Champs clés |
|---|---|---|
| `Achat` | Approvisionnement | `date`, `fournisseurId?`, `total`, `modePaiement`, `notes` |
| `LigneAchat` | Ligne | `produitId`, `produitNom`, `qte`, `prixUnit` |
| `MouvementStock` | Traçabilité stock | `produitId`, `type`, `quantite`, `motif`, `reference`, `utilisateurId` |

#### Logistique

| Modèle | Rôle | Champs clés |
|---|---|---|
| `Livraison` | Tournée | `num`, `date`, `livreurId?`, `cmdIds[]`, `total`, `commission`, `carburant`, `statut` |

#### Finance

| Modèle | Rôle | Champs clés |
|---|---|---|
| `CompteBancaire` | Caisse/banque | `nom`, `type`, `solde`, `devise`, `actif` |
| `MouvementTresorerie` | Flux | `compteId`, `type` (`ENCAISSEMENT`/`DECAISSEMENT`), `montant`, `date`, `libelle`, `reference` |
| `EcritureComptable` | Journal OHADA | `date`, `journal`, `compte`, `libelle`, `debit`, `credit`, `reference`, `validee`, `valideePar`, `valideeAt` |

#### Pilotage & système

| Modèle | Rôle | Champs clés |
|---|---|---|
| `Notification` | Message in-app | `userId?`, `type`, `titre`, `message`, `lue`, `canal`, `statut` |
| `AuditLog` | Trace | `userId?`, `action`, `entite`, `entiteId`, `details` JSON, `ipAddress` |
| `SyncOperation` | File offline | `deviceId`, `operationId` unique, `type`, `entite`, `payload` JSON, `statut`, `appliedAt` |
| `Objectif` | Objectif CA mensuel | `mois`, `ca`, `cmds`, `clients` — **modèle non utilisé** |

### 5.3 Énumérations

| Enum | Valeurs |
|---|---|
| `Role` | SUPER_ADMIN, ADMIN, DIRECTEUR, COMMERCIAL, COMPTABLE, GESTIONNAIRE_STOCK, CAISSIER, PREPARATEUR, LIVREUR, CLIENT |
| `StatutCommande` | BROUILLON, EN_ATTENTE_VALIDATION, VALIDEE, EN_PREPARATION, PARTIELLEMENT_DISPONIBLE, PRETE, EXPEDIEE, LIVREE, ANNULEE |
| `StatutPaiement` | PAYE_COMPTANT, NON_PAYE, PARTIELLEMENT_PAYE |
| `ModePaiement` | ESPECES, ORANGE_MONEY, WAVE, MTN_MONEY, VIREMENT, CREDIT, CHEQUE |
| `StatutLivraison` | PLANIFIEE, EN_COURS, TERMINEE, ANNULEE |
| `StatutProforma` | EN_ATTENTE, ACCEPTEE, REFUSEE, EXPIREE |
| `MouvementType` | ENTREE, SORTIE, AJUSTEMENT, RESERVATION, LIBERATION, PERTE, TRANSFERT |

### 5.4 Invariants et limites du modèle

- ✅ Toutes les tables métier portent `tenantId`.
- ✅ Un email est unique **par tenant** (`@@unique([tenantId, email])`).
- ⚠️ `Commande.num` et `Proforma.ref` ne sont **pas uniques en base** : la numérotation est calculée par `count + 1`, ce qui peut produire des doublons en cas de concurrence.
- ⚠️ `Paiement` n'est alimenté que par la synchronisation offline ; aucun endpoint de paiement en ligne ne crée de ligne `Paiement`.
- ❌ `Objectif` n'a ni service ni endpoint : l'écran Objectif calcule tout côté frontend.
- ⚠️ `AuditLog` n'est écrit que pour deux actions (commande fournisseur auto, envoi WhatsApp) : ce n'est pas une piste d'audit générale.
- ⚠️ Les montants sont convertis en `number` JavaScript : risque d'arrondi sur de gros volumes.

---

## 6. Règles métier détaillées

### 6.1 Tarification, TVA et marges

Le moteur de calcul frontend (`utils/calculs.js`) est la référence :

```
TVA_RATE  = 18 %
AIRSI_RATE = 5 %

tvaAchat   = achatHT × 18 % (si tvaAchat activé)
airsi      = achatHT × 5 %  (si airsi activé)
achatTTC   = achatHT + tvaAchat
coût       = achatHT + tvaAchat + airsi
tvaVente   = venteHT × 18 % (si tvaVente activé)
venteFinal = venteHT + tvaVente
marge      = (venteHT - coût) / venteHT × 100
```

- Le **prix de vente** peut être public ou de gros (`prixGros`).
- La **remise** est un montant en FCFA, plafonné au sous-total.
- Les totaux de commande : `subtotal = Σ(qte × prixUnit)`, `total = max(0, subtotal - remise)`.
- ⚠️ Le taux de TVA est **codé en dur à 18 %** dans le frontend, alors que `ParametresEntreprise.tvaTaux` existe. Les documents imprimés n'affichent pas nécessairement une ligne de TVA distincte.

### 6.2 Stock

**Invariant central** :

```
stockDisponible = stock - stockReserve
```

| Événement | Effet sur `stock` | Effet sur `stockReserve` | Mouvement |
|---|---|---|---|
| Création de commande | — | `+qte` | `RESERVATION` |
| Annulation de commande | — | `-qte` | `LIBERATION` |
| Commande livrée | `-qte` | `-qte` | `SORTIE` |
| Achat fournisseur | `+qte` | — | `ENTREE` |
| Ajustement manuel | `±qte` | — | `ENTREE`/`SORTIE`/`AJUSTEMENT` |
| Suppression d'achat | ❌ aucun effet | — | — |
| Suppression de commande | ❌ aucun effet (code « simplifié ») | — | — |

- Une commande est refusée si `stockDisponible < qte`.
- Les alertes considèrent `stockDisponible <= 0` (rupture) et `0 < stockDisponible <= seuilAlerte` (faible).
- ⚠️ `stockReserve` peut devenir négatif si une commande est annulée deux fois ou supprimée puis annulée.
- ⚠️ La suppression d'un achat ne décrémente pas le stock : incohérence d'inventaire.

### 6.3 Commandes

**Cycle de vie prévu** :

```
BROUILLON
  → EN_ATTENTE_VALIDATION
  → VALIDEE
  → EN_PREPARATION
  → PARTIELLEMENT_DISPONIBLE / PRETE
  → EXPEDIEE
  → LIVREE
  ↘ ANNULEE (à tout moment avant LIVREE)
```

- **Numérotation** : `{préfixe}-{count + 1 sur 3 chiffres}`, préfixe paramétrable (`CMD` par défaut).
- **Création** : vérifie l'existence et le stock des produits, réserve, met à jour `Client.lastPurchase` et `Client.caTotal`, écrit l'historique.
- **Annulation** : libère la réservation, écrit l'historique.
- **Livraison** : décrémente le stock physique et la réservation, écrit l'historique.
- **Paiement** : `PATCH /commandes/:id/paiement` met à jour `montantPaye` et `paiementStatut` sans créer de `Paiement` ni vérifier la cohérence avec `total`.
- ⚠️ Les transitions ne sont **pas validées** : on peut passer de `ANNULEE` à `LIVREE`, ou de `BROUILLON` à `LIVREE`.
- ⚠️ Un `CLIENT` peut fournir `clientId`, `total`, `statut`, `montantPaye` dans le corps de `POST /commandes` ; le service ne les écrase pas (voir §8.5).

### 6.4 Livraisons et tournées

- Une livraison contient un **tableau d'IDs de commandes** (`cmdIds`), un livreur optionnel, un total, une commission et un carburant.
- À la création, les commandes passent `EXPEDIEE`.
- À la clôture (`PATCH /livraisons/:id/terminer`), la livraison passe `TERMINEE` et chaque commande passe `LIVREE` (stock physique).
- Un livreur ne peut voir et clôturer que ses tournées (ou les tournées non assignées).
- ⚠️ La création ne vérifie pas que les `cmdIds` appartiennent au tenant.
- ⚠️ Aucune preuve de livraison (signature, photo), aucun motif d'échec, aucun encaissement par arrêt.

### 6.5 Proformas

- Champs : référence `PRO-xxx`, client, date, validité en jours (15 par défaut), lignes, remise, total, statut.
- **Conversion en commande** : vérifie le stock, crée la commande, réserve, met à jour le client, passe la proforma `ACCEPTEE` et stocke `commandeGenereeId`.
- Une proforma convertie ne peut plus être modifiée ni supprimée.
- ⚠️ Aucune tâche automatique ne passe les proformas expirées à `EXPIREE`.
- ⚠️ La conversion ne libère jamais la réservation si la commande est ensuite annulée via un autre chemin.

### 6.6 Achats et approvisionnements automatiques

**Achat manuel** : création d'un achat + incrément du stock + mouvement `ENTREE`.

**Suggestion automatique de commande fournisseur** (`ApprovisionnementsService`) :

```
Pour chaque produit actif :
  disponible = stock - stockReserve
  si disponible > seuilAlerte : ignorer
  cible = max(seuilAlerte × 2, stockMin, 1)
  qteSuggeree = max(1, cible - disponible)
  coûtEstime = qteSuggeree × prixAchat
Regrouper par nom de fournisseur (ou « Sans fournisseur »)
Trier par coût total décroissant
```

- La génération crée des `Achat` avec `modePaiement = CREDIT` et la mention « générée automatiquement (non réceptionnée) ».
- ⚠️ La génération **n'incrémente pas le stock** (normal, ce n'est pas une réception), mais aucun workflow de réception n'existe.
- ⚠️ Le regroupement se fait par **nom** de fournisseur, pas par `fournisseurId` : deux fournisseurs homonymes fusionnent.

### 6.7 Finances

- **CA** = somme des commandes `LIVREE` uniquement.
- **Coût d'achat vendu** = `Σ(prixAchat × qte)` des lignes livrées.
- **Commissions** = `Σ(commission + carburant)` des livraisons.
- **Bénéfice** = `CA - coût d'achat vendu - commissions`.
- **Taux de marge** = `bénéfice / CA × 100`.
- **Créances** = `Σ(total - montantPaye)` des commandes non annulées et non `PAYE_COMPTANT`.
- **Valeur du stock** = `Σ(prixAchat × stock)` des produits actifs.
- ⚠️ Le CA ne tient pas compte des commandes `EXPEDIEE` non encore livrées.
- ⚠️ Les achats non payés ne sont pas suivis (commentaire « simplifié » dans le code).

### 6.8 Comptabilité (OHADA)

- Écritures : `date`, `journal`, `compte`, `libelle`, `debit`, `credit`, `reference`, `validee`.
- **Balance** : uniquement les écritures `validee = true`, agrégées par compte, avec `solde = débit - crédit`.
- **Compte de résultat** : classes OHADA `6` = charges, `7` = produits ; `résultat = produits - charges`.
- **Grand livre** : écritures validées d'un compte, triées par date.
- **Écritures automatiques** prévues :
  - Vente : débit `411`, crédit `701`, débit `709` si remise.
  - Achat : débit `601`, crédit `401`.
- ❌ **Ces fonctions ne sont appelées nulle part** : la comptabilité n'est pas alimentée automatiquement par les ventes/achats.
- ⚠️ Aucun contrôle d'équilibre débit = crédit à la saisie.
- ⚠️ Pas de notion d'exercice comptable ni de lettrage.

### 6.9 Trésorerie

- Comptes (caisse, banque, mobile money) avec solde.
- Mouvement `ENCAISSEMENT` → `solde + montant` ; `DECAISSEMENT` → `solde - montant`.
- Transfert entre comptes : deux mouvements + deux mises à jour de solde, dans une transaction.
- **Situation** : `totalNet = totalDisponible + créances`.
- ⚠️ `createMouvement` et `transfert` ne vérifient pas que le compte appartient au tenant.
- ⚠️ Aucun rapprochement bancaire, aucune catégorisation, aucun solde projeté.

### 6.10 Suggestions et prévisions

| Fonction | Algorithme |
|---|---|
| Réapprovisionnement | Ventes 30 jours → ventes/jour → jours restants → priorité (`critique ≤ 7 j`, `haute ≤ 15`, `moyenne ≤ 30`) → quantité pour 45 jours |
| Commandes clients | Fréquence moyenne entre commandes ; si `jours depuis dernière > fréquence`, suggestion |
| Clients à risque | CA des 30 derniers jours < 50 % du CA des 30 jours précédents |
| Prévision de ventes | Régression linéaire simple sur les mois historiques, prévision à 3 mois, confiance décroissante, R² |
| Score client (frontend) | `CA (40) + fréquence (30) + récence (30)` → VIP ≥ 75, Actif ≥ 50, Tiède ≥ 25, Endormi |

- ⚠️ Les suggestions clients font une requête par client (N+1), ce qui ne passera pas à l'échelle.
- ⚠️ Les prévisions nécessitent au moins 2 mois de données ; sinon message explicite.

### 6.11 WhatsApp

- 6 modèles : relance, proposition, promotion, confirmation de livraison, rappel de paiement, bienvenue.
- Variables : `{prenom}`, `{entreprise}`, `{derniereCommande}`, `{produits}`, `{numCommande}`, `{montant}`, `{dateLivraison}`, `{heure}`, `{description}`, `{dateFin}`.
- Génération d'un lien `https://wa.me/<numéro>?text=<message encodé>`.
- Normalisation du téléphone ivoirien (`225` + numéro).
- Journalisation dans `AuditLog` (`action = WHATSAPP_ENVOI`).
- ⚠️ Aucun envoi automatique via l'API WhatsApp Business : l'utilisateur clique et envoie depuis WhatsApp.
- ⚠️ Aucun suivi de livraison du message (délivré/lu).

### 6.12 Objectifs

- L'écran Objectif permet de définir un objectif CA mensuel et de le comparer au réalisé.
- ❌ Le modèle `Objectif` existe mais **n'est jamais lu ni écrit** : le calcul est fait côté frontend à partir de `/commandes?limit=500`.
- ⚠️ Au-delà de 500 commandes, l'objectif est faux.

### 6.13 Numérotation

- Préfixes paramétrables : `CMD`, `PRO`, `LIV`.
- Format : `PREFIXE-001`, `PREFIXE-002`…
- ⚠️ Calcul par `count + 1` sans contrainte unique : collision possible en cas de créations simultanées ou de suppressions.

### 6.14 Notifications

- Types générés : rupture de stock, stock faible, créance en retard, client inactif.
- Génération à la demande via `POST /notifications/generer`.
- Lecture : `PATCH /notifications/:id/lue`.
- ⚠️ `marquerLue` ne filtre pas par tenant.
- ⚠️ Aucune notification automatique planifiée (cron), aucun envoi e-mail/SMS.

### 6.15 Exports

- 6 entités : clients, produits, commandes, achats, stock, écritures.
- Format CSV UTF-8 avec BOM, séparateur `;`, compatible Excel.
- Filtre date début/fin pour commandes, achats, écritures.
- Exports locaux (frontend) également disponibles pour les tableaux.

---

## 7. API HTTP

### 7.1 Conventions

- Préfixe global : `/api/v1`.
- Authentification : `Authorization: Bearer <accessToken>`.
- Refresh : `POST /auth/refresh` (cookie HttpOnly ou body).
- Pagination : `?page=1&limit=50`, réponse `{ data, meta: { page, limit, total } }` (module par module).
- Erreurs : format NestJS `{ statusCode, message, error }`.
- Validation : `ValidationPipe` global `whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`.
- Swagger : `GET /api/docs`.

### 7.2 Routes par module

> Les rôles indiqués sont ceux du décorateur `@Roles`. `JWT` signifie « authentifié ».

| Module | Méthode & route | Rôles | Notes |
|---|---|---|---|
| **auth** | `POST /auth/login` | public | email + mot de passe + `tenantId` |
| | `POST /auth/register` | public | crée un `CLIENT` (sans `clientId`) |
| | `POST /auth/refresh` | public (token) | rotation |
| | `POST /auth/logout` | JWT | révoque le refresh |
| **clients** | `GET /clients` | admin, commercial, comptable | pagination + `search` |
| | `GET /clients/:id` | + CLIENT (soi-même) | fiche + 10 commandes/paiements |
| | `GET /clients/:id/dashboard` | + CLIENT (soi-même) | KPIs client |
| | `POST /clients` | admin, commercial | `@Body() any` |
| | `PATCH /clients/:id` | admin, commercial | `@Body() any` |
| | `DELETE /clients/:id` | admin | soft delete |
| **produits** | `GET /produits` | staff + CLIENT | pagination, `search`, `categorie` |
| | `GET /produits/alertes` | staff | ruptures + faibles |
| | `GET /produits/:id` | staff + CLIENT | |
| | `POST /produits` | admin, gestion stock | |
| | `PATCH /produits/:id` | admin, gestion stock | |
| | `DELETE /produits/:id` | admin | soft delete |
| | `POST /produits/:id/stock` | admin, gestion stock, caissier | mouvement manuel |
| **commandes** | `GET /commandes` | staff + CLIENT | `page`, `limit`, `statut`, `clientId` |
| | `GET /commandes/:id` | staff + CLIENT (soi-même) | lignes + paiements + historique |
| | `POST /commandes` | admin, commercial, CLIENT | réserve le stock |
| | `PATCH /commandes/:id/statut` | admin, commercial, préparateur, livreur | transitions non validées |
| | `PATCH /commandes/:id/paiement` | admin, comptable, caissier | met à jour `montantPaye` |
| | `DELETE /commandes/:id` | admin | ne libère pas le stock |
| **fournisseurs** | CRUD `/fournisseurs` | admin, comptable, gestion stock | |
| **achats** | `GET /achats`, `GET /achats/:id` | admin, comptable, gestion stock | |
| | `POST /achats` | admin, gestion stock | incrémente le stock |
| | `DELETE /achats/:id` | admin | ne décrémente pas le stock |
| **approvisionnements** | `GET /approvisionnements/suggestions` | admin, gestion stock | groupé par fournisseur |
| | `GET /approvisionnements/commandes` | + comptable | achats auto générés |
| | `POST /approvisionnements/generer` | admin, gestion stock | crée des achats |
| **livraisons** | `GET /livraisons` | admin, commercial, préparateur, livreur | livreur = ses tournées |
| | `POST /livraisons` | admin, préparateur | passe les commandes `EXPEDIEE` |
| | `PATCH /livraisons/:id/terminer` | admin, livreur | passe les commandes `LIVREE` |
| **proformas** | `GET /proformas`, `GET /proformas/:id` | admin, commercial, comptable | pagination + recherche |
| | `POST /proformas`, `PATCH /proformas/:id` | admin, commercial | |
| | `PATCH /proformas/:id/statut` | admin, commercial | |
| | `POST /proformas/:id/convertir` | admin, commercial | crée une commande |
| | `DELETE /proformas/:id` | admin | refus si convertie |
| **rapports** | `GET /rapports/mois-disponibles` | staff | |
| | `GET /rapports/mensuel?mois=YYYY-MM` | admin, commercial, comptable | rapport complet |
| | `GET /rapports/bon-livraison/:commandeId` | staff + livreur | données d'impression |
| | `GET /rapports/feuille-tournee/:livraisonId` | staff + livreur (sa tournée) | données d'impression |
| | `GET /rapports/proposition/:clientId` | admin, commercial | produits habituels |
| **finances** | `GET /finances/dashboard` | admin, comptable (+ commercial selon route) | KPIs |
| | `GET /finances/creances` | idem | créances |
| | `GET /finances/synthese-mensuelle` | idem | par mois |
| | `GET /finances/top-clients` | idem | top 10 |
| **tresorerie** | `GET /tresorerie/comptes` | admin, comptable, caissier | |
| | `POST /tresorerie/comptes` | admin | |
| | `GET /tresorerie/mouvements` | admin, comptable, caissier | pagination |
| | `POST /tresorerie/mouvements` | admin, comptable, caissier | met à jour le solde |
| | `POST /tresorerie/transfert` | admin, comptable | deux mouvements |
| | `GET /tresorerie/situation` | admin, comptable | |
| **comptabilite** | `GET /comptabilite/ecritures` | admin, comptable | pagination |
| | `POST /comptabilite/ecritures` | admin, comptable | brouillon |
| | `PATCH /comptabilite/ecritures/:id/valider` | admin, comptable | |
| | `GET /comptabilite/balance` | admin, comptable | écritures validées |
| | `GET /comptabilite/grand-livre/:compte` | admin, comptable | |
| | `GET /comptabilite/compte-resultat` | admin, comptable | classes 6/7 |
| **suggestions** | `GET /suggestions/reapprovisionnement` | admin, gestion stock | |
| | `GET /suggestions/commandes-clients` | admin, commercial | |
| | `GET /suggestions/clients-a-risque` | admin, commercial | |
| | `GET /suggestions/prevision-ventes` | admin | régression linéaire |
| **notifications** | `GET /notifications` | admin, commercial | pagination |
| | `GET /notifications/non-lues` | staff + CLIENT | compteur |
| | `POST /notifications` | admin, commercial | |
| | `PATCH /notifications/:id/lue` | staff + CLIENT | |
| | `POST /notifications/generer` | admin | génère les alertes |
| | `GET /notifications/templates` | admin, commercial | modèles WhatsApp |
| **whatsapp** | `GET /whatsapp/modeles` | admin, commercial, comptable | 6 modèles |
| | `GET /whatsapp/clients` | idem | clients + solde |
| | `POST /whatsapp/message` | idem | génère le message + lien |
| | `POST /whatsapp/journal` | idem | journalise |
| | `GET /whatsapp/historique` | idem | 30 derniers |
| **parametres** | `GET /parametres` | staff + CLIENT | crée les défauts si absents |
| | `PATCH /parametres` | admin | liste blanche de champs |
| **utilisateurs** | `GET /utilisateurs`, `GET /utilisateurs/:id` | admin | |
| | `POST /utilisateurs` | admin | rôles validés, SUPER_ADMIN protégé |
| | `PATCH /utilisateurs/:id` | admin | auto-protection |
| | `PATCH /utilisateurs/:id/mot-de-passe` | admin | révoque les sessions |
| | `DELETE /utilisateurs/:id` | admin | soft delete |
| **exports** | `GET /exports` | admin, commercial, comptable, gestion stock | liste des entités |
| | `GET /exports/:entite` | idem | CSV |
| **sync** | `GET /sync/pull?since=` | JWT | clients, produits, commandes |
| | `POST /sync/push` | JWT | opérations offline |

---

## 8. Sécurité et multi-tenant

### 8.1 Authentification

1. `POST /auth/login` avec `email`, `password`, `tenantId`.
2. Vérification `bcrypt.compare`.
3. Access token JWT 15 min, refresh token 7 jours.
4. Refresh stocké en base (hash SHA-256 + token en clair), cookie HttpOnly `refresh_token` (`SameSite=strict`, `path=/api/v1/auth`) et renvoyé dans le body pour Android.
5. `POST /auth/refresh` : rotation (suppression de l'ancien, création du nouveau).
6. `POST /auth/logout` : suppression du refresh.
7. Frontend : access + refresh dans `localStorage`, injection `Authorization`, refresh automatique sur 401 avec verrou anti-concurrence.

### 8.2 Autorisation

- `JwtAuthGuard` : vérifie le token et recharge l'utilisateur (`actif`).
- `RolesGuard` : vérifie `@Roles(...)`.
- `OwnershipGuard` : pour les clients, compare `params.id`/`params.clientId` à `user.clientId`. **Ne couvre pas les IDs présents dans le body.**
- `TenantGuard` : vérifie `tenantId` dans params/body/query — **non appliqué globalement**.
- `TenantInterceptor` : `SET app.tenant_id = '<tenantId>'` (best effort).

### 8.3 RLS PostgreSQL

- `rls.sql` active RLS sur 15 tables et crée des politiques `tenantId = current_setting('app.tenant_id')`.
- **FORCE RLS est désactivé** : l'application se connecte en tant que propriétaire, donc les politiques ne s'appliquent pas.
- Le contexte est posé sur une connexion du pool, pas dans une transaction : une requête suivante peut hériter d'un contexte erroné.
- `setTenantContext` utilise `$executeRawUnsafe` avec interpolation de `tenantId` (valeur issue du JWT, mais pratique à risque).

### 8.4 Autres protections

- Helmet activé.
- CORS restreint aux origines configurées, credentials autorisés.
- Throttler global : 100 requêtes / minute.
- `ValidationPipe` global, mais **peu de DTO** : la plupart des contrôleurs acceptent `@Body() data: any`, donc la validation ne s'applique pas.
- Mots de passe : minimum 8 caractères à l'inscription et à la réinitialisation.
- Soft delete et révocation des refresh tokens à la désactivation/réinitialisation.

### 8.5 Constats de sécurité prioritaires

| # | Sévérité | Constat | Preuve | Impact | Correctif recommandé |
|---|---|---|---|---|---|
| S1 | 🔴 P0 | **Inscription cassée** : le frontend envoie `role`, le backend le refuse | `POST /auth/register` → `400 property role should not exist` (vérifié) | Aucun nouveau client ne peut s'inscrire | Retirer `role` du payload frontend, ou l'ignorer explicitement côté DTO |
| S2 | 🔴 P0 | **Client créé sans `clientId`** | `AuthService.register` ne renseigne pas `clientId` | Dashboard, commandes et solde vides ; commande impossible | Créer/associer un `Client` à l'inscription, ou onboarding admin |
| S3 | 🔴 P0 | **Un CLIENT peut créer une commande pour un autre client, avec un total et un statut arbitraires** | `CommandesController.create` + `CommandesService.create` (spread de `data`) | Fraude, atteinte à l'intégrité, fuite de données | DTO strict, forcer `clientId = user.clientId`, recalculer prix/total côté serveur, forcer `EN_ATTENTE_VALIDATION` |
| S4 | 🔴 P0 | **Isolation multi-tenant non garantie** | RLS `NO FORCE`, `TenantGuard` non global, écritures non filtrées (`achats`, `tresorerie`, `sync`) | Un tenant peut modifier les données d'un autre si les IDs fuient | RLS forcée + `SET LOCAL` par transaction, ou filtrage systématique par `tenantId` |
| S5 | 🔴 P1 | **Assignation de masse** | `POST/PATCH` clients, produits, fournisseurs, commandes avec `@Body() any` | Modification de champs sensibles (`caTotal`, `actif`, `role`…) | DTO `class-validator` par ressource, listes blanches |
| S6 | 🔴 P1 | **Écritures cross-tenant** | `AchatsService.create` (produits par ID), `TresorerieService.createMouvement/transfert` (compte par ID), `SyncService.applyOperation` (client/commande par ID) | Corruption de stock, de soldes, de commandes | Vérifier l'appartenance au tenant avant toute écriture |
| S7 | ⚠️ P1 | **Refresh token stocké en clair** | `RefreshToken.token` | Vol de base = vol de sessions | Ne stocker que le hash |
| S8 | ⚠️ P1 | **`JWT_REFRESH_SECRET` inutilisé** | `JwtModule` signe tout avec `JWT_SECRET` | Séparation access/refresh inexistante | Signer les refresh avec un secret distinct |
| S9 | ⚠️ P1 | **Access/refresh dans `localStorage`** | `stores/auth.js` | XSS → vol de session | Passer l'access en mémoire + refresh cookie, CSP stricte |
| S10 | ⚠️ P2 | **`marquerLue` sans filtre tenant** | `NotificationsService.marquerLue` | Modification d'une notification d'un autre tenant | `updateMany({ where: { id, tenantId } })` |
| S11 | ⚠️ P2 | **Pas de protection CSRF explicite** | Refresh en cookie | Risque limité par `SameSite=strict`, mais à documenter | Token CSRF ou double-submit |
| S12 | ⚠️ P2 | **Numérotation non atomique** | `count + 1` | Doublons de numéros | Séquence PostgreSQL ou contrainte unique + retry |
| S13 | ⚠️ P2 | **Audit partiel** | 2 actions journalisées | Pas de traçabilité des actions sensibles | Intercepteur d'audit global |
| S14 | ⚠️ P2 | **PWA : cache API partagé** | Workbox `NetworkFirst` sur `/api/v1` | Sur un poste partagé, un utilisateur peut voir la réponse d'un autre | Cache par utilisateur ou désactiver le cache des réponses authentifiées |
| S15 | ⚠️ P2 | **`$executeRawUnsafe`** | `PrismaService.setTenantContext` | Injection si `tenantId` devient contrôlable | Requête paramétrée / `SET LOCAL` |

> ⚠️ **Note importante pour la relecture** : les points S1 et S3 ont été vérifiés par lecture et, pour S1, par un appel HTTP réel. Les autres sont des constats de code à confirmer par des tests d'intrusion.

---

## 9. Frontend : routing, design system, offline

### 9.1 Table de routage

| Chemin | Nom | Écran | Rôles |
|---|---|---|---|
| `/login` | login | Connexion | public |
| `/register` | register | Inscription | public |
| `/dashboard` | dashboard | Dashboard client | CLIENT |
| `/commandes` | commandes | Commandes client | CLIENT |
| `/commandes/nouvelle` | nouvelle-commande | Nouvelle commande | CLIENT |
| `/solde` | solde | Solde client | CLIENT |
| `/profil` | profil | Profil client | CLIENT |
| `/admin` | admin-dashboard | Tableau de bord | ADMIN |
| `/admin/clients` | admin-clients | Points de vente | ADMIN, COMMERCIAL, COMPTABLE, CAISSIER |
| `/admin/produits` | admin-produits | Produits & Stock | + GESTIONNAIRE_STOCK |
| `/admin/commandes` | admin-commandes | Commandes | + PRÉPARATEUR, LIVREUR |
| `/admin/fournisseurs` | admin-fournisseurs | Fournisseurs | ADMIN, COMPTABLE, GESTIONNAIRE_STOCK |
| `/admin/achats` | admin-achats | Approvisionnements | idem |
| `/admin/commandes-fournisseur` | admin-commandes-fournisseur | Commandes fournisseur | ADMIN, GESTIONNAIRE_STOCK |
| `/admin/livraisons` | admin-livraisons | Livraisons | ADMIN, COMMERCIAL, PRÉPARATEUR, LIVREUR |
| `/admin/tournees` | admin-tournees | Mes tournées | ADMIN, PRÉPARATEUR, LIVREUR |
| `/admin/rapport` | admin-rapport | Rapport mensuel | ADMIN, COMMERCIAL, COMPTABLE |
| `/admin/bons-livraison` | admin-bons-livraison | Bons de livraison | ADMIN, COMMERCIAL, COMPTABLE, PRÉPARATEUR, LIVREUR |
| `/admin/proformas` | admin-proformas | Factures proforma | ADMIN, COMMERCIAL |
| `/admin/proposition` | admin-proposition | Proposition commerciale | ADMIN, COMMERCIAL |
| `/admin/whatsapp` | admin-whatsapp | WhatsApp clients | ADMIN, COMMERCIAL, COMPTABLE |
| `/admin/finances` | admin-finances | Finances | ADMIN, COMPTABLE |
| `/admin/tresorerie` | admin-tresorerie | Trésorerie | ADMIN, COMPTABLE, CAISSIER |
| `/admin/comptabilite` | admin-comptabilite | Comptabilité | ADMIN, COMPTABLE |
| `/admin/ecritures` | admin-ecritures | Écritures | ADMIN, COMPTABLE |
| `/admin/grand-livre` | admin-grand-livre | Grand livre | ADMIN, COMPTABLE |
| `/admin/bilan` | admin-bilan | Bilan | ADMIN, COMPTABLE |
| `/admin/alertes` | admin-alertes | Alertes | ADMIN, GESTIONNAIRE_STOCK |
| `/admin/notifications` | admin-notifications | Notifications | ADMIN, COMMERCIAL |
| `/admin/suggestions` | admin-suggestions | Suggestions | ADMIN |
| `/admin/recherche` | admin-recherche | Recherche | ADMIN |
| `/admin/score-clients` | admin-score-clients | Score clients | ADMIN, COMMERCIAL |
| `/admin/prevision-stock` | admin-prevision-stock | Prévision stock | ADMIN |
| `/admin/objectif` | admin-objectif | Objectif CA | ADMIN |
| `/admin/relances` | admin-relances | Relances | ADMIN, COMMERCIAL |
| `/admin/exports` | admin-exports | Exports | ADMIN, COMMERCIAL, COMPTABLE, GESTIONNAIRE_STOCK |
| `/admin/utilisateurs` | admin-utilisateurs | Utilisateurs | ADMIN |
| `/admin/parametres` | admin-parametres | Paramètres | tous les rôles staff |

**Garde de navigation** : redirige vers `/login` si non authentifié, vers la page d'accueil du rôle si le rôle n'est pas autorisé.

### 9.2 Layouts

**AdminLayout**

- Sidebar fixe, repliable, sections : Principal, Logistique, Documents, Finance, Outils, Pilotage, Système.
- Tiroir mobile avec overlay.
- Topbar : bouton menu, bouton repli, titre de page, recherche globale, date, notifications, profil, bascule de thème.
- Menus déroulants notifications et profil.
- Fil d'Ariane.

**ClientLayout**

- Sidebar : Tableau de bord, Mes commandes, Nouvelle commande, Mon solde, Mon profil.
- Topbar avec bascule de thème.
- Même langage visuel.

### 9.3 Design system

- **Tokens** : couleurs sémantiques (`--c-bg`, `--c-surface`, `--c-text`, `--c-accent`, `--c-success`, `--c-danger`, `--c-warning`, `--c-info`), rayons, espacements, ombres, transitions, z-index.
- **Surfaces en verre** : `rgba(255,255,255,.09)`, bordure `rgba(255,255,255,.16)`, `backdrop-filter: blur(22px)`, reflet inset, ombre profonde.
- **Repli sans `backdrop-filter`** : surfaces `rgba(20,30,100,.88)`.
- **Boutons** : primaire (dégradé bleu), succès (vert), danger (rouge), avertissement (or), fantôme (verre), info.
- **Tableaux** : en-tête translucide, lignes séparées par `rgba(255,255,255,.08)`, tri par colonne.
- **Formulaires** : `color-scheme: dark`, champs 40–46 px, focus visible, options de `select` lisibles.
- **Modales** : overlay `rgba(6,10,45,.55)` + blur 8 px, panneau en verre fort sans blur imbriqué.
- **Toasts** et **ConfirmDialog** globaux.
- **Impression** : `@media print` conserve fond blanc, texte noir, pas de verre.
- **Zones papier** : classe `paper-doc` sur les aperçus in-page (BL, proforma, proposition, tournée) pour rester blanches.
- **Accessibilité** : `:focus-visible`, `prefers-reduced-motion`, labels, `aria-current`, `aria-label`.

### 9.4 État et services

- `stores/auth.js` : `user`, `accessToken`, `refreshToken`, `isAuthenticated`, `isClient`, `isAdmin`, `isStaff`, `homePath`, `login`, `register`, `logout`.
- `services/api.js` : axios, base URL `VITE_API_URL`, `withCredentials`, injection du token, refresh automatique.
- `composables/useToast.js`, `useConfirm.js`, `useTableSort.js`, `useSync.js`.
- `utils/calculs.js` : moteur métier (testé).
- `utils/documents.js` : impression via `window.open`.
- `utils/exports.js` : CSV local et téléchargement API.
- `utils/a11y.js` : association automatique labels/champs.

### 9.5 PWA et hors-ligne

- Manifest : nom, icônes 192/512, `display: standalone`, `theme_color` bleu nuit.
- Service Worker : précache des assets, `navigateFallback` vers `index.html`, exclusion `/api/`.
- Cache API : `NetworkFirst`, 100 entrées, 24 h, timeout 5 s.
- IndexedDB (Dexie) : `clients`, `produits`, `commandes`, `syncQueue`, `syncMeta`.
- `useSync` : push des opérations en attente avec retry exponentiel (0, 5, 15, 30, 60 s), pull depuis `lastSync`, synchronisation toutes les 5 minutes et au retour en ligne.
- `OfflineIndicator` : pastille « Hors ligne » / « Synchronisation… » / « N opérations en attente ».
- ⚠️ Le cache API ne cible que les URL `https://…/api/v1/…` : en développement HTTP, il ne s'active pas.
- ⚠️ Aucune résolution de conflit : le dernier push écrase.
- ⚠️ Le pull ne couvre que clients, produits, commandes.

---

## 10. Écrans, menu par menu

### 10.1 Authentification

| Écran | Contenu | Actions | Limites |
|---|---|---|---|
| **Connexion** (`/login`) | Logo, titre, email, mot de passe, onglets Connexion/Inscription, erreur, spinner | `POST /auth/login`, redirection selon rôle | `tenantId` **codé en dur** (`a5ad29c1-…`) : mono-tenant de fait |
| **Inscription** (`/register`) | Prénom, nom, email, mot de passe (min. 8), onglets | `POST /auth/register` | 🔴 envoie `role` → 400 ; crée un utilisateur sans `clientId` |

### 10.2 Administration — section « Principal »

| Menu | Ce qu'il fait | API | Limites / améliorations |
|---|---|---|---|
| **Tableau de bord** | 4 KPIs (clients, produits, commandes, alertes), santé, actions rapides, résumé, 5 dernières commandes, mini-graphe | `clients?limit=1`, `produits?limit=1`, `commandes?limit=1`, `produits/alertes`, `commandes?limit=5` | Graphe « semaine » calculé sur 5 commandes seulement ; pas de période ; pas de CA |
| **Points de vente** | Liste, recherche, tri, pagination, export, création/édition/suppression | `/clients` | Pas de fiche latérale, pas de filtres type/quartier, pas de détection de doublons, `confirm()` natif |
| **Produits & Stock** | Catalogue, recherche, tri, alertes, export, CRUD, ajustement stock ± | `/produits`, `/produits/alertes`, `/produits/:id/stock` | Pas de filtre catégorie/rupture, pas d'import CSV, pas d'historique de mouvements affiché |
| **Commandes** | Liste, recherche, tri, pagination, export, validation, livraison, annulation | `/commandes`, `PATCH /commandes/:id/statut` | Pas de filtres statut/période, pas de détail, pas de motif d'annulation, transitions non contrôlées |

### 10.3 Administration — section « Logistique »

| Menu | Ce qu'il fait | API | Limites |
|---|---|---|---|
| **Fournisseurs** | Liste, recherche, tri, pagination, export, CRUD | `/fournisseurs` | Pas de fiche, pas d'encours, pas d'historique d'achats |
| **Approvisionnements** | Saisie d'achats multi-lignes, liste, suppression | `/achats`, `/produits` | Pas de détail, pas de réception, suppression ne décrémente pas le stock |
| **Commandes fournisseur** | Suggestions groupées par fournisseur, génération d'achats, historique | `/approvisionnements/*` | Pas de sélection/ajustement avant génération, pas de PDF, pas de suivi de réception |
| **Livraisons** | Création de tournée, assignation livreur, clôture | `/livraisons`, `/commandes` | Pas de créneau, zone, preuve de livraison, frais |
| **Mes tournées** | Liste des tournées, aperçu de feuille, clôture, impression | `/livraisons`, `/rapports/feuille-tournee/:id` | Pas de vue mobile par arrêt, pas de statut par commande, pas de hors-ligne dédié |

### 10.4 Administration — section « Documents »

| Menu | Ce qu'il fait | API | Limites |
|---|---|---|---|
| **Rapport mensuel** | Sélection du mois, synthèse, top clients/produits, évolution 6 mois, impression | `/rapports/*` | Pas de comparaison N-1, pas d'export Excel |
| **Bons de livraison** | Sélection d'une commande, aperçu, impression | `/rapports/bon-livraison/:id` | Impression unitaire, pas de lot |
| **Factures proforma** | CRUD, lignes, remise, statut, conversion en commande, aperçu, impression | `/proformas` | Pas de relance automatique, pas d'expiration automatique |
| **Proposition commerciale** | Sélection client, produits habituels, remise, WhatsApp, aperçu, impression | `/rapports/proposition/:clientId`, `/clients/:id/dashboard` | Pas de sélection produit manuelle avancée, pas d'historique |
| **WhatsApp clients** | Modèles, génération de message, lien `wa.me`, historique | `/whatsapp/*` | Pas d'envoi automatique, pas de suivi de lecture |

### 10.5 Administration — section « Finance »

| Menu | Ce qu'il fait | API | Limites |
|---|---|---|---|
| **Finances** | KPIs CA/bénéfice/coût/commissions, synthèse mensuelle, créances, top clients | `/finances/*` | Pas de période, pas de graphique, pas de balance âgée |
| **Trésorerie** | Comptes, mouvements, situation, transferts | `/tresorerie/*` | Pas de rapprochement, pas de catégories, pas de projection |
| **Comptabilité** | Balance, compte de résultat | `/comptabilite/balance`, `/compte-resultat` | Pas d'exercice, pas de drill-down |
| **Écritures** | Liste, création, validation | `/comptabilite/ecritures` | Pas de contrôle d'équilibre, pas de pièces jointes |
| **Grand livre** | Écritures d'un compte | `/comptabilite/grand-livre/:compte` | Pas de période, pas de solde progressif |
| **Bilan** | Actif/passif simplifié | `/comptabilite/balance` | Pas de comparaison N-1, pas de contrôle d'équilibre |

### 10.6 Administration — section « Outils »

| Menu | Ce qu'il fait | API | Limites |
|---|---|---|---|
| **Alertes** | Ruptures, stocks faibles, créances | `/produits/alertes`, `/finances/creances` | Pas d'acquittement, pas de seuils éditables |
| **Notifications** | Liste, génération, marquage lu | `/notifications` | Pas de « tout marquer lu », pas de préférences |
| **Suggestions** | Réappro, commandes clients, clients à risque, prévision | `/suggestions/*` | Pas d'action directe (créer la commande, relancer) |
| **Recherche** | Recherche globale clients/produits/commandes/achats | `/clients`, `/produits`, `/commandes`, `/achats` | Pas de surlignage, pas de filtre par type, pas de `Ctrl+K` |
| **Exports** | Téléchargement CSV par entité et période | `/exports` | Pas de choix de colonnes, pas d'Excel/PDF |

### 10.7 Administration — section « Pilotage »

| Menu | Ce qu'il fait | API | Limites |
|---|---|---|---|
| **Score Clients** | Segmentation VIP/Actif/Tiède/Endormi/Nouveau | `/clients?limit=200` | Calcul frontend, pas d'explication du score, pas d'action |
| **Prévision Stock** | Jours avant rupture, priorité, quantité recommandée | `/produits?limit=200`, `/commandes?limit=200` | Calcul frontend, pas d'horizon configurable |
| **Objectif CA** | Définition d'un objectif mensuel, réalisé, progression | `/commandes?limit=500` | Modèle `Objectif` inutilisé, calcul frontend limité à 500 commandes |
| **Relances** | Clients jamais commandés / inactifs 15+ jours, export, WhatsApp | `/clients?limit=200` | Pas de suivi de relance, pas d'envoi groupé |

### 10.8 Administration — section « Système »

| Menu | Ce qu'il fait | API | Limites |
|---|---|---|---|
| **Utilisateurs** | Liste, recherche, filtre rôle, création, édition, reset mot de passe, désactivation | `/utilisateurs` | Pas de matrice de permissions, pas de journal d'activité |
| **Paramètres** | Identité, coordonnées, RCCM, devise, TVA, logo, conditions, mentions, préfixes | `/parametres` | Pas d'aperçu document, pas de validation avancée |

### 10.9 Espace client

| Écran | Contenu | API | Limites |
|---|---|---|---|
| **Tableau de bord** | Total achats, CA livré, créances, commandes, produits fréquents, dernières commandes | `/clients/:id/dashboard` | Vide si `clientId` absent |
| **Mes commandes** | Liste des commandes du client | `/commandes?clientId=…` | Pas de détail, pas de réachat, pas de réclamation |
| **Nouvelle commande** | Catalogue, recherche, panier, quantités, total, notes | `/produits`, `POST /commandes` | Le client envoie prix/total/statut (voir S3) ; échec si pas de `clientId` |
| **Mon solde** | Total achats, paiements, encours | `/clients/:id/dashboard` | Pas de relevé détaillé, pas d'échéances |
| **Mon profil** | Informations du compte | — | Pas de changement de mot de passe |

---

## 11. Documents imprimés et exports

### 11.1 Documents imprimés

Tous passent par `window.open` + CSS autonome (fond blanc, format A4, impression navigateur → PDF) :

| Document | Écran source | Données |
|---|---|---|
| Rapport mensuel | `RapportView` | KPIs, top clients/produits, évolution, créances, stock |
| Bon de livraison | `BonsLivraisonView` | Commande, client, lignes, livraison, entreprise |
| Facture proforma | `ProformasView` | Proforma, client, lignes, remise, validité |
| Proposition commerciale | `PropositionView` | Client, produits habituels, remise, conditions |
| Feuille de tournée | `TourneesView` | Livraison, livreur, commandes, montant à encaisser, colis |

- Les aperçus in-page équivalents portent la classe `paper-doc` et restent blancs.
- Les fenêtres d'impression ne sont **pas** affectées par le thème sombre.

### 11.2 Exports CSV

- API : 6 entités, séparateur `;`, BOM UTF-8, filtre date.
- Frontend : export local de n'importe quel tableau via `exporterLignesCSV`.
- ⚠️ Deux conventions coexistent (virgule côté frontend local, point-virgule côté API).

---

## 12. Tests, build et qualité

### 12.1 Commandes

```bash
# Frontend
cd frontend
npm install
npm run dev        # http://localhost:5173
npm run build
npm test           # 35 tests

# Backend
cd backend
npm install
npx prisma generate
npx prisma db push        # ou prisma migrate deploy
npx ts-node prisma/seed.ts
npm run start:dev         # http://localhost:3000
npm test                  # 1 test unitaire
npx jest --config ./test/jest-e2e.json --runInBand   # 40 e2e
```

### 12.2 Couverture

| Zone | Couverture |
|---|---|
| Calculs métier frontend | ✅ 35 tests (TVA, marges, totaux, soldes, créances, stock, KPIs, prévisions, score) |
| Auth backend | ✅ e2e |
| Clients / isolation | ✅ e2e |
| Comptabilité | ✅ e2e |
| Phases 1 et 2 | ✅ e2e |
| Composants Vue | ❌ aucun test |
| Contrôleurs backend | ⚠️ 1 test unitaire |
| Sécurité (IDOR, mass assignment) | ❌ non testé |
| Parcours navigateur | ❌ pas de Playwright/Cypress |

### 12.3 Qualité

- ✅ Build frontend récent réussi.
- ✅ Tests frontend 35/35.
- ✅ 0 erreur console sur les routes admin/client lors des vérifications manuelles.
- ⚠️ Pas de lint frontend configuré.
- ⚠️ Migration Prisma unique (`init`) alors que le schéma a évolué : risque d'écart entre `db push` et `migrate deploy`.
- ⚠️ Dépendances installées non utilisées (`chart.js`, `vue-chartjs`, `date-fns`, Redis).
- ⚠️ Aucun monitoring, aucune alerte d'erreur, aucun log structuré exploité.

---

## 13. État d'avancement

| Lot / phase | Statut | Contenu |
|---|---|---|
| Lot 1 — Fondations et sécurité | ✅ | PRD, TRD, auth JWT, RBAC, guards |
| Lot 2 — Backend et données | ✅ | 20 modules, ~95 endpoints, 24 modèles, Docker |
| Lot 3 — Espace client | ✅ | Login, register, dashboard, commandes, nouvelle commande, solde, profil |
| Lot 4 — Gestion commerciale | ✅ | Recherche, score RFM, prévision stock, objectif, relances, notifications |
| Lot 5 — Finance et comptabilité | ✅ | Finances, trésorerie, comptabilité OHADA |
| Lot 6 — PWA et applications | ✅ | PWA, Workbox, offline, sync, indicateurs, APK |
| Lot 7 — Intelligence et automatisation | ✅ | Suggestions réappro, commandes clients, clients à risque |
| Lot 8 — Stabilisation et production | ✅ | Swagger, tests e2e, guide déploiement, sécurité |
| Phase 1 — Documents & administration | ✅ | Utilisateurs, paramètres, rapport, BL, proformas |
| Phase 2 — Fonctions historiques | ✅ | WhatsApp, commandes fournisseur, tournées, proposition, exports |
| Refonte UI/UX | ✅ (phases 1.5–5) | Thème, layouts, tableaux, formulaires, auth |
| Phases 6/7 — QA finale | ⚠️ en cours | Parcours complets, accessibilité, responsive, captures |

**Ce qui reste explicitement à faire** (d'après le rapport interne) :

- Finaliser la QA des parcours complets.
- Migrer les derniers tableaux vers le composant unifié.
- Compléter la validation inline.
- Finaliser l'espace client.
- Produire les captures finales.

---

## 14. Dettes techniques et risques

### 14.1 Priorité P0 — bloquant pour un pilote

| # | Sujet | Détail | Effort |
|---|---|---|---|
| P0-1 | Inscription cassée | Champ `role` refusé (400) | XS |
| P0-2 | Inscription sans `clientId` | Espace client inutilisable | S |
| P0-3 | Commande client non sécurisée | `clientId`, `total`, `statut` contrôlés par le client | M |
| P0-4 | Isolation multi-tenant | RLS non forcée + écritures non filtrées | L |
| P0-5 | `tenantId` codé en dur | Login/register mono-tenant | S |

### 14.2 Priorité P1 — avant mise en production

| # | Sujet | Détail | Effort |
|---|---|---|---|
| P1-1 | DTO de validation | Remplacer les `@Body() any` | M |
| P1-2 | Cohérence stock | Suppression d'achat/commande, doubles annulations | M |
| P1-3 | Numérotation atomique | Contrainte unique + séquence | S |
| P1-4 | Comptabilité automatique | Brancher `enregistrerVente`/`enregistrerAchat` | M |
| P1-5 | Paiements | Créer un endpoint `Paiement`, ne plus écraser `montantPaye` | M |
| P1-6 | Refresh tokens | Hash uniquement, secret distinct | S |
| P1-7 | Pagination serveur | Remplacer les `limit=200/500` + filtres mémoire | M |
| P1-8 | Performance suggestions | Supprimer les N+1 | M |
| P1-9 | PWA cache | Éviter le cache partagé entre utilisateurs | S |

### 14.3 Priorité P2 — qualité et produit

| # | Sujet | Détail |
|---|---|---|
| P2-1 | Fiche client/fournisseur latérale | Vue 360° (CA, encours, historique) |
| P2-2 | Détail commande + timeline | Drawer, historique, motif d'annulation |
| P2-3 | Filtres période/statut | Sur commandes, finances, livraisons |
| P2-4 | Preuve de livraison | Signature/photo, statut par arrêt, hors-ligne livreur |
| P2-5 | Réception des achats | Workflow commande fournisseur → réception → stock |
| P2-6 | Objectifs persistés | Utiliser le modèle `Objectif` |
| P2-7 | Notifications planifiées | Cron + e-mail/SMS |
| P2-8 | Recherche globale `Ctrl+K` | Résultats groupés et surlignés |
| P2-9 | Exports avancés | Colonnes, Excel, PDF |
| P2-10 | Accessibilité | Audit clavier/lecteur d'écran |
| P2-11 | Tests composants et e2e navigateur | Playwright/Cypress |
| P2-12 | Observabilité | Logs, erreurs, métriques |

### 14.4 Risques produit

1. **Confiance dans les chiffres** : si le stock ou le CA est faux (suppressions, réservations), les décisions de réassort et les marges le seront aussi.
2. **Adoption** : l'interface est dense (31 menus) ; sans rôles bien formés, les utilisateurs se perdront.
3. **Multi-tenant** : tant que le `tenantId` est codé en dur, la plateforme n'est pas réellement SaaS.
4. **Concurrence** : les outils de gestion B2B existants (Odoo, Sage, ERP locaux) ont une longueur d'avance sur la comptabilité et la logistique.
5. **Dépendance à WhatsApp manuel** : pas d'API officielle, donc pas de garantie d'envoi ni de suivi.

### 14.5 Risques techniques

1. Absence de tests d'intégration frontend/backend.
2. Absence de stratégie de migration de base (une seule migration).
3. Absence de gestion de la concurrence (stock, numéros, paiements).
4. Absence de sauvegarde/restauration documentée (un dump est présent, pas de procédure).
5. Absence de CSP, de WAF, de rate limiting par utilisateur.
6. Dépendance à une seule instance PostgreSQL, sans réplication.

---

## 15. Questions posées à l'IA relectrice

1. **Architecture** : ce découpage Vue/NestJS/PostgreSQL est-il adapté à une entreprise de distribution de 10 à 100 utilisateurs, ou faut-il envisager un monolithe plus simple / un ERP existant ?
2. **Sécurité** : quelles corrections prioriser entre l'isolation multi-tenant, les DTO et la sécurisation de la création de commande ? Y a-t-il des risques que nous n'avons pas vus ?
3. **Modèle de données** : le stock réservé + mouvements est-il suffisant, ou faut-il un journal d'inventaire avec coût moyen pondéré ?
4. **Comptabilité** : vaut-il mieux automatiser les écritures depuis les ventes/achats, ou garder une saisie manuelle assistée ? Quel niveau de conformité OHADA viser ?
5. **Produit** : les 31 menus sont-ils un atout (couverture) ou un frein (complexité) ? Comment simplifier sans perdre de fonctionnalités ?
6. **UX** : quelles 5 améliorations auraient le plus d'impact sur l'adoption quotidienne (caisse, commercial, livreur) ?
7. **Hors-ligne** : la stratégie PWA + Dexie + sync est-elle réaliste pour des livreurs, ou faut-il une application mobile native dédiée ?
8. **Business** : quel modèle de prix (abonnement par utilisateur, par tenant, commission) serait cohérent avec ce produit ?
9. **Priorisation** : dans quel ordre traiter les P0/P1/P2 pour un pilote de 3 mois ?
10. **Risques cachés** : quels scénarios de fraude, d'erreur ou de perte de données ce document ne met-il pas assez en évidence ?

---

## 16. Annexes

### 16.1 Démarrage rapide

```bash
# 1. Base de données
docker compose up -d postgres

# 2. Backend
cd backend
cp .env.example .env
npm install
npx prisma generate
npx prisma db push
npx ts-node prisma/seed.ts
npm run start:dev

# 3. Frontend
cd frontend
npm install
npm run dev
```

### 16.2 Comptes de démonstration

| Rôle | Email | Mot de passe |
|---|---|---|
| ADMIN | `admin@chams.ci` | `Admin123!` |
| CLIENT | `client@test.ci` | `Client123!` |

Tenant de démonstration : `a5ad29c1-70e3-4cd8-b543-fe057b5ce9ec` (codé en dur dans le frontend).

### 16.3 Variables d'environnement

```env
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://chams:chams@localhost:5432/chams
JWT_SECRET=change-me-in-production
JWT_REFRESH_SECRET=change-me-in-production
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
CORS_ORIGINS=http://localhost:5173
VITE_API_URL=http://localhost:3000/api/v1
```

### 16.4 Glossaire

| Terme | Définition |
|---|---|
| **Tenant** | Entreprise cliente de la plateforme |
| **Point de vente** | Client B2B (pharmacie, boutique…) |
| **Commande** | Achat d'un point de vente auprès de Chams |
| **Achat** | Approvisionnement de Chams auprès d'un fournisseur |
| **Proforma** | Devis / facture provisoire |
| **BL** | Bon de livraison |
| **Stock réservé** | Quantité engagée par une commande non livrée |
| **Créance** | Montant restant dû par un client |
| **RLS** | Row-Level Security PostgreSQL |
| **PWA** | Progressive Web App |
| **OHADA** | Organisation pour l'harmonisation en Afrique du droit des affaires |

### 16.5 Fichiers clés (pour un développeur qui reprendrait le projet)

| Domaine | Fichier |
|---|---|
| Schéma de données | `backend/prisma/schema.prisma` |
| Règles de calcul | `frontend/src/utils/calculs.js` |
| Commandes (stock) | `backend/src/modules/commandes/commandes.service.ts` |
| Livraisons | `backend/src/modules/livraisons/livraisons.service.ts` |
| Proformas | `backend/src/modules/proformas/proformas.service.ts` |
| Finances | `backend/src/modules/finances/finances.service.ts` |
| Comptabilité | `backend/src/modules/comptabilite/comptabilite.service.ts` |
| Suggestions | `backend/src/modules/suggestions/suggestions.service.ts` |
| Rapports/impression | `backend/src/modules/rapports/rapports.service.ts` |
| Auth | `backend/src/modules/auth/auth.service.ts` |
| Routage | `frontend/src/router/index.js` |
| Layout admin | `frontend/src/layouts/AdminLayout.vue` |
| Thème | `frontend/src/styles/tokens.css`, `original.css`, `style.css` |
| PWA | `frontend/vite.config.js` |
| Offline | `frontend/src/offline/db.js`, `composables/useSync.js` |

### 16.6 Ce que ce document ne couvre pas

- Les données réelles des clients (non incluses).
- Les secrets et configurations de production.
- L'historique Git détaillé et les décisions de sprint.
- Les captures d'écran (présentes dans `docs/captures/` mais non intégrées ici).
- Les aspects juridiques (contrats, conformité RGPD/loi ivoirienne).

---

*Fin du dossier. Pour un avis utile, l'IA relectrice est invitée à répondre aux 10 questions du §15 et à proposer un ordre de priorisation différent s'il le juge nécessaire.*
