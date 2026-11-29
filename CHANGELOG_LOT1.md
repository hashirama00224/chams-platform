# CHANGELOG — LOT 1 : Sécurité et intégrité des données

**Date :** 2026-11-29
**Branche :** lot1-securite
**Version :** 1.0

---

## Modifications

### Sécurité

- **[SECURITY]** Suppression du champ `role` du DTO `RegisterDto` — empêche l'injection de rôle admin lors de l'inscription publique.
- **[SECURITY]** Rôle forcé à `CLIENT` dans `AuthService.register()` — tout compte créé via l'inscription publique est un client.
- **[SECURITY]** Ajout de `cookie-parser` dans `main.ts` — support des cookies HttpOnly.
- **[SECURITY]** Refresh token stocké dans un cookie `HttpOnly`, `Secure`, `SameSite=Strict` — protection XSS.
- **[SECURITY]** Suppression des valeurs par défaut pour `JWT_SECRET` et `JWT_REFRESH_SECRET` — le serveur s'arrête si ces variables sont manquantes.
- **[SECURITY]** Validation des variables d'environnement au démarrage — arrêt si `DATABASE_URL`, `JWT_SECRET` ou `JWT_REFRESH_SECRET` manquants.
- **[SECURITY]** Création de `OwnershipGuard` — vérification de propriété sur les ressources.
- **[SECURITY]** Application de `OwnershipGuard` sur `ClientsController` et `CommandesController`.
- **[SECURITY]** Vérification de propriété dans `CommandesController.findOne` — un client ne peut voir que ses propres commandes.
- **[SECURITY]** Vérification de propriété dans `ClientsController.findOne` — un client ne peut voir que sa propre fiche.

### DTOs et validation

- **[DTO]** Création de `LoginDto` avec `class-validator` (email, password, tenantId).
- **[DTO]** Création de `RegisterDto` avec `class-validator` (email, password, nom, prenom, tenantId) — sans champ `role`.
- **[DTO]** Application des DTOs dans `AuthController` (remplacement de `@Body() body: any`).

### Infrastructure

- **[DOCKER]** Remplacement de MariaDB par PostgreSQL dans `docker-compose.yml`.
- **[DOCKER]** Harmonisation avec le schéma Prisma (PostgreSQL).
- **[ENV]** Création de `backend/.env.example` avec documentation des variables.

### Compatibilité

- **[COMPAT]** Le refresh token est retourné dans le body (pour Android/Capacitor) ET dans le cookie (pour Web/PWA).
- **[COMPAT]** L'endpoint `/auth/refresh` lit le token depuis le cookie (web) ou le body (Android).
- **[COMPAT]** L'endpoint `/auth/logout` supprime le cookie et le token en base.

---

## Fichiers modifiés

| Fichier | Modification |
|---|---|
| `backend/src/modules/auth/dto/register.dto.ts` | Suppression du champ `role` |
| `backend/src/modules/auth/auth.service.ts` | Rôle forcé à `'CLIENT'` |
| `backend/src/modules/auth/auth.controller.ts` | Cookies HttpOnly + refresh depuis cookie/body |
| `backend/src/modules/auth/auth.module.ts` | Suppression valeur par défaut JWT_SECRET |
| `backend/src/modules/auth/jwt.strategy.ts` | Suppression valeur par défaut JWT_SECRET |
| `backend/src/main.ts` | Validation env vars + cookie-parser |
| `backend/src/modules/clients/clients.controller.ts` | OwnershipGuard + import |
| `backend/src/modules/commandes/commandes.controller.ts` | OwnershipGuard + vérification propriété |
| `docker-compose.yml` | PostgreSQL au lieu de MariaDB |

## Fichiers créés

| Fichier | Description |
|---|---|
| `backend/src/common/guards/ownership.guard.ts` | Guard de vérification de propriété |
| `backend/src/modules/auth/dto/login.dto.ts` | DTO de connexion |
| `backend/src/modules/auth/dto/register.dto.ts` | DTO d'inscription (sans rôle) |
| `backend/.env.example` | Template des variables d'environnement |

---

## Tests

- Tests unitaires (frontend) : 35/35 passants
- Tests e2e (backend) : 7/7 passants
- Build backend : 0 erreur
- Build frontend : réussi

---

*CHANGELOG_LOT1.md — LOT 1 terminé le 2026-11-29.*
