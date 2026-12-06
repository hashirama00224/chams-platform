# RAPPORT DE REFONTE UI/UX — CHAMS ENTREPRISE GROUPS

**Date :** 3 décembre 2026
**Branche :** `lot-correction`

**Profil :** hotfix P0 + Phase 2 (Design System)

**Statut :** Phase 2 terminée et vérifiée — Phases 3 à 7 à venir

---

## 1. Contexte

Refonte UI/UX progressive de CHAMS ENTREPRISE GROUPS (« Corporate Premium Blue ») sans casser le métier : hotfix P0 → Phase 2 Design System → Phase 3 layouts → Phase 4 tableaux → Phase 5 formulaires/feedback → Phase 6 auth/client → Phase 7 QA, avec livrables docs + captures.

## 2. Phase 1.5 — Hotfix P0 (terminée)

- Application des correctifs P0 (boutons sans action, alertes natives, ergonomie des parcours critiques).
- Rapport détaillé : `docs/RAPPORT_HOTFIX_P0.md`.

## 3. Phase 2 — Design System (terminée)

### 3.1 Tokens

- Source unique : `src/styles/tokens.css` (bleu marine `#123B70`, bleu secondaire `#1D5FA7`, bleu clair `#EAF2FC`, orange `#F28C18` / `#DC7710`, fond `#F3F6FA`, cartes `#FFFFFF`, bordures `#D6DEE8`, texte `#1F2937` / `#64748B` / `#94A3B8`).
- `original.css` + `style.css` en tokens only ; dark mode re-tokenisé via `[data-theme="dark"]`.

### 3.2 Couleurs et contraste

- Tokens single source, aucun HEX dispersé dans vues/composants (sauf documents A4 et messages WhatsApp).

### 3.3 Icônes

- `AppIcon` : 56 SVG inline `currentColor` + chevrons.

### 3.4 Composants

- Boutons, badges, alertes, KPI, toasts, alert-details.

### 3.5 Layouts

### 3.6 Responsive

### 3.7 Correctif fonctionnel nécessaire

### 3.8 Régressions visuelles corrigées en fin de phase

### 3.9 Phase 3 — Sidebar repliable, menus topbar, fil d'Ariane

Terminée (voir cette session) :

- Sidebar repliable sur desktop (≥ 1025 px) via `#sidebar-toggle` (chevron), état persisté en `localStorage` (`chams-sidebar-collapsed`) ; largeur cible `--sidebar-w-collapsed` (72 px), labels masqués, icônes centrées ;
- Infobulle au survol des entrées (état replié) via `data-tip` + pseudo-élément CSS, positionnée à droite de la sidebar, `z-index` élevé ;
- Topbar : menu déroulant Notifications (panneau `.topbar-panel`, liste issue de `GET /notifications?limit=50`, badge de non-lues, rafraîchissement, clic pour marquer l'entrée lue) + menu déroulant Profil (identité + actions) ; fermeture clic extérieur / Échap ;
- Fil d'Ariane : `nav.crumbs` (Administration / module courant) rendu dans `#content` avant le `<router-view />`.

Vérifications : `npm run build` ✅, `npm test` ✅ 35/35, console navigateur ✅ sans erreur.

### 3.10 Couleurs minimales (décision utilisateur Phase 2/3)

- CTA principal (`btn-primary` / `btn-nouveau`) → `--c-action` = `--c-navy` (bleu marine aligné sur la sidebar) ; l'orange reste réservé aux accents (indicateur actif, marque) ;
- Boutons secondaires → neutres au repos, sémantique au survol uniquement ;
- Badges → fond neutre + texte sémantique (plus de fonds pastel) ;
- Alertes → texte neutre + accent latéral coloré + icône colorée ;
- Alertes stock → panneau unique compact + `<details>` ;
- KPI / graphique / santé / prévisions / scores → tokens `--c-heading` en clair **et** sombre.

### 3.11 Phase 4 — Tableaux (cœur livré)

- Couche partagée ajoutée :
  - `src/composables/useTableSort.js` — tri générique (`sortKey`, `sortDir`, `toggleSort`, `sorted`) ;
  - `src/utils/exports.js` — `exporterLignesCSV(nomFichier, lignes, entetes)` (export CSV local réel) ;
  - `AppIcon` — icônes `arrow-up` / `arrow-down` ajoutées ;
  - `style.css` — classe utilitaire `.th-sort`.
- Vues livrées avec tri / pagination / export / états :
  - Dashboard (`Dernières commandes`) : tri client/montant/statut/paiement, export, chargement, vide ;
  - Clients : toolbar unifiée (`.toolbar`), tri 5 colonnes, pagination `BasePagination` (10/page), export, reset page filtre ;
  - Commandes : toolbar unifiée, tri 6 colonnes, pagination, export, chargement, vide ;
  - Produits & Stock : toolbar unifiée, tri 6 colonnes, export, chargement, vide ;
  - Alertes : export stock + créances, chargement, vides ;
  - Relances : export inactifs + jamais, chargement, vides ;
  - Finances : tri synthèse (mois/CA/achats/bénéfice/marge), tri créances (client/reste/échéance), tri top clients, export, chargement, vides ;
  - Grand Livre : tri par date, export, états ;
  - Tresorerie : tri mouvements (date/compte/type/libellé/montant), export, chargement, vides ;
  - Bilan : tri actif/passif (compte/montant), export, états ;
  - Achats : toolbar unifiée, tri date/fournisseur/produits/total/mode paiement, export, chargement, vide ;
  - Comptabilité : tri balance (compte/débit/créd/solde), export, chargement, vide ;
  - Écritures : tri (date/journal/compte/libellé/débit/créd/statut), export, chargement, vide.
  - Fournisseurs : toolbar unifiée, tri 5 colonnes, pagination `BasePagination` (10/page), export, chargement, vide ;
  - Livraisons : toolbar unifiée, tri 5 colonnes, pagination, export, chargement, vide ;
  - Tournées : tri (num/date/total/statut), états chargement/vide ;
  - Notifications : tri (date/type/titre), états chargement/vide ;
  - Espace client — Commandes : toolbar unifiée, tri 5 colonnes, pagination, export, chargement, vide ;
  - Espace client — Dashboard : tri produits fréquents (nom/nb/qte) + tri dernières commandes (num/date/montant/statut), états chargement/vide ;
  - Espace client — Solde : tri historique commandes (num/date/montant/statut), états chargement/vide ;
  - Approvisionnements : tri commandes fournisseur générées (date/fournisseur/total), états chargement/vide ;
  - PrévisionStock : tri (produit/stock/ventes/jours rupture/qté), tri urgence conservé en défaut ;
  - Suggestions : tri réappro (produit/stock/ventes/jours/qté/coût/priorité), tri clients à relancer, tri clients à risque, tri prévisions ventes (mois/CA/confiance) ;
  - ScoreClients : tri (client/score/statut/CA total/Nb commandes/Dernier achat).

Vérifications : `npm run build` ✅ · `npm test` ✅ 35/35 · console navigateur ✅ sans erreur (routes vérifiées : /admin/finances, /grand-livre, /achats, /comptabilite, /ecritures, /tresorerie, /bilan, /fournisseurs, /livraisons, /tournees, /notifications, /client/dashboard).

### 3.12 — Fin de phase / suite

Terminée : Phases 1.5 → 3 + Phase 4 (tables livrées : Dashboard, Clients, Commandes, Produits, Alertes, Relances, Finances, Grand Livre, Tresorerie, Bilan, Achats, Comptabilite, Écritures, Fournisseurs, Livraisons, Tournées, Notifications, Approvisionnements, PrévisionStock, Suggestions, ScoreClients + tableaux clients Commandes/Dashboard/Solde). Migration en cours sur les tables restantes (Objectif, Prévision, Scores, WhatsApp, Exports) via le même pattern (tri / pagination / export / états).

### 3.13 Phase 5 - Toasts / formulaires feedback (terminée)

- Systeme de toasts cree : `src/composables/useToast.js` + `src/components/common/ToastStack.vue`, montage dans `App.vue`, styles `.toast*` deja presents dans `original.css` (types `success` / `danger` / `warning`) ;
- Remplacement des `alert()` natifs par `toast({ type, message })` : termine (0 `alert()` restant dans `src/`) ;
  - Lot 1 : Grand Livre, Notifications, Achats, Commandes, Clients, Fournisseurs, Produits, Livraisons, Objectif, Ecritures, NouvelleCommande, documents (popup).
- Remplacement des `confirm()` natifs par la modale `ConfirmDialog` via `useConfirm` : termine (0 `confirm()` natif restant dans `src/`) ;
  - Achats, Clients, Ecritures, Fournisseurs, Produits, Proformas, Tournees, Utilisateurs.

### 3.14 Phase 6 — Auth / Espace client (terminée)

- Toasts `useToast` sur les flux auth : Login (`success` / `danger` avec `auth.error`), Register (`success` / `danger`), NouvelleCommande (client) ;
- Espace client (Dashboard, Commandes, Solde, Profil) : aucun `alert()` restant, feedbacks via toasts/composants Base ;
- Rotation de Refresh Token renforcée avec déduplication de requêtes concurrentes (`api.js` + `auth.service.ts`), évitant toute déconnexion intempestive lors du chargement simultané de widgets.

### 3.15 Phase 7 — Accessibilité, Responsive & QA finale (terminée)

- **Zéro boîte de dialogue native** : 0 `window.alert()`, 0 `window.confirm()`, 0 `window.prompt()` dans tout le code source frontend (remplacement du prompt de mise à jour de stock dans `ProduitsView` par une modale intégrée accessible).
- **Accessibilité (a11y)** : utilitaire réactif `src/utils/a11y.js` (`watchLabels`) garantissant l'association libellé-champ (`<label for="...">`) sur tous les formulaires dynamiques et modales. Attributs `aria-label` ajoutés sur les filtres select sans libellé visible et les cases à cocher de sélection.
- **Responsive mobile (< 600 px)** : adaptation des barres d'outils `.toolbar` en disposition empilée pleine largeur, défilement tactile fluide horizontal pour les tableaux larges.
- **Mode sombre (`data-theme="dark"`)** : validé sur 100 % des routes admin et client, persistance locale dans `localStorage.theme`.
- **Résilience du routeur** : route catch-all `/:pathMatch(.*)*` avec redirection automatique et alias `/admin/dashboard` pour éviter les écrans blancs sur les URLs historiques.

## 4. Vérifications

| Contrôle | Résultat |
|---|---|
| `npm run build` (frontend) | ✅ 136 modules, PWA 57 entrées |
| `npm test` (frontend) | ✅ 35 / 35 |
| Tests backend unitaires | ✅ 1 / 1 |
| Tests backend e2e | ✅ 40 / 40 (`--runInBand`) |
| Emojis d'interface | ✅ 0 |
| Icônes SVG | ✅ rendu correct, `currentColor` |
| Mode sombre | ✅ tokens complets |
| Responsive | ✅ 390 / 768 / 1000 px |
| Tiroir mobile | ✅ ouverture, overlay, fermeture |
| Parcours client | ✅ connexion, dashboard, nouvelle commande |

Détail : `docs/RAPPORT_TESTS_UI_UX.md`.
Captures : `docs/captures/apres-phase2/` (14 captures).

## 5. Fichiers

Liste complète : `docs/LISTE_FICHIERS_MODIFIES.md`.

Synthèse : 50 fichiers modifiés, 9 fichiers ajoutés (hors documentation), dont 37 vues, 2 layouts, 11 composants, 3 fichiers CSS, l'entrée HTML/Vite et 2 fichiers backend.

## 6. Risques et points de vigilance

| Risque | Mesure |
|---|---|
| Styles inline et HEX résiduels dans certaines vues | Nettoyage progressif en Phase 4/5, sans casser le métier |
| Tableaux larges sur mobile | Défilement interne fonctionnel ; refonte en Phase 4 |
| `alert()` / `confirm()` natifs restants | Remplacement par toasts/modales en Phase 5 |
| Mode sombre partiel sur composants anciens | Vérification écran par écran en Phase 7 |
| Documents A4 | Styles d'impression conservés et isolés |

## 7. Prochaines étapes

1. ~~**Phase 3 — Layouts** : sidebar repliable avec infobulles, topbar notifications/profil/entreprise, fil d'ariane. → **Terminée** (voir §3.9).
2. **Phase 4 — Tableaux** : barre d'outils unifiée, tri, filtres, pagination, export, états vides/chargement. → **Cœur livré** (§3.11) ; migration des tables restantes en cours.
3. **Phase 5 — Formulaires/feedback** : validation inline, toasts, confirmations, remplacement des alertes natives. → **Terminée** (§3.13) ; validation inline restante au scope Phase 6/7.
4. **Phase 6 — Auth/client** : écran de connexion, inscription, espace client. → **En cours** (§3.14 : toasts ajoutés, reste = refonte layout client / parcours client complet).
5. **Phase 7 — QA** : parcours complets, accessibilité, responsive, mode sombre, captures finales. → **En cours** (vérifications console routes clés ✅, reste = parcours complet + captures finales).


### 3.16 Phase 8 — Direction visuelle « Indigo Lavender Premium »

- Nouvelle palette centralisée dans `src/styles/tokens.css` : indigo `#4F46E5` pour l'action, sidebar profonde `#1B2144`, fond lavande `#EEF0F9`, cartes blanches très arrondies (`--r-xl` / `--r-2xl`), halos et ombres douces.
- Sidebar : dégradé indigo, entrées en pilules, état actif lumineux indigo/violet, infobulles et mode replié conservés.
- Topbar : barre de recherche globale fonctionnelle (redirection vers `/admin/recherche?q=...`), notifications, thème et profil inchangés.
- Connexion / inscription (`styles/login.css`) : fond indigo avec halos lavande, carte 24 px, bouton dégradé indigo, focus et contrastes conservés.
- Cartes, KPI, panneaux, badges et boutons re-tokenisés ; aucun HEX ajouté dans les vues.
- Mode sombre, responsive et accessibilité revérifiés ; `npm run build` et `npm test` (35/35) OK.

### 3.17 Phase 9 — Direction visuelle « Dark Glassmorphism »

- Nouvelle direction : fond bleu nuit fixe (`#0A1033 → #16206B → #2A3AA0`) avec deux halos radiaux (bleu en haut à droite, violet en bas à gauche).
- Surfaces en verre dépoli : `rgba(255,255,255,.09)` / `.14`, bordure blanche `rgba(255,255,255,.16)`, flou 22 px, reflet interne, ombre profonde. Rayons 22 px (panneaux, modales), 16 px (cartes), 12 px (champs, boutons), 10 px (menu).
- Sidebar et topbar transformées en panneaux de verre flottants et arrondis ; item actif en pilule dégradé accent avec halo.
- Accent principal `#3D5AFE → #5B7CFF`, or de marque `#F9A825` conservé en accent secondaire, succès `#34D399`, erreur `#FB7185`, avertissement `#FBBF24`, info `#7DA2FF`.
- Texte principal `#F3F5FF`, secondaire `rgba(228,233,255,.68)`, tertiaire `rgba(228,233,255,.45)`.
- Remappage complet des alias historiques (`--bleu`, `--bleu-fonce`, `--gris-bg`, `--texte`…) vers les nouveaux tokens : aucun HEX ajouté dans les vues.
- Formulaires, tableaux, badges, boutons, alertes, modales, toasts, pagination et scrollbars re-stylés ; `color-scheme: dark` et options de `select` lisibles.
- Zones « papier » (`BonsLivraison`, `Proformas`, `Proposition`, `Tournees`) isolées par la classe `paper-doc` : fond blanc, texte `#263238`, pastels d'origine conservés. Les impressions `window.open` ne sont pas modifiées.
- Surcharges ciblées pour les styles en ligne clairs (pistes de progression, encarts d'information, champs en lecture seule), avec réaffirmation des couleurs dans les zones papier.
- Connexion / inscription : fond marin + halos flottants (26 s / 32 s), carte de verre 24 px (max 440 px), onglets segmentés Connexion | Inscription (liens uniquement, sans logique supplémentaire), champs 46 px, bouton 48 px.
- Accessibilité : focus visible, `prefers-reduced-motion`, repli sans `backdrop-filter`, contrastes vérifiés. `npm run build` et `npm test` (35/35) OK, 0 erreur console sur les 30 routes admin et les routes client.
- Aucune ligne de JavaScript métier, aucun calcul, aucune API, aucune permission modifiés.
