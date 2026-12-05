# DESIGN SYSTEM — CHAMS ENTREPRISE GROUPS

**Direction artistique :** « Corporate Premium Blue »
**Date :** 3 décembre 2026
**Périmètre :** Phase 2 — fondations du design system
**Statut :** appliqué et vérifié (thème clair + thème sombre)

> Source unique de vérité : `frontend/src/styles/tokens.css`.
> Aucune vue ne doit contenir de code HEX, de valeur de rayon ou d'ombre en dur.

---

## 1. Principes

1. **Une seule source de couleur** — les vues consomment des variables CSS, jamais un HEX.
2. **Le métier d'abord** — aucun champ, calcul, rôle ou appel API n'a été modifié par le design system.
3. **Cohérence** — boutons, champs, tableaux, badges, alertes et modales partagent les mêmes tokens.
4. **Accessibilité** — contraste, focus visible, libellés associés, information jamais portée par la seule couleur.
5. **Sobriété** — bleu marine pour la structure, bleu pour l'action informative, orange pour l'action principale.

---

## 2. Palette

### 2.1 Marque

| Token | Valeur | Usage |
|---|---|---|
| `--c-navy` | `#123B70` | Sidebar, titres forts, en-têtes |
| `--c-navy-800` | `#0E2F5A` | Dégradé de sidebar |
| `--c-navy-900` | `#0A2444` | Texte sur orange, pied de sidebar |
| `--c-blue` | `#1D5FA7` | Liens, éléments actifs, actions info |
| `--c-blue-600` | `#17518F` | Survol du bleu |
| `--c-blue-700` | `#12406F` | Bleu appuyé |
| `--c-blue-light` | `#EAF2FC` | Fonds d'en-tête de tableau, badges info |
| `--c-orange` | `#F28C18` | Bouton d'action principal |
| `--c-orange-hover` | `#DC7710` | Survol du bouton principal |
| `--c-orange-light` | `#FFF4E6` | Badge « or », accents doux |

### 2.2 Surfaces et texte

| Token | Valeur | Usage |
|---|---|---|
| `--c-bg` | `#F3F6FA` | Fond de page |
| `--c-surface` | `#FFFFFF` | Cartes, panneaux, topbar |
| `--c-surface-2` | `#F8FAFD` | Surface secondaire |
| `--c-surface-3` | `#EEF3F9` | Lignes alternées, zones neutres |
| `--c-border` | `#D6DEE8` | Bordure standard |
| `--c-border-strong` | `#CBD5E1` | Bordure de champ |
| `--c-text` | `#1F2937` | Texte principal |
| `--c-text-muted` | `#64748B` | Texte secondaire |
| `--c-text-soft` | `#94A3B8` | Placeholder, texte tertiaire |
| `--c-text-inverse` | `#FFFFFF` | Texte sur fond sombre |

### 2.3 Fonctionnel

| Token | Valeur | Variante contraste | Usage |
|---|---|---|---|
| `--c-success` | `#16A36A` | `--c-success-strong` `#0E7A4E` | Succès, validation |
| `--c-warning` | `#E9A23B` | `--c-warning-strong` `#8A5A0B` | Attention |
| `--c-danger` | `#DC4545` | `--c-danger-strong` `#C23838` | Erreur, action destructive |
| `--c-info` | `#1D5FA7` | `--c-info-strong` `#17518F` | Information |

> **Pourquoi deux variantes ?** `#16A36A`, `#E9A23B` et `#DC4545` n'atteignent pas 4,5:1 sur blanc pour du petit texte. Les variantes `*-strong` servent au **texte** des badges et alertes ; les variantes de base servent aux **fonds**, bordures et icônes. Les boutons pleins utilisent la variante `strong` avec texte blanc.

### 2.4 Alias rétrocompatibles

Les 38 vues existantes utilisent encore `--bleu`, `--or`, `--vert`, `--gris-bord`, `--texte`, etc. Ces alias sont définis dans `tokens.css` et pointent vers les nouveaux tokens : aucun HEX n'est dupliqué.

---

## 3. Typographie

| Token | Valeur | Usage |
|---|---|---|
| `--font-sans` | Segoe UI / Inter / system-ui | Toute l'interface |
| `--fs-xs` | 11 px | Légendes, aides |
| `--fs-sm` | 12 px | Badges, texte dense |
| `--fs-md` | 13 px | Corps de tableau |
| `--fs-base` | 14 px | Corps par défaut |
| `--fs-lg` | 16 px | Sous-titres |
| `--fs-xl` | 20 px | Titres de section |
| `--fs-2xl` | 26 px | Valeurs KPI |
| `--lh-tight` | 1.25 | Titres |
| `--lh-normal` | 1.5 | Texte courant |

Règles :

- un seul `h1` par page (porté par `BasePageHeader`) ;
- titres de panneaux en 13–16 px, jamais en capitales sauf micro-libellés ;
- montants alignés à droite dans les tableaux ;
- pas de texte justifié.

---

## 4. Espacements, rayons, ombres

### Espacements

`--sp-1` 4 px · `--sp-2` 8 px · `--sp-3` 12 px · `--sp-4` 16 px · `--sp-5` 20 px · `--sp-6` 24 px · `--sp-7` 32 px · `--sp-8` 40 px.

- padding de page : `--sp-6` (desktop), `--sp-4` (mobile) ;
- écart entre cartes : `--sp-4` ;
- padding interne de carte : `--sp-5` / `--sp-6`.

### Rayons

| Token | Valeur | Usage |
|---|---|---|
| `--r-sm` | 6 px | Petits contrôles |
| `--r-md` | 8 px | Champs, boutons |
| `--r-lg` | 10 px | Cartes |
| `--r-xl` | 12 px | Modales, grandes cartes |
| `--r-pill` | 999 px | Badges, pastilles |

### Ombres

`--shadow-xs` · `--shadow-sm` · `--shadow-md` · `--shadow-lg`.
Les cartes utilisent `--shadow-sm` ; les modales `--shadow-lg`.

---

## 5. Layout

| Token | Valeur |
|---|---|
| `--sidebar-w` | 250 px |
| `--sidebar-w-collapsed` | 72 px (prévu Phase 3) |
| `--topbar-h` | 64 px |
| `--z-sidebar` | 40 |
| `--z-topbar` | 30 |
| `--z-overlay` | 90 |
| `--z-modal` | 100 |
| `--z-toast` | 120 |

- **Sidebar** : bleu marine dégradé, largeur 250 px, scrollbar masquée, item actif bleu `--c-blue` + indicateur orange à gauche.
- **Topbar** : blanche, 64 px (56 px en mobile), titre du module, date, thème, déconnexion.
- **Contenu** : pleine largeur, `#app` = 100 % du viewport, pas de bande morte.
- **Responsive** : ≤ 1024 px tablette (KPI 2 colonnes), ≤ 768 px tiroir mobile + overlay, ≤ 600 px KPI 1 colonne, ≤ 480 px densité réduite.

---

## 6. Composants

### 6.1 `BaseButton`

```vue
<BaseButton variant="primary" icon="plus" @click="ouvrir">Nouveau</BaseButton>
<BaseButton variant="secondary" icon="refresh" :loading="loading">Actualiser</BaseButton>
<BaseButton variant="danger" icon="trash">Supprimer</BaseButton>
```

| Variante | Classe | Fond | Texte |
|---|---|---|---|
| `primary` | `btn-primary` | bleu `--c-blue` | blanc |
| `orange` | `btn-nouveau` | orange `--c-orange` | navy `--c-navy-900` |
| `secondary` / `ghost` | `btn-ghost` | blanc | bleu |
| `success` | `btn-success` | vert `--c-success-strong` | blanc |
| `danger` | `btn-danger` | rouge `--c-danger-strong` | blanc |
| `warning` | `btn-warning` | orange `--c-warning` | navy |

Tailles : `md` (42 px) et `sm` (34 px). États : survol, focus (anneau `--ring`), désactivé, `loading` (`aria-busy`, spinner, clic bloqué).

> Règle : **un seul bouton orange par écran** — c'est l'action principale. Les autres actions sont bleues, blanches ou rouges.

### 6.2 `BaseInput` / `BaseSelect`

- label au-dessus, associé par `for`/`id` ;
- astérisque + `required` pour les champs obligatoires ;
- aide (`hint`) ou erreur (`error`) sous le champ, reliée par `aria-describedby` ;
- hauteur 42 px, focus bleu + anneau, bordure d'erreur rouge ;
- `BaseSelect` reçoit `options` (`[{ value, label }]`).

### 6.3 `BaseCard`

Panneau blanc, bordure 1 px, rayon 10 px, ombre légère. Slots : `header`, `actions`, `default`, `footer`.

### 6.4 `BasePageHeader`

Titre de page (`h1`), sous-titre et zone d'actions. Slots `title`, `subtitle`, `actions`.

### 6.5 `BaseBadge`

```vue
<BaseBadge label="Livrée" type="success" dot />
```

Types : `success`, `danger`, `warning`, `info`, `neutral`, `gold`.
Le point coloré est décoratif (`aria-hidden`) : le libellé porte toujours l'information.

### 6.6 `BaseModal`

- `Teleport` vers `body`, overlay, fermeture par `Échap`, clic sur le fond, bouton `aria-label="Fermer"` ;
- focus piégé dans la modale et rendu au déclencheur ;
- titres et actions dans l'en-tête / pied.

### 6.7 `BaseEmptyState`, `BaseLoading`, `BasePagination`

- état vide : icône + titre + texte + action facultative ;
- chargement : spinner + texte, `role="status"`, `aria-live="polite"` ;
- pagination : navigation `aria-label="Pagination"`, page active `aria-current="page"`.

### 6.8 `AppIcon`

- 56 icônes SVG inline, aucune librairie ;
- `currentColor`, taille 18 px par défaut ;
- décoratif par défaut (`aria-hidden`), `title` fournit un libellé accessible ;
- enregistré globalement dans `main.js` : `<AppIcon name="cart" :size="16" />`.

Icônes disponibles : `dashboard`, `store`, `package`, `cart`, `clipboard`, `truck`, `map`, `receipt`, `message`, `wallet`, `bank`, `book`, `bell`, `inbox`, `sparkles`, `search`, `upload`, `download`, `star`, `target`, `phone`, `users`, `user`, `settings`, `plus`, `minus`, `check`, `x`, `pencil`, `trash`, `save`, `printer`, `calendar`, `refresh`, `clock`, `eye`, `building`, `factory`, `lightbulb`, `info`, `activity`, `moon`, `sun`, `menu`, `filter`, `shield`, `mail`, `lock`, `dot`, `trophy`, `folder`, `key`, `pin`, `play`, `pause`, `pen`.

---

## 7. Tableaux

- en-tête `--c-blue-light`, texte `--c-navy` en majuscules 11 px ;
- lignes blanches, séparateur `--c-border`, survol `--c-surface-2` ;
- badges de statut avec libellé + couleur ;
- montants à droite, actions à droite ;
- conteneur `.panel` avec défilement horizontal interne sur petit écran ;
- états vide et chargement explicites.

> Phase 4 ajoutera la barre d'outils unifiée (recherche, filtres, tri, export) et la pagination systématique.

---

## 8. Alertes et retours

- alerte = fond fonctionnel clair + accent latéral gauche 4 px + icône + texte ;
- erreurs de champ sous le champ, jamais uniquement en rouge ;
- pas d'alerte native `alert()` à terme (Phase 5 : toasts).

---

## 9. Mode sombre

- activé par `data-theme="dark"` sur `<html>` ;
- tous les tokens sont redéfinis (surfaces, texte, bordures, fonctionnel, ombres) ;
- le choix est mémorisé dans `localStorage` (`theme`) ;
- le bouton de bascule est dans la topbar et expose un libellé explicite.

Contrôles vérifiés : fond `#0F172A`, cartes `#16233A`, texte `#E6EDF7`, bordure `#2A3B55`, boutons fonctionnels lisibles.

---

## 10. Accessibilité

- contraste : texte normal ≥ 4,5:1, grand texte ≥ 3:1 ;
- focus visible sur tous les éléments interactifs (`--ring`) ;
- navigation clavier : sidebar, topbar, modales, pagination ;
- cibles tactiles ≥ 40 px (boutons 42 px, champs 42 px) ;
- `aria-current="page"` sur l'entrée active, `aria-expanded` sur le menu mobile ;
- icônes décoratives masquées, icônes porteuses de sens libellées ;
- information jamais portée par la seule couleur (libellé + icône).

---

## 11. Règles de contribution

### À faire

- utiliser un token existant ;
- réutiliser un composant `Base*` ou une classe de `original.css` ;
- tester clair + sombre + mobile ;
- vérifier le focus clavier ;
- garder les documents A4 (`BonsLivraisonView`, `ProformasView`, `PropositionView`, `RapportView`, `TourneesView`) intacts à l'impression.

### À éviter

- HEX, `rgb()` ou ombre en dur dans une vue ;
- emoji comme icône d'interface ;
- bouton sans action ;
- `alert()` / `confirm()` natifs (remplacement prévu Phase 5) ;
- modifier un calcul, un rôle ou une route pour un besoin visuel ;
- casser le mode sombre en ajoutant une couleur fixe.

---

## 12. Fichiers de référence

| Fichier | Rôle |
|---|---|
| `frontend/src/styles/tokens.css` | Tokens clair/sombre + alias |
| `frontend/src/original.css` | Boutons, champs, tableaux, badges, alertes, modales, impression |
| `frontend/src/style.css` | Layout, sidebar, topbar, responsive, scrollbars |
| `frontend/src/components/common/AppIcon.vue` | Jeu d'icônes SVG |
| `frontend/src/components/common/Base*.vue` | Composants réutilisables |
| `frontend/src/layouts/AdminLayout.vue` | Navigation admin (31 entrées, rôles) |
| `frontend/src/layouts/ClientLayout.vue` | Navigation client |

---

## 13. Vérifications de la Phase 2

| Contrôle | Résultat |
|---|---|
| Build frontend | ✅ 136 modules, PWA 57 entrées |
| Tests frontend | ✅ 35 / 35 |
| Tokens runtime | ✅ `#123B70`, `#1D5FA7`, `#F28C18` appliqués |
| Sidebar | ✅ 250 px, actif bleu + indicateur orange |
| Topbar | ✅ 64 px blanche (56 px mobile) |
| Champs | ✅ 42 px, bordure `#CBD5E1`, focus bleu |
| Boutons | ✅ fonds fonctionnels contrastés |
| Emojis d'interface | ✅ 0 dans les vues (hors contenu de message WhatsApp) |
| Icônes SVG | ✅ 56 icônes, rendu `currentColor` |
| Mode sombre | ✅ tokens complets, pages lisibles |
| Responsive | ✅ 390 / 768 / 1000 px sans débordement de page |
| Tiroir mobile | ✅ ouverture, overlay, fermeture |
| Tests backend e2e | ✅ 40 / 40 (`--runInBand`) |

Captures : `docs/captures/apres-phase2/` (14 captures).
