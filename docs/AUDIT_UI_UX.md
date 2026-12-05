# AUDIT UI/UX — CHAMS ENTREPRISE GROUPS

**Version :** 1.0 — Phase 1 (audit, avant refonte)
**Date :** 2 décembre 2026
**Périmètre :** application frontend Vue 3 (`chams-platform/frontend`)
**Environnement d'observation :** `http://localhost:5173`, backend local port 3000, compte `admin@chams.ci`, viewport 1000 × 700, thème clair puis sombre
**Statut :** rapport de constat — **aucune modification du code applicatif n'a été effectuée**

---

## 1. Synthèse exécutive

L'application est **fonctionnellement riche** (38 vues, 31 entrées de navigation, parcours admin et client complets) mais son interface n'est **pas au niveau d'une charte « Corporate Premium Blue »** et souffre de défauts bloquants qui ne sont pas seulement esthétiques.

Le problème n°1 n'est pas un manque de design : **le Design System existe déjà dans le code, mais il est cassé à la racine**. Le fichier `frontend/src/original.css` commence par du balisage HTML (`<html lang="fr">`, `<head>`, `<title>…`). Le navigateur considère donc le bloc `:root` comme invalide et **ignore toutes les variables CSS** (`--bleu`, `--texte`, `--gris-bord`, `--vert`, `--rouge`, `--or`, `--sidebar-w`…). Conséquences mesurées en direct :

- les champs de formulaire ont **0 px de bordure** (ils sont invisibles sur fond blanc) ;
- **9 boutons critiques sont blancs sur blanc** (dont « Valider la commande » côté client et l'incrément de stock côté admin) ;
- les badges de statut n'ont plus de couleur (sauf l'orange codé en dur) ;
- le focus clavier n'est plus visible ;
- l'en-tête des tableaux n'est plus bleu clair ;
- la largeur de la sidebar n'est plus maîtrisée.

S'y ajoutent des défauts structurels : **le contenu n'occupe pas toute la largeur** (`#app` se rétracte à 909 px sur un écran de 1000 px sur le tableau de bord), **aucun tableau n'est responsive** (53 tableaux sans conteneur scrollable), **aucune pagination**, **29 `alert()`/`confirm()` natifs**, **0 attribut ARIA**, **28 vues déclarent un chargement mais 20 ne l'affichent pas**, et **deux boutons sans action réelle** (dont un explicite : « Nouvelle commande » → `alert('Fonctionnalité en cours de développement')`).

### Verdict par axe (notation indicative)

| Axe | Note | Commentaire |
|---|---:|---|
| Design System / tokens | **2/10** | Existe mais inopérant en thème clair ; 384 couleurs en dur, 663 styles inline |
| Layout global | **4/10** | Sidebar/topbar présentes, mais largeur instable, topbar incomplète, responsive contradictoire |
| Tableaux / données | **4/10** | Lisibles à 1000 px, mais aucun tri, pagination, export généralisé ni adaptation mobile |
| Formulaires | **3/10** | Labels présents, mais champs sans bordure, focus absent, obligatoires non systématiques, erreurs natives |
| Accessibilité | **3/10** | 0 ARIA, navigation en `div`, focus invisible, modales sans piège de focus, `lang="en"` |
| Cohérence visuelle | **3/10** | 3 palettes cohabitent (bleu/or/orange), 267 emojis, 20 titres dupliqués |
| Mode sombre | **4/10** | Partiellement tokenisé, mais sidebar bleu vif, couleurs en dur, login non couvert |
| Maintenabilité UI | **3/10** | Composants `Base*` jamais utilisés, 2 layouts dupliqués, 42 helpers de formatage, 23 `!important` |

### Les 5 corrections les plus rentables

1. **Réparer les tokens** (supprimer l'en-tête HTML de `original.css` ou le remplacer par le nouveau fichier de tokens) → répare d'un coup champs, boutons, badges, focus, en-têtes de tableaux.
2. **Corriger la largeur de `#app`** (`body { display:flex }` sans `#app { flex:1; min-width:0 }`) → supprime la bande morte à droite et l'impression de « contenu coincé à gauche ».
3. **Rendre les 9 boutons invisibles visibles** et supprimer les 2 boutons sans action.
4. **Introduire un vrai composant de tableau** (recherche, tri, pagination, export, état vide, chargement, scroll horizontal) et l'appliquer aux 53 tableaux.
5. **Remplacer les 29 `alert/confirm`** par toast + modale de confirmation, et les emojis par des icônes SVG accessibles.

> Recommandation : valider un **hotfix P0** (tokens + largeur + boutons) avant la refonte complète. Il ne touche ni au métier, ni aux API, ni aux routes, et rétablit immédiatement l'utilisabilité.

---

## 2. Méthode et preuves

### 2.1 Ce qui a été inspecté

- **Toutes les vues** : 38 fichiers `.vue` (31 admin, 5 client, 2 auth), 6 106 lignes.
- **Layouts** : `layouts/AdminLayout.vue` (205 lignes), `layouts/ClientLayout.vue` (99 lignes).
- **Styles** : `src/original.css` (179 lignes), `src/style.css` (296 lignes), `src/styles/login.css` (324 lignes).
- **Composants partagés** : `components/common/BaseCard.vue`, `BaseBadge.vue`, `BaseModal.vue`, `components/OfflineIndicator.vue`.
- **Router** : 38 routes, garde `meta.roles`, `meta.requiresStaff`.
- **Configuration** : `index.html`, `vite.config.js` (PWA), `main.js`.

### 2.2 Ce qui a été mesuré en runtime

- Styles calculés (`getComputedStyle`) sur les tokens, les champs, les boutons, les badges, les en-têtes de tableaux, le focus.
- Largeurs réelles de `#app`, `#sidebar`, `#main`, `#content`, des tableaux, à 1000 px.
- Navigation réelle sur `/admin`, `/admin/clients`, `/admin/produits`, `/admin/commandes`, `/admin/parametres`, `/admin/proformas`, `/admin/grand-livre`.
- Lighthouse sur `/admin` : **Accessibilité 96**, **Bonnes pratiques 100**, **SEO 60** (échecs : absence de `main`, `meta description`, `robots.txt`).
- Captures avant refonte : `docs/captures/avant/` (8 images).

### 2.3 Limites de l'audit

- Le viewport de test est 1000 × 700 (fenêtre disponible) ; les seuils 768 px et 390 px ont été analysés par lecture des media queries et du DOM, pas par émulation complète.
- Le parcours client a été audité par le code et les routes ; les captures sont majoritairement admin.
- Aucun test sur APK Android physique (hors périmètre UI de cette phase).
- Les volumes de données sont ceux de la base de démonstration (130 produits, 6 clients, 3 proformas, 2 commandes).

---

## 3. Chiffres clés

| Indicateur | Valeur mesurée | Lecture |
|---|---:|---|
| Vues `.vue` | 38 | 31 admin + 5 client + 2 auth |
| Lignes de vues | 6 106 | Fonctionnalités nombreuses, UI très dispersée |
| Feuilles de style | 799 lignes (3 fichiers) | 3 palettes, 23 `!important` |
| Couleurs HEX en dur | **384** (dont 227 dans les vues) | Aucune centralisation effective |
| Attributs `style="…"` | **663** | Mise en page et couleurs dans le template |
| Emojis utilisés comme icônes | **267** | Rendu variable Windows/Android, non accessible |
| Tableaux | **53** | 0 conteneur `overflow-x`, 0 tri, 0 pagination |
| Champs (`input/select/textarea`) | **125** | 38 px de haut, sans bordure en thème clair |
| Labels | **96** | Aucun `for`/`id`, 29 champs sans label |
| Champs `required` | **6** | 4,8 % des champs |
| Modales (`modal-overlay`) | **9** dans 7 vues | `BaseModal` jamais utilisé |
| `alert()` / `confirm()` natifs | **29** dans 14 fichiers | Rupture d'expérience + non stylable |
| Attributs `aria-*` / `role` | **0** | Aucune sémantique d'accessibilité |
| Vues déclarant `loading` | **28** | Seulement **8** l'affichent |
| Pagination | **0 vue** | `/produits?limit=200`, `/commandes?limit=100`… |
| Tri de colonnes | **0 vue** | `sort()` métier uniquement |
| Export | **2 vues** | Bons de livraison, Rapport |
| Entrées de navigation | **31** | Sidebar non repliable, non filtrée visuellement par section |
| Helpers de formatage dupliqués | **42** | `formatMoney`, `formatDate`, `formatMontant`… |
| Titres `<h2>` dans les pages | **20** | Doublon avec le titre de la topbar |

---

## 4. Architecture UI actuelle

```text
main.js
└── App.vue
    ├── <router-view />
    │   ├── ClientLayout.vue        (sidebar + topbar + #content)
    │   │   └── views/client/*.vue  (5 vues)
    │   ├── AdminLayout.vue         (sidebar data-driven + topbar + #content)
    │   │   └── views/admin/*.vue   (31 vues)
    │   └── views/auth/*.vue        (Login, Register — design autonome)
    └── OfflineIndicator.vue        (bandeau PWA)

styles
├── original.css   → :root (cassé), sidebar, topbar, cartes, tables, boutons, formulaires, modales
├── style.css      → @import Tailwind + original, surcharges « chaudes », KPI, responsive, dark mode
└── styles/login.css → design spécifique login/register (or/orange)
```

**Constat d'architecture :** il n'y a pas de composants de présentation réutilisés. `BaseCard`, `BaseBadge` et `BaseModal` existent mais **ne sont importés nulle part**. Chaque vue réimplémente ses cartes (`panel`), ses badges (`badge badge-*`), ses modales (`modal-overlay`) et ses boutons d'action. Les deux layouts sont deux copies quasi identiques.

---

## 5. Constats prioritaires

### P0 — Bloquants (à corriger avant toute refonte visuelle)

#### P0-1. Les tokens CSS ne sont pas chargés : le thème clair est cassé

**Cause racine** — `frontend/src/original.css`, lignes 1 à 5 :

```css
<html lang="fr">
<head>
<meta charset="UTF-8">
...
<title>Chams Entreprise Groups - Gestion</title>
  :root {
    --bleu: #1565C0;
    ...
```

Le fichier CSS est en réalité un ancien document HTML. Le parseur CSS consomme `<html…>` puis absorbe `:root { … }` dans une règle invalide : **le bloc `:root` est ignoré en totalité** (comportement standard de récupération d'erreur CSS). En thème sombre, `[data-theme="dark"]` redéfinit les variables dans `style.css`, ce qui masque partiellement le problème.

**Preuve runtime (thème clair) :**

```js
getComputedStyle(document.documentElement).getPropertyValue('--bleu')     // ""
getComputedStyle(document.documentElement).getPropertyValue('--texte')    // ""
getComputedStyle(document.documentElement).getPropertyValue('--gris-bord')// ""
getComputedStyle(document.documentElement).getPropertyValue('--sidebar-w')// ""
```

**Impacts constatés :**

| Élément | Style attendu | Style réel (thème clair) |
|---|---|---|
| `input/select/textarea` | bordure `1.5px solid #CFD8DC` | `border: 0px none` → **champ invisible** |
| `.btn-primary` | fond `#1565C0`, texte blanc | fond transparent, texte blanc → **invisible** |
| `.btn-success` | fond `#2E7D32`, texte blanc | fond transparent, texte blanc → **invisible** |
| `.btn-danger` | fond `#C62828`, texte blanc | fond transparent, texte blanc → **invisible** |
| `.badge-vert/rouge/bleu/gris` | fond pastel + texte coloré | fond transparent, texte hérité → **statuts indiscernables** |
| `th` | fond `#E3F2FD`, texte `#0D47A1` | fond transparent, texte noir |
| `input:focus` | bordure bleue | **aucun indicateur de focus** |
| `.nav-item.active` | indicateur orange | bordure gauche transparente |
| `#sidebar` | largeur 220 px | largeur non définie (auto / 180 px via media query) |

**Correctif recommandé :** remplacer les 5 premières lignes par un vrai fichier de tokens (ou supprimer l'en-tête HTML si l'on veut d'abord restaurer l'ancienne palette). Ce correctif est **à faible risque métier** mais **à fort impact visuel** : valider les captures avant/après.

---

#### P0-2. Le contenu ne remplit pas la largeur disponible

**Cause** — `original.css` : `body { display:flex; height:100vh; }` et `style.css` : `#app-layout { width:100% }`, mais **`#app` n'a ni `width:100%` ni `flex:1`**. En conteneur flex, `#app` devient un élément à largeur automatique (shrink-to-fit).

**Mesures (viewport 1000 px) :**

| Page | Largeur `#app` | Largeur `#content` | Bande morte à droite |
|---|---:|---:|---:|
| `/admin` (tableau de bord) | **909 px** | 729 px | **91 px** |
| `/admin/clients` | 1000 px | 820 px | 0 |
| `/admin/parametres` | 1000 px | 788 px | 0 |

La largeur varie donc **selon le contenu de la page**, ce qui produit l'effet « contenu coincé à gauche » sur les pages peu denses (dashboard, grand livre). C'est exactement le point interdit par le cahier des charges.

**Correctif recommandé :** `#app { width:100%; flex:1; min-width:0; }` (et vérifier `#content`/`main` en `min-width:0`), ou repasser `body` en `display:block`.

---

#### P0-3. Les champs de formulaire sont invisibles et non accessibles au clavier

**Constat** — en thème clair, un champ texte a :

```text
height: 38px
border: 0px none rgb(38,50,56)
background: rgb(255,255,255)
outline: none
box-shadow: none
```

Sur les panneaux blancs, l'utilisateur ne voit ni la zone de saisie, ni le focus. Dans `ParametresView`, seuls **1 libellé sur 18** porte un astérisque, alors que plusieurs champs sont obligatoires. Aucun message d'erreur n'est associé au champ : les erreurs remontent par `alert()`.

**Captures :** `docs/captures/avant/parametres.jpeg` (champs sans bordure), `docs/captures/avant/grand-livre.jpeg` (bouton « Charger » invisible).

---

#### P0-4. Neuf boutons sont invisibles, dont des actions métier critiques

| Vue | Bouton | Classe | Statut |
|---|---|---|---|
| `GrandLivreView` | **Charger** | `btn-primary` | Invisible (blanc sur blanc) |
| `NouvelleCommandeView` | **+ Ajouter** | `btn-primary` | Invisible + **sans handler** |
| `ProduitsView` | **+** (incrément stock) | `btn-success` | Invisible |
| `RelancesView` | WhatsApp (×2) | `btn-success` | Invisible |
| `NouvelleCommandeView` | **Valider la commande** | `btn-success` | **Invisible — action client principale** |
| `DashboardView` | Voir les alertes | `btn-danger` | Invisible |
| `NouvelleCommandeView` | Retirer (panier) | `btn-danger` | Invisible |
| `ProfilView` | Se déconnecter | `btn-danger` | Invisible |

**Boutons sans action réelle :**

1. `views/admin/CommandesView.vue:5` :
   ```html
   <button class="btn btn-nouveau" @click="alert('Fonctionnalité en cours de développement')">
     ＋ Nouvelle commande
   </button>
   ```
   → viole directement l'interdiction « boutons sans action ».
2. `views/client/NouvelleCommandeView.vue:16` : bouton « + Ajouter » **sans `@click`** ; il ne fonctionne que parce que le clic remonte à la ligne `div` cliquable. Au clavier, il est inutilisable.

**États désactivés :** aucun style `:disabled` hors login. Le bouton « Générer 0 commande(s) » reste visuellement actif alors qu'il est désactivé. Les états de chargement se limitent à un texte (`⏳ Enregistrement...`), sans spinner ni désactivation cohérente.

**Actions destructives non confirmées :** `CommandesView` annule ou livre une commande directement au clic, sans confirmation, alors que la suppression d'un produit ou d'un client en demande une.

---

#### P0-5. La charte n'est pas appliquée et trois palettes cohabitent

- Palette historique bleu `#0D47A1/#1565C0/#1976D2` (sidebar, login).
- Palette « chaude » orange `#E65100/#FF8F00/#F9A825` (boutons nouveau, topbar, KPI).
- Palette cible Corporate Premium Blue (`#123B70`, `#1D5FA7`, `#F28C18`…).

Aucune des couleurs cibles n'est présente. Les rayons, ombres et espacements varient d'une vue à l'autre (7/8/10/12/20 px, ombres colorées, `border-radius:20px !important` sur les modales). **384 HEX** et **663 styles inline** rendent la charte incontrôlable.

---

### P1 — Majeurs (expérience, accessibilité, responsive)

#### P1-1. Sidebar non conforme et navigation peu accessible

- Largeur cible **250 px** ; réel : **180 px** en tablette (≤1024 px), **auto** au-delà (token `--sidebar-w` absent).
- **31 entrées** réparties en 7 sections ; aucune repliabililité, aucune infobulle en mode réduit, aucun tiroir mobile avec overlay.
- Les items sont des **`div` cliquables** (`.nav-item`), pas des liens/boutons : **inaccessibles au clavier**, sans `aria-current`.
- L'indicateur actif orange ne s'affiche pas (token `--or` absent) ; seul un fond blanc à 12 % distingue l'item actif.
- Les libellés de section sont en `rgba(255,255,255,0.4)` sur bleu : contraste estimé **≈ 2,2:1**, très en dessous du seuil 4,5:1.
- « Commandes fournisseur » passe sur deux lignes à 180 px.
- **Mobile cassé par des règles contradictoires** : dans le même `@media (max-width:768px)`, `#sidebar` est d'abord `position:fixed; transform:translateX(-100%)`, puis reçoit `width:100%; height:auto; flex-direction:row; overflow-x:auto`. La transformation reste appliquée → le tiroir est hors écran, et le `display:flex !important` du brand contredit le `display:none` qui suit.
- Aucun overlay, aucune fermeture par `Échap`, aucun piège de focus.

#### P1-2. Topbar incomplète

Hauteur 56 px (cible 60–68 px), contenu réel : titre, date, bouton thème (emoji lune), bouton déconnexion. **Absents :** notifications, profil utilisateur, nom de l'entreprise, menu compte, fil d'Ariane. Le titre est dupliqué dans 20 pages par un `<h2>` interne (ex. `ParametresView`, `GrandLivreView`). La date est calculée une seule fois au montage (pas d'heure, pas de mise à jour).

#### P1-3. Tableaux non professionnels et non responsives

- **53 tableaux**, **aucun** conteneur `overflow-x`/`.table-wrap` : sur mobile, les colonnes débordent ou sont rognées par `.panel { overflow:hidden }`.
- En-tête **transparent** au lieu de bleu clair (token absent) ; pas de `position:sticky`.
- **Aucune pagination** : `limit=100`, `limit=200`, `limit=300`, `limit=500` chargés d'un bloc. 130 produits sont rendus en une fois.
- **Aucun tri de colonne** ; recherche parfois absente (Alertes, Livraisons, Finances…).
- **Export** présent seulement dans `BonsLivraisonView` et `RapportView`.
- Statuts affichés en **enum brut** : `NON_PAYE`, `LIVREE`, `EN_ATTENTE_VALIDATION` (visible capture `commandes.jpeg`).
- Colonnes d'actions sur 2–3 lignes (boutons 36 px, `btn-sm` 28 px) → lignes de 90–120 px, lecture difficile.
- `ProduitsView` affiche **24 alertes de stock empilées avant le tableau** → le tableau est repoussé sous la ligne de flottaison (capture `produits.jpeg`).
- Aucun état de chargement (sauf 8 vues), aucun état vide illustré/actionnable : simple ligne `Aucun …`.

#### P1-4. Accessibilité insuffisante

| Point | État |
|---|---|
| Attributs `aria-*` / `role` | **0** |
| Navigation clavier sidebar | Impossible (`div`) |
| Focus visible | **Aucun** sur les champs (outline none, border none) |
| Labels associés (`for`/`id`) | **0** |
| Champs obligatoires annoncés | 6 `required` sur 125 champs |
| Modales | Pas de `role="dialog"`, `aria-modal`, piège de focus ni `Échap` ; `BaseModal` non utilisé |
| Erreurs | `alert()` natif, non relié au champ, pas de `aria-live` |
| Icônes | 267 emojis, lus par les lecteurs d'écran, sans `aria-hidden` ni texte alternatif |
| Boutons icône seule | Corbeille `🗑` sans nom accessible |
| Statuts | Reposent sur la couleur (déjà défaillante) |
| Langue du document | `index.html` : **`<html lang="en">`** alors que l'interface est en français |
| Landmark principal | Absent (échec Lighthouse `landmark-one-main`) |
| Contraste sidebar | Sections ≈ 2,2:1 ; items inactifs ≈ 4:1 pour 13 px |

Lighthouse donne 96/100 en accessibilité sur le dashboard car il ne voit pas les champs (aucun sur cette page) ni les problèmes de focus ; le score ne doit pas masquer les constats ci-dessus.

#### P1-5. Formulaires hétérogènes

- **125 champs**, **96 labels**, **6 `required`** : les obligations ne sont ni complètes ni annoncées.
- Aucune association label/champ ; le clic sur le label ne focus pas le champ.
- Erreurs en `alert()` (29 occurrences) ; aucune validation inline, aucun message sous le champ.
- Pas de sections ni de grille homogène : `ParametresView` utilise des panneaux, les modales un `form-grid-2`, certaines vues des grilles inline (`1fr 120px 70px 110px 34px`).
- Pas d'état `disabled` visible, pas d'état `loading` sur les boutons (texte seul), pas de `readonly` stylé.
- Champs de recherche : placeholder avec emoji, largeur fixe 240 px, texte tronqué à 1000 px ; pas de label.
- `ProformasView` : lignes produits en grille 5 colonnes non repliable sur mobile ; tailles de police 12/13 px en inline.

#### P1-6. Gestion des états (chargement, vide, erreur, succès)

- **28 vues** déclarent `loading` ; **8 seulement** l'utilisent dans le template. Les autres affichent un tableau vide pendant le chargement.
- États vides : `<tr><td colspan="7">Aucune commande</td></tr>`, sans action.
- **25 `catch` se contentent de `console.error(err)`** : l'utilisateur ne sait pas que l'action a échoué.
- Succès : bandeau `alert alert-vert` local, pas de toast global ; le bandeau reste parfois affiché.
- Aucun composant de confirmation uniforme : 29 dialogues natifs.

#### P1-7. Responsive incomplet

- Uniquement **3 breakpoints** (1024 / 768 / 480) + 480 pour le login.
- La sidebar passe à 180 px dès 1024 px, ce qui écrase les libellés alors qu'un écran de 1024 px peut encore afficher 250 px.
- Règles mobile contradictoires (voir P1-1).
- Modales à largeur fixe : `900px` (Proformas), `720px` (aperçu document), `580px` par défaut.
- `min-width:320px` sur un `select` (Bons de livraison), blocs `min-width:250px`, grilles à 5 colonnes.
- **Aucun tableau ne se transforme en cartes** ou ne scrolle horizontalement.
- `#topbar` passe à 48 px et `#content` à 12 px en mobile, mais le `body { overflow:auto }` entre en conflit avec `height:100vh` du layout.

#### P1-8. Mode sombre partiel et incohérent

- Le thème sombre redéfinit les tokens (`--gris-bg:#121212`, `--texte:#E0E0E0`…), donc les champs gardent une couleur de bordure mais **toujours 0 px d'épaisseur** (le raccourci `border` reste invalide).
- La sidebar conserve son dégradé bleu vif : rupture visuelle majeure.
- Les couleurs en dur (oranges, bleus, `#263238` des aperçus) ne sont pas adaptées.
- Le login/register ignore complètement le thème.
- Le thème n'est appliqué que dans les layouts (flash clair au chargement), pas de synchronisation entre onglets ni de préférence système.
- Les aperçus de documents doivent rester blancs (impression) : à isoler explicitement.

#### P1-9. Maintenabilité et duplication

- `BaseCard`, `BaseBadge`, `BaseModal` : **0 utilisation**. `HelloWorld.vue` : code mort.
- Deux layouts copiés-collés (sidebar, topbar, thème, logout, dates).
- `AdminLayout` contient un tableau de 31 entrées **et** une table de titres de pages : deux sources de vérité pour la navigation.
- **42 helpers** `formatMoney/formatDate/formatMontant` dupliqués dans les vues.
- 9 modales réimplémentées ; aucune gestion commune de l'ouverture/fermeture.
- 23 `!important` dans les CSS ; `.modal` surchargé avec `border-radius:20px`, ombre, largeur, `background` de l'en-tête.
- Règles dupliquées : `td .btn-sm` deux fois, `#sidebar` défini dans 2 fichiers et 2 fois dans le même media query.
- `original.css` contient un `@media print` utile aux documents : à préserver lors du nettoyage.

#### P1-10. Iconographie et typographie

- **267 emojis** comme icônes (navigation, titres, boutons, alertes). Rendu différent selon OS/navigateur, tailles optiques inégales, non accessibles, non alignables.
- Aucune échelle typographique : 9, 10, 11, 12, 13, 14, 16, 18, 21, 22, 26 px ; usage massif de l'uppercase 9–11 px.
- Titres de page dupliqués (topbar + `h2` interne) dans 20 vues.
- Polices : `Segoe UI` (système) ; pas de graisse/échelle définie.
- `.section-title` et `h3` de panneaux n'ont pas de hiérarchie cohérente.

---

### P2 — Modérés (cohérence, finitions)

- Cartes KPI sans bordure en clair, ombre variable, icônes en filigrane à 8 %.
- Le dashboard perd 91 px de largeur et ses indicateurs « État de santé » s'affichent 3 + 1 (déséquilibre).
- Badges : l'orange est le seul à rester lisible ; les autres sont du texte noir.
- Alternance des fonds de lignes absente ; survol des tableaux peu visible.
- Boutons d'action des tableaux : vert/bleu/rouge pastel, sans hiérarchie (modifier/voir/supprimer au même niveau).
- Fenêtres modales : pas de fermeture par clic sur l'overlay dans les vues (seul `BaseModal` le fait), pas d'`Échap`.
- `alert-vert`/`alert-rouge` : fond transparent, seule la bordure colorée subsiste.
- Dates et montants : formats corrects mais dispersés ; colonnes non alignées à droite.
- `index.html` : titre `frontend`, `lang="en"`, pas de `meta description` ni `theme-color`.
- PWA : `theme_color`/`background_color` = `#0D47A1` (ancienne palette) dans `vite.config.js`.
- `OfflineIndicator` : jaune Tailwind et emoji `📷` (texte « Camera Hors ligne ») peu lisible.
- Login : carte 380 px, palette or/orange, pas de labels, pas de `aria-live` sur l'erreur, pas de lien « mot de passe oublié », `tenantId` en dur dans le composant.
- `RegisterView` : grille prénom/nom à 2 colonnes même sur petit écran, aucun label.

---

## 6. Analyse par zone

### 6.1 Sidebar

| Attendu (cahier des charges) | Réalisé | Écart |
|---|---|---|
| 250 px, bleu marine `#123B70` | 180 px / auto, dégradé `#0D47A1 → #1976D2` | Largeur instable, couleur non conforme |
| Repliable avec infobulles | Non | À créer |
| Tiroir mobile + overlay | Règles contradictoires | Cassé |
| Toutes les rubriques conservées | 31 entrées, filtrées par rôle | Acquis (à préserver) |
| État actif `#1D5FA7` + indicateur orange | Fond blanc 12 %, indicateur absent | À refaire |
| Accessible clavier | `div` sans `tabindex` | À refaire |

### 6.2 Topbar

| Attendu | Réalisé | Écart |
|---|---|---|
| Blanche 60–68 px | Blanche 56 px + bordure or 2 px | Hauteur/couleur |
| Titre du module | Oui (mais dupliqué dans la page) | Doublon |
| Date/heure | Date seule, figée | Manque l'heure, non réactive |
| Notifications | Absent | À créer |
| Profil, entreprise, déconnexion | Déconnexion seule | À compléter |
| Responsive | 48 px, titre 14 px | À valider |

### 6.3 Zone principale

- Padding 24 px, `width:100%`, mais largeur réelle dépendante de `#app` (P0-2).
- Aucun `max-width` : bien, mais le contenu se rétracte au lieu de remplir.
- Cartes : `panel` (bordure `#E8EDF5`, rayon 10 px, ombre) et `kpi` (sans bordure) coexistent.
- Grilles : `kpi-grid` auto-fit 200 px, `grid-2` 1fr/1fr, `form-grid-2/3` ; pas de système d'espacement.
- Tableaux pleine largeur dans les panneaux, mais hauteur de ligne et colonnes non maîtrisées.

### 6.4 Formulaires

- Labels au-dessus : acquis.
- Champs 38 px, sans bordure, focus invisible : **non conforme**.
- Obligatoires : `*` dans le texte, 6 `required` seulement.
- Erreurs : `alert()`.
- Sections : uniquement `ParametresView` (3 panneaux) ; modales majoritairement en une grille.
- Actions : en bas à droite pour les modales, en haut à droite pour les pages ;pas de barre d'actions collante.
- Désactivé/chargement : non stylés.

### 6.5 Tableaux

- 53 tableaux, donc 53 occasions d'incohérence.
- En-têtes non colorés, pas de tri, pas de pagination, pas de compteur de résultats.
- Actions contextuelles nombreuses (jusqu'à 5 boutons par ligne en proformas).
- Statuts en enum brut.
- Aucune adaptation mobile.

### 6.6 Modales, toasts, confirmations

- 9 modales maison, `BaseModal` inutilisé.
- `modal-overlay` avec `display:none` → `.show` ; pas de transition, pas de `Échap`, pas de focus trap, pas d'`aria`.
- Confirmation destructive : `confirm()` natif (7 cas) ; annulation de commande sans confirmation.
- Aucun toast ; succès via bandeau local.

### 6.7 Parcours client

- Layout client dupliqué (mêmes défauts), sidebar bleu dégradé, 5 entrées.
- `NouvelleCommandeView` : bouton de validation **invisible** (btn-success), ajout au panier par clic sur une ligne `div` (pas de bouton fiable), pas de sélection de quantité au clavier.
- `DashboardView` client : KPI corrects mais aucun état de chargement affiché en cas d'erreur/absence de `clientId` (page vide).
- `CommandesView` client : tableau sans filtre ni pagination.
- `SoldeView` / `ProfilView` : minimalistes, sans cohérence de header.

### 6.8 Authentification

- Design autonome (or/orange, carte 380 px), hors charte.
- Placeholders uniquement, pas de labels.
- Erreur dans un `div` sans `role="alert"`, pas de `aria-live`.
- `tenantId` codé en dur (`a5ad29c1-…`) dans `LoginView`.
- Pas de gestion du thème sombre.
- `RegisterView` : 2 colonnes prénom/nom, pas de labels, pas de confirmation de mot de passe.

---

## 7. Inventaire page par page

Légende des codes : **T** tokens/CSS · **L** layout · **F** formulaire · **B** bouton · **D** tableau · **A** accessibilité · **R** responsive · **M** modale/dialogue · **E** états · **C** cohérence.

### 7.1 Administration (31 vues)

| Route | Vue | Accès | Volume / usage | Écarts majeurs |
|---|---|---|---|---|
| `/admin` | `DashboardView` | ADMIN | 4 KPI, 4 blocs | **L** (909 px), T, C, 18 emojis, indicateurs 3+1 |
| `/admin/clients` | `ClientsView` | ADMIN, COM, COMPTA, CAISSIER | 6 clients | T, D (pas de pagination), M, 2 `confirm/alert` |
| `/admin/produits` | `ProduitsView` | + GESTION | 130 produits, 24 alertes | **B** (+ invisible), T, D, alertes avant tableau, 3 dialogues natifs |
| `/admin/commandes` | `CommandesView` | + PREP, LIVREUR | 2 commandes | **B** (faux bouton), D, statuts bruts, annulation sans confirmation, `loading` non affiché |
| `/admin/fournisseurs` | `FournisseursView` | COMPTA, GESTION | Liste | T, D, `confirm` natif |
| `/admin/achats` | `AchatsView` | COMPTA, GESTION | Achats | T, F, 3 dialogues natifs, pas de pagination |
| `/admin/livraisons` | `LivraisonsView` | COM, PREP, LIVREUR | Livraisons | T, F (date/livreur), `alert`, D |
| `/admin/tournees` | `TourneesView` | PREP, LIVREUR | Feuilles | 33 HEX, 55 inline, **B**, `confirm` de clôture, R |
| `/admin/alertes` | `AlertesView` | GESTION | Alertes | T, chargement absent, pas de filtre |
| `/admin/finances` | `FinancesView` | COMPTA | 3 panneaux | T, KPI sans bordure, aucune action |
| `/admin/tresorerie` | `TresorerieView` | COMPTA, CAISSIER | Solde | T, C |
| `/admin/comptabilite` | `ComptabiliteView` | COMPTA | Journal | T, D |
| `/admin/ecritures` | `EcrituresView` | COMPTA | Écritures | T, F, 4 dialogues natifs, M |
| `/admin/grand-livre` | `GrandLivreView` | COMPTA | Consultation | **B** (« Charger » invisible), **F** (champ invisible), titre dupliqué |
| `/admin/bilan` | `BilanView` | COMPTA | Bilan | T, 17 inline, C |
| `/admin/suggestions` | `SuggestionsView` | ADMIN | 4 tableaux | T, D, 3 `h2` |
| `/admin/notifications` | `NotificationsView` | COM | Notifications | T, `alert` de génération, C |
| `/admin/recherche` | `RechercheView` | ADMIN | Recherche globale | T, résultats en tableaux, C |
| `/admin/score-clients` | `ScoreClientsView` | COM | Classement | 10 HEX, C, D |
| `/admin/prevision-stock` | `PrevisionStockView` | ADMIN | Prévisions | 7 HEX, C, D |
| `/admin/objectif` | `ObjectifView` | ADMIN | Objectifs | 12 HEX, 40 inline, 2 `alert` |
| `/admin/relances` | `RelancesView` | COM | Relances | **B** (WhatsApp invisible), T |
| `/admin/rapport` | `RapportView` | COM, COMPTA | Rapport imprimable | 38 HEX, 55 inline, T, aperçu à préserver |
| `/admin/bons-livraison` | `BonsLivraisonView` | COM, COMPTA, PREP, LIVREUR | Aperçu + impression | 34 HEX, 57 inline, `max-width:720px`, T |
| `/admin/proformas` | `ProformasView` | COM | 3 proformas | 34 HEX, 67 inline, modale 900 px, 2 `confirm`, M |
| `/admin/proposition` | `PropositionView` | COM | Proposition | 26 HEX, 53 inline, aperçu, R |
| `/admin/whatsapp` | `WhatsAppView` | COM, COMPTA | Messages | 5 HEX, 34 inline, F |
| `/admin/commandes-fournisseur` | `ApprovisionnementsView` | GESTION | Groupes fournisseurs | T, D 9 colonnes, R, E |
| `/admin/exports` | `ExportsView` | COM, COMPTA, GESTION | Exports | T, cartes KPI, C |
| `/admin/utilisateurs` | `UtilisateursView` | ADMIN | 2 comptes | T, M (2), `confirm`, F |
| `/admin/parametres` | `ParametresView` | Tout staff | 18 champs | **F** (champs invisibles, 1 seul `*`), titre dupliqué, `readonly` non stylé |

### 7.2 Espace client (5 vues)

| Route | Vue | Accès | Écarts majeurs |
|---|---|---|---|
| `/dashboard` | `DashboardView` | CLIENT | T, KPI, tableaux sans pagination, erreur silencieuse |
| `/commandes` | `CommandesView` | CLIENT | T, D, statuts bruts, pas de filtre |
| `/commandes/nouvelle` | `NouvelleCommandeView` | CLIENT | **B** validation invisible, ajout par `div` cliquable, `alert` d'erreur, pas de loading |
| `/solde` | `SoldeView` | CLIENT | T, pas d'état de chargement affiché, C |
| `/profil` | `ProfilView` | CLIENT | **B** déconnexion invisible, T, minimalisme |

### 7.3 Authentification (2 vues)

| Route | Vue | Écarts majeurs |
|---|---|---|
| `/login` | `LoginView` | Hors charte (or/orange), pas de labels, erreur non annoncée, `tenantId` en dur, thème sombre ignoré |
| `/register` | `RegisterView` | Idem + grille 2 colonnes non responsive, pas de confirmation de mot de passe |

---

## 8. Cartographie des écarts vs charte cible

| Rôle | Couleur cible | Couleur actuelle | Écart |
|---|---|---|---|
| Bleu marine (sidebar, titres) | `#123B70` | `#0D47A1` / `#1A237E` | Teinte et intensité |
| Bleu secondaire (actif, liens) | `#1D5FA7` | `#1565C0` / `#1976D2` | Plus clair, plus saturé |
| Bleu clair (fonds, en-têtes) | `#EAF2FC` | `#E3F2FD` | Proche, non appliqué (token cassé) |
| Orange (actions primaires) | `#F28C18` / hover `#DC7710` | `#E65100` / `#FF8F00` / `#F9A825` | 3 oranges concurrents |
| Fond application | `#F3F6FA` | `#F4F6F9` + dégradé | Dégradé non prévu |
| Cartes | `#FFFFFF` | `#FFFFFF` | Conforme |
| Bordures | `#D6DEE8` | `#CFD8DC` / `#E8EDF5` | 2 valeurs |
| Texte principal | `#1F2937` | `#263238` / `#1A237E` | À unifier |
| Texte secondaire | `#64748B` | `#546E7A` | Proche |
| Texte tertiaire | `#94A3B8` | `#90A4AE` | Proche |
| Succès | `#16A36A` | `#2E7D32` | À remplacer |
| Attention | `#E9A23B` | `#F9A825` | À remplacer |
| Erreur | `#DC4545` | `#C62828` | À remplacer |
| Info | `#1D5FA7` | `#00838F` (btn-info) | Incohérent |

| Fondation | Cible | Réalisé |
|---|---|---|
| Sidebar | 250 px, navy, repliable, tooltips, drawer | 180/auto, dégradé, fixe, mobile cassé |
| Topbar | 60–68 px, blanche, notifications/profil/entreprise | 56 px, 4 éléments |
| Cartes | Blanc, bordure 1 px, rayon 10–12 px, ombre légère | Bordures inégales, ombres variables |
| Champs | 40–44 px, bordure `#CBD5E1`, focus bleu + anneau | 38 px, sans bordure, focus absent |
| Boutons | 40–44 px, 5 états, primaire orange | 36 px, 5 couleurs, 9 invisibles |
| Tableaux | En-tête bleu clair, tri, pagination, export, responsive | En-tête blanc, 0 tri/pagination, non responsive |
| Modales | Uniformisées, focus trap, `Échap` | 9 modales maison, non accessibles |
| Toasts | Système global | Aucun |
| Accessibilité | WCAG AA, focus visible, labels | 0 ARIA, focus absent |

---

## 9. Accessibilité — synthèse WCAG

| Critère | Statut | Détail |
|---|---|---|
| 1.1.1 Contenu non textuel | ❌ | Emojis sans alternative, icônes décoratives non masquées |
| 1.3.1 Information et relations | ❌ | `div` de navigation, labels non associés, pas de `main` |
| 1.4.1 Utilisation de la couleur | ❌ | Statuts uniquement par badge coloré (et couleurs cassées) |
| 1.4.3 Contraste | ⚠️ | Sections sidebar ≈ 2,2:1 ; items ≈ 4:1 |
| 1.4.11 Contraste des composants | ❌ | Champs sans bordure, focus invisible |
| 2.1.1 Clavier | ❌ | Sidebar et lignes cliquables inaccessibles |
| 2.4.3 Ordre de focus | ⚠️ | Ordre DOM correct, mais focus invisible |
| 2.4.7 Focus visible | ❌ | `outline:none` sans remplacement |
| 3.3.1 Identification des erreurs | ❌ | `alert()` non relié au champ |
| 4.1.2 Nom, rôle, valeur | ❌ | Boutons icône seule, divs cliquables |
| 4.1.3 Messages de statut | ❌ | Pas de `aria-live` |
| Langue (`lang`) | ❌ | `lang="en"` sur une interface française |

---

## 10. Responsive — points de rupture à traiter

| Plage | Comportement actuel | Attendu |
|---|---|---|
| ≥ 1280 px | Sidebar largeur auto (token absent), contenu 100 % | Sidebar 250 px, contenu fluide |
| 1024–1279 px | Sidebar 180 px, libellés serrés | Sidebar 250 px ou repliée 72 px |
| 768–1023 px | Sidebar 180 px, tableaux à l'étroit | Sidebar repliable, tableaux scrollables |
| < 768 px | Règles contradictoires, tiroir hors écran | Drawer + overlay, tableaux en cartes ou scroll |
| < 480 px | Texte 10–11 px, boutons 28 px | Zones tactiles ≥ 44 px, typo ≥ 12 px |

Points spécifiques : `#topbar` 48 px, `#content` 12 px, `kpi-grid` 1 colonne, `grid-2` 1 colonne, `stat-row` colonne ; mais **aucune règle pour les tableaux, les modales et les grilles de lignes produits**.

---

## 11. Risques de la refonte et garde-fous

| Risque | Gravité | Garde-fou |
|---|---|---|
| Casser les aperçus/impressions (bons, proformas, rapport, proposition, tournées) | Élevée | Isoler les styles `print` et les zones document ; ne pas appliquer les tokens d'écran aux documents A4 |
| Modifier les routes/rôles par erreur | Élevée | Ne pas toucher `router/index.js` ni `meta.roles` ; conserver les 31 entrées et le filtrage |
| Perdre des actions métier en remplaçant les tableaux | Élevée | Inventorier chaque bouton avant migration ; tests e2e Phase 2 (40 tests) |
| Pagination côté serveur qui change les contrats API | Moyenne | D'abord pagination **côté client** sur les jeux déjà chargés (`limit`), puis API si besoin |
| Mode sombre qui régresse | Moyenne | Décider explicitement de le conserver/re-tokeniser ; tester les 2 thèmes |
| PWA/APK Capacitor | Moyenne | Tester build PWA + APK après refonte ; ne pas ajouter de dépendance lourde non compatible |
| Régression de l'auth/sync/offline | Élevée | Ne pas toucher `services/api.js`, `stores/auth.js`, `useSync.js` |
| Effet de bord du hotfix tokens (apparition de toutes les bordures/couleurs) | Moyenne | Comparer avant/après sur 6 pages, valider avec le client |
| Accessibilité partielle | Moyenne | Checklist WCAG + tests clavier + Lighthouse ≥ 95 |

---

## 12. Plan de refonte proposé

> Aucune étape ci-dessous n'est engagée : elle attend la validation de ce rapport.

### Phase 1.5 — Hotfix P0 (0,5 à 1 jour)

- Réparer `original.css` (supprimer l'en-tête HTML) **ou** introduire immédiatement les nouveaux tokens.
- Corriger `#app` (largeur) et vérifier 6 pages.
- Rendre les 9 boutons visibles, supprimer les 2 boutons sans action.
- Vérifier qu'aucune régression métier (build + e2e + clic réel).

**Livrable :** commit de correctif + captures avant/après.

### Phase 2 — Design System (2 à 3 jours)

- `src/styles/tokens.css` : couleurs, espacements, rayons, ombres, typographie, z-index, breakpoints.
- Nettoyer `style.css` / `original.css` (supprimer les doublons, les `!important`, les dégradés).
- Composants : `AppButton`, `AppInput`, `AppSelect`, `AppTextarea`, `AppField`, `AppCard`, `AppBadge`, `AppTable`, `AppModal`, `AppConfirm`, `AppToast`, `EmptyState`, `LoadingState`, `PageHeader`, `SearchInput`, `Pagination`.
- Remplacer les emojis par un jeu SVG inline (ou une librairie légère validée).
- Documenter dans `docs/DESIGN_SYSTEM_CHAMS.md`.

### Phase 3 — Layout global (1 à 2 jours)

- `AppLayout` unique (admin + client), `AppSidebar` 250 px navy, repliable + tooltips + drawer mobile + overlay, `AppTopbar` 64 px (titre, date/heure, notifications, profil, entreprise, déconnexion).
- Conserver strictement les 31 entrées et le filtrage par rôle.
- Contenu pleine largeur (`min-width:0`, `width:100%`), `PageHeader` unique par page.

### Phase 4 — Tableaux et vues de données (2 à 3 jours)

- `AppDataTable` : recherche, filtres, tri, pagination, export, états vide/chargement, scroll horizontal, mode cartes mobile, colonnes alignées, badges humanisés.
- Migrer par lots : (1) Clients, Produits, Commandes, Livraisons ; (2) Finances/Comptabilité ; (3) Documents/Exports ; (4) Outils/Pilotage.
- Ne pas modifier les appels API dans un premier temps (pagination client-side).

### Phase 5 — Formulaires, modales, feedback (2 à 3 jours)

- `AppField` : label associé, obligatoire, aide, erreur inline, disabled, readonly, loading.
- Sections de formulaire (1–3 colonnes), barre d'actions.
- `AppModal` accessible (focus trap, `Échap`, `aria-modal`), `AppConfirm` pour les actions destructives.
- `AppToast` global, remplacer les 29 `alert/confirm`.
- Migrer `Parametres`, `Produits`, `Clients`, `Proformas`, `Utilisateurs`, `Ecritures`, `Livraisons`.

### Phase 6 — Auth et espace client (1 à 2 jours)

- Login/Register aux tokens Corporate Premium Blue, labels, erreurs annoncées, thème.
- Layout client aligné, validation de commande visible, panier accessible au clavier.

### Phase 7 — Qualité, tests, livrables (1 à 2 jours)

- Responsive 1440/1280/1024/768/390.
- Audit accessibilité (clavier, contraste, Lighthouse ≥ 95).
- Build frontend, `npm test`, e2e backend (6 suites / 40 tests), PWA.
- Captures après, rapports, liste des fichiers modifiés.

**Estimation globale : 9 à 16 jours-homme** selon le niveau de migration des 31 vues (les vues documents demandent plus de soin).

---

## 13. Critères d'acceptation de la refonte

1. **0 bouton invisible**, **0 bouton sans action**, **0 `alert/confirm` natif**.
2. **0 couleur HEX** hors tokens (hors zones document/print explicitement justifiées).
3. **100 % des champs** avec label associé, obligatoires marqués et annoncés, focus visible.
4. **Tous les tableaux** : en-tête bleu clair, tri, pagination, état vide/chargement, export si pertinent, responsive (scroll ou cartes).
5. **Sidebar** 250 px, repliable, tooltips, drawer mobile + overlay, 31 rubriques conservées, état actif `#1D5FA7` + indicateur orange.
6. **Topbar** 60–68 px avec titre, date/heure, notifications, profil, entreprise, déconnexion.
7. **Contenu pleine largeur** sur toutes les pages (aucune bande morte).
8. **Accessibilité** : navigation clavier complète, focus visible, contrastes AA, `lang="fr"`, `main`, modales accessibles.
9. **Aucune régression métier** : routes, rôles, calculs, permissions, API, auth, sync, PWA/APK inchangés.
10. **Builds et tests** : frontend `npm run build`, `npm test`, backend e2e 40/40, vérification navigateur des 38 vues.

---

## 14. Décisions à valider avant la Phase 2

1. **Hotfix P0 avant refonte** ? (recommandé : oui)
2. **Conserver le mode sombre** ? (recommandé : oui, re-tokenisé ; sinon le retirer proprement)
3. **Remplacer les emojis par des SVG inline** (sans dépendance) ou adopter une librairie d'icônes ?
4. **Pagination côté client d'abord** (aucune API modifiée) ?
5. **Regrouper les 31 entrées de sidebar** ou conserver la liste actuelle à l'identique ?
6. **Captures avant/après** pour chaque module dans les livrables ?

---

## 15. Annexes

### 15.1 Fichiers clés

| Fichier | Rôle | Lignes |
|---|---|---:|
| `frontend/src/original.css` | Tokens (cassés), layout, tables, formulaires, print | 179 |
| `frontend/src/style.css` | Surcharges, responsive, dark mode | 296 |
| `frontend/src/styles/login.css` | Design auth autonome | 324 |
| `frontend/src/layouts/AdminLayout.vue` | Navigation 31 entrées + topbar | 205 |
| `frontend/src/layouts/ClientLayout.vue` | Copie allégée du layout admin | 99 |
| `frontend/src/index.html` | `lang="en"`, titre `frontend` | — |
| `frontend/src/components/common/Base*.vue` | Design system mort (0 usage) | 11–28 |
| `frontend/vite.config.js` | PWA, couleurs `#0D47A1` | — |

### 15.2 Captures avant refonte

Dossier : `docs/captures/avant/`

- `dashboard.jpeg`
- `clients.jpeg`
- `produits.jpeg`
- `commandes.jpeg`
- `parametres.jpeg`
- `proformas.jpeg`
- `grand-livre.jpeg`
- `dashboard-dark.jpeg`

### 15.3 Commandes de vérification

```bash
# Frontend
cd chams-platform/frontend
npm run build
npm test

# Backend (e2e Phase 2)
cd chams-platform/backend
npm run test:e2e

# Contrôle runtime des tokens (navigateur)
getComputedStyle(document.documentElement).getPropertyValue('--bleu') // doit retourner #123B70 après refonte
```

### 15.4 Hors périmètre de cet audit

- Test sur APK Android physique.
- Tests de synchronisation hors ligne.
- 2FA, monitoring, sauvegardes, `FORCE RLS`.
- Optimisation des performances backend.
- Modification du schéma de base de données.

---

**Conclusion.** La refonte peut s'appuyer sur l'architecture existante (layouts, routes, composants métier) sans réécriture. Le chantier est néanmoins **plus profond qu'un simple « relooking »** : il faut d'abord réparer les fondations CSS, puis industrialiser les composants de présentation. Les pages les plus critiques à traiter en premier sont `Parametres`, `Produits`, `Clients`, `Commandes`, `GrandLivre`, `NouvelleCommande` et le dashboard, car elles cumulent champs invisibles, boutons invisibles et tableaux non adaptatifs.
