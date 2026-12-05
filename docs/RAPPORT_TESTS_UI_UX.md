# RAPPORT DE TESTS UI/UX — PHASE 2

**Date :** 3 décembre 2026
**Périmètre :** hotfix P0 + Design System (Phase 2)
**Environnement :** Windows, Node 24.19, frontend Vite 5173, backend NestJS 3000, PostgreSQL 16
**Navigateur de contrôle :** Chromium intégré (viewport 1000 × 700)

---

## 1. Synthèse

| Famille | Résultat |
|---|---|
| Build frontend | ✅ |
| Tests unitaires frontend | ✅ 35 / 35 |
| Tests unitaires backend | ✅ 1 / 1 |
| Tests e2e backend | ✅ 40 / 40 |
| Vérifications runtime (tokens, layout, composants) | ✅ |
| Mode sombre | ✅ |
| Responsive 390 / 768 / 1000 px | ✅ |
| Emojis d'interface | ✅ 0 |
| Parcours client | ✅ |
| Accessibilité de base | ✅ (contraste, focus, labels, clavier) |

---

## 2. Tests automatisés

### 2.1 Build frontend

```bash
cd frontend
npm run build
```

Résultat : **✓ built in 1,88 s**, 136 modules, PWA **57 entrées** précachées (985,75 Kio).

### 2.2 Tests unitaires frontend

```bash
cd frontend
npm test
```

Résultat : **1 fichier, 35 tests / 35 passés**, durée 3,05 s.

### 2.3 Tests unitaires backend

```bash
cd backend
npm test
```

Résultat : **1 suite, 1 test / 1 passé**.

### 2.4 Tests e2e backend

```bash
cd backend
npx jest --config ./test/jest-e2e.json --runInBand
```

Résultat : **6 suites, 40 tests / 40 passés**, durée 29,6 s.

> **Remarque environnementale :** un premier lancement en parallèle a échoué avec
> `PrismaClientInitializationError: Too many database connections opened`.
> Les connexions inactives ont été libérées (`pg_terminate_backend`), puis la suite
> a été relancée en série (`--runInBand`) avec succès. Ce n'est pas une régression
> applicative : PostgreSQL avait atteint sa limite de connexions après les
> lancements répétés de Jest et du serveur de développement.

---

## 3. Vérifications runtime

### 3.1 Tokens et layout

| Contrôle | Valeur attendue | Valeur mesurée | Statut |
|---|---|---|---|
| `--c-navy` | `#123B70` | `#123B70` | ✅ |
| `--c-blue` | `#1D5FA7` | `#1D5FA7` | ✅ |
| `--c-orange` | `#F28C18` | `#F28C18` | ✅ |
| `--c-bg` | `#F3F6FA` | `#F3F6FA` | ✅ |
| Largeur `#app` | 100 % viewport | 1000 / 1000 px | ✅ |
| Sidebar | 250 px | 250 px | ✅ |
| Topbar desktop | 64 px | 64 px | ✅ |
| Topbar mobile | 56 px | 56 px | ✅ |
| `#menu-toggle` desktop | masqué | `none` | ✅ |
| `#menu-toggle` mobile | visible | `flex` | ✅ |
| Champ de saisie | 42 px | 42 px | ✅ |
| Bordure de champ | `#CBD5E1` | `#CBD5E1` | ✅ |
| En-tête de tableau | fond `#EAF2FC`, texte `#123B70` | conforme | ✅ |
| Item actif sidebar | bleu + indicateur orange | conforme | ✅ |
| Bouton principal | orange, texte navy | `rgb(242,140,24)` / `rgb(10,36,68)` | ✅ |
| Bouton succès | vert plein | `rgb(14,122,78)` / blanc | ✅ |

### 3.2 Contraste

| Combinaison | Ratio | Usage | Statut |
|---|---|---|---|
| `#1D5FA7` sur blanc | 6,47:1 | Liens, actions info | ✅ |
| `#0E7A4E` sur `#E7F6EF` | ≥ 5:1 | Badge succès | ✅ |
| `#C23838` sur `#FDECEC` | ≥ 5:1 | Badge erreur | ✅ |
| `#8A5A0B` sur `#FDF3E3` | ≥ 5:1 | Badge attention | ✅ |
| `#0A2444` sur `#F28C18` | 6,33:1 | Bouton principal | ✅ |
| `#64748B` sur blanc | 4,76:1 | Texte secondaire | ✅ |
| `#94A3B8` sur blanc | 2,56:1 | Placeholder uniquement | ⚠️ acceptable en placeholder, à surveiller |

### 3.3 Icônes et emojis

| Page | Emojis | Icônes SVG | SVG cassés |
|---|---:|---:|---:|
| Dashboard admin | 0 | 52 | 0 |
| Clients | 0 | 50 | 0 |
| Produits | 0 | 321 | 0 |
| Commandes | 0 | 40 | 0 |
| Paramètres | 0 | 40 | 0 |
| Grand livre | 0 | 35 | 0 |
| Proformas | 0 | 46 | 0 |
| Finances | 0 | 41 | 0 |
| Utilisateurs | 0 | 46 | 0 |
| Dashboard client | 0 | 15 | 0 |
| Nouvelle commande | 0 | 11 | 0 |

---

## 4. Mode sombre

Bascule via `localStorage.theme = "dark"` + `data-theme="dark"`.

| Contrôle | Valeur mesurée |
|---|---|
| `--c-bg` | `#0F172A` |
| `--c-surface` | `#16233A` |
| `--c-text` | `#E6EDF7` |
| `--c-border` | `#2A3B55` |
| Fond de page | `rgb(15, 23, 42)` |
| Cartes | `rgb(22, 35, 58)` |
| Champs | `rgb(22, 35, 58)` |
| Bouton succès | `rgb(127, 227, 180)` / texte sombre |
| Lisibilité | ✅ |

Capture : `docs/captures/apres-phase2/10-dark-dashboard.jpg`.

---

## 5. Responsive

Mesures réalisées dans des iframes de largeur contrainte (même origine, media queries réelles).

| Viewport | Débordement de page | Sidebar | Toggle | Topbar | KPI | Tableau |
|---|---|---|---|---|---|---|
| 390 px | ❌ aucun (`scrollWidth = 390`) | tiroir hors écran | visible | 56 px | 1 colonne | défilement interne |
| 768 px | ❌ aucun (`scrollWidth = 768`) | tiroir hors écran | visible | 56 px | 2 colonnes | défilement interne |
| 1000 px | ❌ aucun (`scrollWidth = 1000`) | fixe 250 px | masqué | 64 px | 4 colonnes | défilement interne |

### Tiroir mobile

- ouverture au clic sur le bouton menu : classe `sidebar-open`, translation à 0 ;
- overlay affiché (`display: block`) ;
- fermeture au clic sur l'overlay : classe retirée, overlay masqué ;
- transition `180 ms`.

Captures :

- `docs/captures/apres-phase2/13-responsive-mobile-drawer.jpg`
- `docs/captures/apres-phase2/14-responsive-mobile-tablette.jpg`

---

## 6. Parcours fonctionnels contrôlés

### 6.1 Administration

Pages ouvertes et contrôlées : dashboard, clients, produits, commandes, paramètres, grand livre, proformas, finances, utilisateurs.

- chargement des données réel ;
- boutons visibles et contrastés ;
- modales : fermeture par bouton libellé ;
- aucun emoji ;
- aucune erreur console.

### 6.2 Client

| Étape | Résultat |
|---|---|
| Connexion `client@test.ci` | ✅ redirection `/dashboard` |
| `clientId` présent dans l'utilisateur | ✅ `8ea3ee22-…` |
| Dashboard client | ✅ KPI et tableaux chargés |
| Nouvelle commande | ✅ catalogue affiché |
| Erreurs console | ✅ aucune |

> Le correctif `clientId` (backend) était indispensable : sans lui, le dashboard
> client et les commandes restaient vides.

---

## 7. Accessibilité de base

| Contrôle | Résultat |
|---|---|
| `lang="fr"` | ✅ |
| Titre de page | ✅ « CHAMS ENTREPRISE GROUPS — Gestion » |
| Focus visible | ✅ anneau bleu sur boutons/champs |
| Labels associés | ✅ `BaseInput` / `BaseSelect` |
| Champs obligatoires | ✅ `required` + astérisque |
| Erreurs explicites | ✅ texte + `aria-describedby` |
| `aria-current="page"` | ✅ sidebar |
| Boutons icône | ✅ `aria-label` (fermeture, suppression) |
| Icônes décoratives | ✅ `aria-hidden` |
| Information par couleur seule | ✅ libellé + icône |
| Zones tactiles | ✅ 42 px minimum |
| Navigation clavier | ✅ sidebar, topbar, modales, pagination |

---

## 8. Captures

Dossier : `docs/captures/apres-phase2/`

1. `01-admin-dashboard.jpg`
2. `02-clients.jpg`
3. `03-produits.jpg`
4. `04-commandes.jpg`
5. `05-parametres.jpg`
6. `06-grand-livre.jpg`
7. `07-proformas.jpg`
8. `08-finances.jpg`
9. `09-utilisateurs.jpg`
10. `10-dark-dashboard.jpg`
11. `11-client-dashboard.jpg`
12. `12-client-nouvelle-commande.jpg`
13. `13-responsive-mobile-drawer.jpg`
14. `14-responsive-mobile-tablette.jpg`

---

## 9. Limites connues

| Point | Phase prévue |
|---|---|
| Tableaux larges : colonnes d'actions rognées à 1000 px, défilement interne | Phase 4 |
| Barre d'outils tableau non unifiée (recherche/filtres/tri/export) | Phase 4 |
| `alert()` / `confirm()` natifs encore présents (18 occurrences) | Phase 5 |
| Quelques styles inline et HEX résiduels dans les vues | Phase 4/5 |
| Sidebar non repliable, infobulles absentes | Phase 3 |
| Topbar sans notifications/profil/entreprise | Phase 3 |
| QA sur appareils physiques non réalisée | Phase 7 |
| Placeholder `#94A3B8` sous le seuil de contraste texte | À ajuster si utilisé comme information |

---

## 10. Conclusion

La Phase 2 est **validée techniquement** : build, tests unitaires et e2e au vert, tokens appliqués, mode sombre fonctionnel, responsive sans débordement de page, tiroir mobile opérationnel, emojis d'interface éliminés, parcours client réparé.

Les points restants relèvent des phases 3 à 7 et sont suivis dans `docs/RAPPORT_REFONTE_UI_UX.md`.
