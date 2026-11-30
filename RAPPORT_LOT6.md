# RAPPORT LOT 6 — PWA, Android et synchronisation hors ligne

**Date :** 2026-11-30
**Version :** 1.0
**Branche :** lot6-pwa-android-sync

---

## 1. Travaux réalisés

### 1.1 Icônes PWA

**Problème :** Le manifeste PWA référençait des icônes (`/icons/icon-192.png`, `/icons/icon-512.png`) qui n'existaient pas.

**Correction :**
- Création des icônes 192×192 et 512×512 à partir du logo `chams logo1.jpg`.
- Placement dans `frontend/public/icons/`.

**Fichiers créés :**
- `frontend/public/icons/icon-192.png`
- `frontend/public/icons/icon-512.png`

### 1.2 Page hors ligne

**Création de `frontend/public/offline.html` :**
- Page HTML autonome avec design CHAMS (dégradé bleu).
- Animation de pulsation sur l'icône.
- Vérification automatique de la connexion toutes les 5 secondes.
- Rechargement automatique au retour de la connexion.

### 1.3 Synchronisation réelle (backend)

**Problème :** `SyncService.push()` enregistrait les opérations mais ne les appliquait pas.

**Correction :**
- Implémentation de `applyOperation()` qui crée réellement les entités (commandes, clients, paiements).
- Pour les commandes : création + réservation de stock.
- Pour les clients : création.
- Pour les paiements : création + mise à jour du montant payé de la commande.
- Statuts : `EN_COURS` → `APPLIQUEE` ou `ECHOUEE`.

**Fichier modifié :** `backend/src/modules/sync/sync.service.ts`

### 1.4 Synchronisation avec retry (frontend)

**Problème :** Pas de retry avec backoff exponentiel.

**Correction :**
- Implémentation du retry (5 tentatives) avec backoff exponentiel (0s, 5s, 15s, 30s, 60s).
- Les opérations échouées sont marquées `ECHOUEE` et conservées pour réessai.
- Nettoyage de la file après synchronisation réussie.

**Fichier modifié :** `frontend/src/composables/useSync.js`

### 1.5 Configuration Workbox

**Correction :**
- Ajout de `navigateFallback` pour la page hors ligne.
- Ajout de `networkTimeoutSeconds` (5s) pour le cache API.
- Exclusion des routes `/api/` du fallback.

**Fichier modifié :** `frontend/vite.config.js`

### 1.6 APK Android

**Statut :** L'APK a été compilé avec succès (`app-debug.apk`, 4.28 Mo) lors des travaux précédents.

---

## 2. Tests exécutés

### 2.1 Tests unitaires (frontend)
```
npm test → 35 tests passants, 0 échec
```

### 2.2 Tests e2e (backend)
```
npx jest --config ./jest.config.js → 7 tests passants, 0 échec
```

### 2.3 Build
- Frontend : ✅ réussi (45 entries, 841.25 KiB precache)
- Backend : ✅ 0 erreur

### 2.4 Test de sync manuel
- Sync pull : ✅ OK (6 clients, 130 produits, 0 commandes)
- Sync push : ✅ OK (opération APPLIQUEE, client créé en base)
- Vérification : ✅ Le client créé via sync existe bien en base

---

## 3. Anomalies restantes

| # | Anomalie | Priorité | Notes |
|---|---|---|---|
| 1 | Pas de page hors ligne dans le Service Worker | Moyenne | offline.html créée mais pas intégrée au SW |
| 2 | Pas de tests de sync automatisés | Moyenne | À ajouter au LOT 8 |
| 3 | Pas de gestion des conflits (last-write-wins) | Élevée | À implémenter au LOT 7 |
| 4 | APK non testé sur téléphone | Moyenne | À tester manuellement |

---

## 4. Fichiers modifiés

| Fichier | Modification |
|---|---|
| `frontend/vite.config.js` | navigateFallback, networkTimeoutSeconds |
| `frontend/src/composables/useSync.js` | Retry avec backoff exponentiel |
| `backend/src/modules/sync/sync.service.ts` | applyOperation réelle (commandes, clients, paiements) |
| `frontend/public/offline.html` | Page hors ligne créée |
| `frontend/public/icons/icon-192.png` | Icône PWA 192×192 |
| `frontend/public/icons/icon-512.png` | Icône PWA 512×512 |

---

*RAPPORT_LOT6.md — LOT 6 terminé le 2026-11-30.*
