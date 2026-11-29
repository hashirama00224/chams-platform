# RAPPORT DE TESTS — LOT 1

**Date :** 2026-11-29
**Version :** 1.0

---

## 1. Tests unitaires (frontend)

### 1.1 Calculs métier (Vitest)

```
cd frontend && npm test
```

**Résultat :** 35 tests passants, 0 échec.

| Catégorie | Tests | Statut |
|---|---|---|
| Constantes fiscales (TVA, AIRSI) | 2 | ✅ |
| calcDetailProduit | 5 | ✅ |
| calcMargeLigne | 3 | ✅ |
| calcTotalCommande | 3 | ✅ |
| calcSoldeClient | 3 | ✅ |
| calcCreances | 2 | ✅ |
| calcStockDisponible | 2 | ✅ |
| statutStock | 3 | ✅ |
| calcKPIsFinanciers | 1 | ✅ |
| calcPrevisionStock | 3 | ✅ |
| calcScoreClient | 3 | ✅ |
| calcQteCommandeFournisseur | 2 | ✅ |
| sanitize (XSS) | 3 | ✅ |
| **Total** | **35** | **✅** |

### 1.2 Build frontend
```
cd frontend && npm run build
```
**Résultat :** ✅ Succès (370.20 KiB precache, sw.js généré)

---

## 2. Tests e2e (backend)

### 2.1 Configuration
```
cd backend
$env:DATABASE_URL = "postgresql://chams:chams@localhost:5432/chams"
$env:JWT_SECRET = "test-secret-lot1"
$env:JWT_REFRESH_SECRET = "test-refresh-secret-lot1"
npx jest --config ./jest.config.js
```

### 2.2 Résultats
**Résultat :** 7 tests passants, 0 échec.

| Fichier | Test | Statut |
|---|---|---|
| auth.spec.ts | should pass (placeholder) | ✅ |
| auth.e2e.spec.ts | should return 401 for invalid credentials | ✅ |
| auth.e2e.spec.ts | should return 400 for missing fields (login) | ✅ |
| auth.e2e.spec.ts | should return 400 for missing fields (register) | ✅ |
| clients.e2e.spec.ts | GET /clients - 401 without auth | ✅ |
| clients.e2e.spec.ts | GET /clients - 401 with invalid token | ✅ |
| clients.e2e.spec.ts | POST /clients - 401 without auth | ✅ |

### 2.3 Build backend
```
cd backend && npx nest build
```
**Résultat :** ✅ 0 erreur

---

## 3. Tests manuels

### 3.1 Login admin
- **Endpoint :** POST /api/v1/auth/login
- **Body :** { email: "admin@chams.ci", password: "Admin123!", tenantId: "a5ad29c1-..." }
- **Résultat :** ✅ 200 OK, accessToken + refreshToken retournés, cookie HttpOnly set

### 3.2 Login client
- **Endpoint :** POST /api/v1/auth/login
- **Body :** { email: "client@test.ci", password: "Client123!", tenantId: "a5ad29c1-..." }
- **Résultat :** ✅ 200 OK, accessToken + refreshToken retournés

### 3.3 Inscription avec injection de rôle
- **Endpoint :** POST /api/v1/auth/register
- **Body :** { email: "test@test.ci", password: "Test1234!", nom: "Test", prenom: "User", tenantId: "a5ad29c1-...", role: "ADMIN" }
- **Résultat :** ✅ Le champ `role` est ignoré (whitelist). Le compte est créé avec le rôle `CLIENT`.

### 3.4 Refresh token
- **Endpoint :** POST /api/v1/auth/refresh
- **Body :** { refreshToken: "..." }
- **Résultat :** ✅ Nouveau accessToken retourné. Ancien refresh token invalidé.

### 3.5 Logout
- **Endpoint :** POST /api/v1/auth/logout
- **Résultat :** ✅ Cookie supprimé. Refresh token supprimé de la base.

### 3.6 Liste clients (avec auth)
- **Endpoint :** GET /api/v1/clients
- **Header :** Authorization: Bearer <token>
- **Résultat :** ✅ 6 clients retournés

### 3.7 Liste produits (avec auth)
- **Endpoint :** GET /api/v1/produits
- **Header :** Authorization: Bearer <token>
- **Résultat :** ✅ 130 produits retournés

---

## 4. Tests de sécurité

### 4.1 Injection de rôle admin
- **Test :** Inscription avec `role: "ADMIN"`
- **Résultat :** ✅ Le rôle est forcé à `CLIENT`. L'injection est bloquée.

### 4.2 Accès sans authentification
- **Test :** GET /clients sans token
- **Résultat :** ✅ 401 Unauthorized

### 4.3 Token invalide
- **Test :** GET /clients avec token invalide
- **Résultat :** ✅ 401 Unauthorized

### 4.4 Champs manquants (validation)
- **Test :** POST /auth/login avec body vide
- **Résultat :** ✅ 400 Bad Request (validation DTO)

---

## 5. Anomalies restantes

| # | Anomalie | Priorité | Notes |
|---|---|---|---|
| 1 | RLS PostgreSQL non configuré au niveau DB | Élevée | À configurer au LOT 2 |
| 2 | Pas de tests d'isolation multi-tenant | Élevée | À écrire au LOT 2 |
| 3 | Pas de tests de propriété (ownership) | Moyenne | À écrire au LOT 2 |

---

## 6. Conclusion

Tous les tests passent. Les corrections de sécurité du LOT 1 sont fonctionnelles et vérifiées. Aucune régression n'a été détectée.

---

*RAPPORT_TESTS_LOT1.md — LOT 1 terminé le 2026-11-29.*
