# RAPPORT HOTFIX P0 — UI/UX

**Date :** 3 décembre 2026
**Périmètre :** correctifs bloquants identifiés dans `docs/AUDIT_UI_UX.md`
**Statut :** appliqué et vérifié — aucune modification métier, API, route ou schéma

---

## 1. Objectif

Rétablir l'utilisabilité immédiate sans engager la refonte complète :

1. réparer les tokens CSS ;
2. corriger la largeur du contenu ;
3. rendre visibles les boutons invisibles ;
4. supprimer les boutons sans action réelle.

---

## 2. Cause racine corrigée

`frontend/src/original.css` commençait par un ancien document HTML :

```html
<html lang="fr">
<head>
<meta charset="UTF-8">
...
<title>Chams Entreprise Groups - Gestion</title>
```

Le bloc `:root` était donc avalé par une règle CSS invalide et toutes les variables étaient vides en thème clair.

**Correctif :** suppression des 5 lignes HTML. Le fichier commence désormais par `:root { … }`.

### Vérification runtime

| Variable | Avant | Après |
|---|---|---|
| `--bleu` | `""` | `#1565C0` |
| `--texte` | `""` | `#1A237E` |
| `--gris-bord` | `""` | `#CFD8DC` |
| `--sidebar-w` | `""` | `220px` |
| `--vert` | `""` | `#2E7D32` |

Effets constatés :

- champs : bordure `1px solid #CFD8DC`, rayon 7 px, hauteur 40 px ;
- boutons `btn-primary`, `btn-success`, `btn-danger` : fond coloré, texte blanc lisible ;
- badges de statut : couleurs restaurées ;
- en-têtes de tableaux : fond `#E3F2FD`, texte `#0D47A1` ;
- indicateur actif de la sidebar : `#F9A825` ;
- cartes KPI : bordure visible.

---

## 3. Largeur du contenu

`body { display:flex }` sans largeur sur `#app` provoquait une largeur « shrink-to-fit ». Sur le dashboard, `#app` mesurait **909 px pour un viewport de 1000 px**.

**Correctif `style.css` :**

```css
#app {
  flex: 1;
  min-width: 0;
  height: 100vh;
  display: flex;
  flex-direction: column;
}
```

**Vérification :** `#app` = largeur du viewport sur les pages testées ; plus de bande morte à droite.

---

## 4. Boutons

### 4.1 Boutons rendus visibles

Le correctif des tokens restaure les 9 boutons qui étaient blancs sur blanc :

| Vue | Bouton | Classe |
|---|---|---|
| `GrandLivreView` | Charger | `btn-primary` |
| `ProduitsView` | + (stock) | `btn-success` |
| `RelancesView` | WhatsApp ×2 | `btn-success` |
| `NouvelleCommandeView` | Valider la commande | `btn-success` |
| `NouvelleCommandeView` | + Ajouter | `btn-primary` |
| `DashboardView` | Voir les alertes | `btn-danger` |
| `NouvelleCommandeView` | Retirer | `btn-danger` |
| `ProfilView` | Se déconnecter | `btn-danger` |

### 4.2 Boutons sans action

| Fichier | Avant | Après |
|---|---|---|
| `views/admin/CommandesView.vue` | « ＋ Nouvelle commande » → `alert('Fonctionnalité en cours de développement')` | Remplacé par « ↻ Actualiser » relié à `loadCommandes()` |
| `views/client/NouvelleCommandeView.vue` | « + Ajouter » sans handler (dépendait du clic sur la ligne) | `type="button"` + `@click.stop="addToCart(p)"` |

Aucune fonctionnalité métier n'a été ajoutée ou supprimée : le bouton d'actualisation existe déjà dans d'autres vues et appelle la fonction de chargement existante.

---

## 5. Fichiers modifiés

| Fichier | Nature |
|---|---|
| `frontend/src/original.css` | Suppression des 5 lignes HTML parasites |
| `frontend/src/style.css` | Règle `#app` pleine largeur |
| `frontend/src/views/admin/CommandesView.vue` | Suppression du faux bouton, ajout d'« Actualiser » |
| `frontend/src/views/client/NouvelleCommandeView.vue` | « + Ajouter » réellement actionnable |
| `docs/AUDIT_UI_UX.md` | Nouveau rapport d'audit |
| `docs/captures/avant/` | 8 captures avant |
| `docs/captures/apres-hotfix/` | 5 captures après |
| `docs/RAPPORT_HOTFIX_P0.md` | Ce rapport |

Aucun fichier backend, routeur, store, service API ou composant métier n'a été modifié.

---

## 6. Vérifications

| Contrôle | Résultat |
|---|---|
| `npm run build` (frontend) | ✅ 136 modules, build 2,45 s |
| PWA | ✅ 57 entrées précachées, `sw.js` généré |
| `npm test` (frontend) | ✅ 1 fichier, **35 tests / 35** |
| Tokens runtime | ✅ valeurs non vides |
| Champs | ✅ bordure visible, 40 px |
| Boutons critiques | ✅ fond coloré, texte lisible |
| Largeur `#app` | ✅ 100 % du viewport |
| Faux bouton `CommandesView` | ✅ supprimé |
| Bouton « + Ajouter » client | ✅ handler réel |
| Parcours client (panier) | ✅ clic « + Ajouter » → panier (1), pas de double ajout |
| Boutons client | ✅ « Valider la commande » vert, « Retirer » rouge, texte lisible |

### Captures

- Avant : `docs/captures/avant/`
- Après : `docs/captures/apres-hotfix/`

> Les captures « avant » ont été prises avec un viewport de 1000 × 700 ; les captures « après » avec le viewport disponible de 800 × 574. La comparaison porte donc sur les styles, pas sur la densité exacte.

---

## 7. Points volontairement laissés à la refonte

Ces points ne sont pas des régressions du hotfix ; ils étaient déjà présents et relèvent des phases suivantes :

- sidebar 180 px / non repliable / mobile contradictoire → **Phase 3** ;
- topbar incomplète → **Phase 3** ;
- tableaux sans scroll horizontal ni pagination (colonnes d'actions rognées à 800 px) → **Phase 4** ;
- champs de 38–40 px au lieu de 40–44 px, focus sans anneau → **Phase 2/5** ;
- 29 `alert/confirm` natifs, modales non accessibles → **Phase 5** ;
- emojis → SVG inline → **Phase 2** ;
- mode sombre partiel → **Phase 2** ;
- palette actuelle (bleu/or) → Corporate Premium Blue → **Phase 2**.

---

## 8. Prochaine étape

Phase 2 — Design System :

- `tokens.css` Corporate Premium Blue (`#123B70`, `#1D5FA7`, `#F28C18`…) ;
- composants de base réutilisables ;
- remplacement des emojis par des SVG inline ;
- mode sombre re-tokenisé ;
- nettoyage des 384 HEX et 663 styles inline.
