# LISTE DES FICHIERS MODIFIÉS — REFONTE UI/UX

**Date :** 3 décembre 2026
**Branche :** `lot-correction`
**Périmètre :** hotfix P0 + Phase 2 (Design System)
**État Git :** modifications non committées

---

## 1. Synthèse

| Catégorie | Fichiers modifiés | Fichiers ajoutés |
|---|---:|---:|
| Backend | 2 | 0 |
| Entrée frontend (HTML / Vite / main) | 3 | 0 |
| Styles globaux | 2 | 1 (`tokens.css`) |
| Composants communs | 3 | 8 |
| Layouts | 2 | 0 |
| Vues | 37 | 0 |
| **Total code** | **50** | **9** |
| Documentation | 1 (mis à jour) | 5 rapports + captures |

Aucun fichier de schéma Prisma, de migration, de service métier, de contrôleur, de route ou de store n'a été modifié, à l'exception du correctif d'authentification décrit ci-dessous.

---

## 2. Backend

| Fichier | Nature | Justification |
|---|---|---|
| `backend/src/modules/auth/auth.service.ts` | Ajout de `clientId` à l'utilisateur renvoyé par `login` | Sans `clientId`, l'espace client ne chargeait ni dashboard, ni commandes, ni solde |
| `backend/src/modules/auth/jwt.strategy.ts` | Ajout de `clientId` à `req.user` | Les gardes d'appartenance et les vues client ont besoin de `clientId` |

Aucune règle métier, permission, route ou structure de base de données n'a été changée.

---

## 3. Entrée frontend

| Fichier | Nature |
|---|---|
| `frontend/index.html` | `lang="fr"`, titre, meta description, `theme-color` |
| `frontend/vite.config.js` | Couleurs PWA `#123B70` |
| `frontend/src/main.js` | Import de `style.css`, enregistrement global de `AppIcon` |

---

## 4. Styles globaux

| Fichier | Nature |
|---|---|
| `frontend/src/styles/tokens.css` | **Nouveau** — source unique des tokens clair/sombre + alias |
| `frontend/src/original.css` | Réécriture token-only : boutons, champs, tableaux, badges, alertes, modales, impression |
| `frontend/src/style.css` | Layout, sidebar 250 px, topbar, responsive, scrollbars, mode sombre |

---

## 5. Composants communs

### Nouveaux

| Fichier | Rôle |
|---|---|
| `AppIcon.vue` | 56 icônes SVG inline, `currentColor` |
| `BaseButton.vue` | Variantes, tailles, icône, chargement, bloc |
| `BaseInput.vue` | Label, obligatoire, aide, erreur, `aria` |
| `BaseSelect.vue` | Label, options, aide, erreur, `aria` |
| `BasePageHeader.vue` | Titre `h1`, sous-titre, actions |
| `BaseEmptyState.vue` | État vide avec icône et action |
| `BaseLoading.vue` | Spinner accessible |
| `BasePagination.vue` | Pagination accessible |

### Modifiés

| Fichier | Nature |
|---|---|
| `BaseCard.vue` | Slots header/actions/footer, styles tokenisés |
| `BaseBadge.vue` | Types fonctionnels, point décoratif, contraste |
| `BaseModal.vue` | Teleport, Échap, clic fond, focus, `aria` |

---

## 6. Layouts

| Fichier | Nature |
|---|---|
| `frontend/src/layouts/AdminLayout.vue` | 31 entrées conservées + rôles, icônes SVG, `aria-current`, tiroir mobile, topbar |
| `frontend/src/layouts/ClientLayout.vue` | Navigation client conservée, même traitement |

---

## 7. Vues (37)

### Administration (30)

`AlertesView`, `ApprovisionnementsView`, `BilanView`, `BonsLivraisonView`, `ClientsView`, `CommandesView`, `ComptabiliteView`, `DashboardView`, `EcrituresView`, `ExportsView`, `FinancesView`, `FournisseursView`, `GrandLivreView`, `LivraisonsView`, `NotificationsView`, `ObjectifView`, `ParametresView`, `PrevisionStockView`, `ProduitsView`, `ProformasView`, `PropositionView`, `RapportView`, `RechercheView`, `RelancesView`, `ScoreClientsView`, `SuggestionsView`, `TourneesView`, `TresorerieView`, `UtilisateursView`, `WhatsAppView`.

### Authentification (2)

`LoginView`, `RegisterView`.

### Espace client (5)

`CommandesView`, `DashboardView`, `NouvelleCommandeView`, `ProfilView`, `SoldeView`.

### Nature des changements

- remplacement des emojis par `<AppIcon>` ;
- boutons d'action réels (pas de bouton factice) ;
- modales avec bouton de fermeture libellé ;
- icônes et couleurs tokenisées ;
- libellés de chargement sans emoji ;
- correction d'icônes dynamiques (`ScoreClientsView`, `PrevisionStockView`, `ExportsView`, `SuggestionsView`) ;
- aucun champ, calcul ou appel API supprimé.

---

## 8. Documentation

| Fichier | Nature |
|---|---|
| `docs/AUDIT_UI_UX.md` | Audit initial validé (nouveau) |
| `docs/RAPPORT_HOTFIX_P0.md` | Compte rendu hotfix P0 (nouveau) |
| `docs/DESIGN_SYSTEM_CHAMS.md` | Design System (nouveau) |
| `docs/RAPPORT_REFONTE_UI_UX.md` | Rapport de refonte (nouveau) |
| `docs/LISTE_FICHIERS_MODIFIES.md` | Ce document (nouveau) |
| `docs/RAPPORT_TESTS_UI_UX.md` | Rapport de tests (nouveau) |
| `docs/captures/avant/` | 8 captures avant |
| `docs/captures/apres-hotfix/` | 5 captures après hotfix |
| `docs/captures/apres-phase2/` | 14 captures après Phase 2 |

---

## 9. Fichiers volontairement non modifiés

- schéma Prisma et migrations ;
- contrôleurs, services et guards métier (hors correctif `clientId`) ;
- routes et permissions ;
- stores Pinia (hors aucun) ;
- services API ;
- configuration PWA (hors couleurs) ;
- build Android / Capacitor ;
- documents A4 : `BonsLivraisonView`, `ProformasView`, `PropositionView`, `RapportView`, `TourneesView` — styles d'impression préservés.

---

## 10. Contrôle de cohérence

| Contrôle | Résultat |
|---|---|
| HEX en dur dans les vues | Dette résiduelle localisée, en cours de nettoyage |
| Emojis d'interface | 0 |
| Boutons sans action | 0 détecté dans les parcours testés |
| Suppression de fonctionnalité | Aucune |
| Modification de calcul | Aucune |
| Modification de permission | Aucune |
| Modification de schéma DB | Aucune |
| Backend déconnecté | Non |
| Auth / sync / PWA / Capacitor | Préservés |
