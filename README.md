# Chams Entreprise Groups — Plateforme SaaS

Plateforme de gestion et de distribution d'entreprise, multi-tenant, multi-appareils, en ligne et hors ligne.

## Structure du projet

```
chams-platform/
├── frontend/          # Vue.js 3 + Vite + Tailwind + PWA
├── backend/           # NestJS + Prisma + PostgreSQL
├── shared/            # Types TypeScript partagés
├── docs/              # PRD.md, TRD.md, API spec
├── scripts/           # Migration, seed, backup
└── docker-compose.yml # Environnement de dev
```

## Documentation

- [PRD.md](../PRD.md) — Product Requirements Document
- [TRD.md](../TRD.md) — Technical Requirements Document

## Démarrage rapide (développement)

### Frontend
```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest
```

### Backend
```bash
cd backend
npm install
npx prisma generate
npx prisma db push      # ou npx prisma migrate deploy en production
npx ts-node prisma/seed.ts
npm run start:dev       # http://localhost:3000 — Swagger : /api/docs
```

## État d'avancement

| Lot | Statut |
|---|---|
| Lot 1 — Fondations et sécurité | ✅ Terminé (PRD, TRD, auth JWT, RBAC, guards) |
| Lot 2 — Backend et données | ✅ Terminé (20 modules, 93 endpoints, 24 modèles Prisma, Docker) |
| Lot 3 — Espace client | ✅ Terminé (login, register, dashboard, commandes, nouvelle commande, solde, profil) |
| Lot 4 — Gestion commerciale | ✅ Terminé (recherche, score RFM, prévision stock, objectif, relances, notifications) |
| Lot 5 — Finance et comptabilité | ✅ Terminé (finances, trésorerie, comptabilité OHADA, vues admin) |
| Lot 6 — PWA et applications | ✅ Terminé (PWA, Workbox, offline DB, sync, indicateurs, APK) |
| Lot 7 — Intelligence et automatisation | ✅ Terminé (suggestions réapprovisionnement, commandes clients, clients à risque) |
| Lot 8 — Stabilisation et production | ✅ Terminé (Swagger, tests e2e, guide déploiement, sécurité) |
| Phase 1 — Documents & administration | ✅ Terminé (utilisateurs, paramètres, rapport mensuel, BL, proformas) |
| Phase 2 — Fonctions historiques | ✅ Terminé (WhatsApp, commandes fournisseur, tournées/livreur, proposition, exports CSV) |
| Refonte UI/UX — Phases 1.5 à 5 | ✅ Terminé — Phases 6/7 en cours |

> Détail de l'état réel et des chantiers restants : `../RAPPORT_ETAT_PROJET_2026-12-05.md`.

## Tests

```bash
# Frontend — 35 tests unitaires (calculs métier)
cd frontend && npm test

# Backend — 1 test unitaire
cd backend && npm test

# Backend — 40 tests e2e (auth, clients, isolation, comptabilité, phase 1, phase 2)
cd backend && npx jest --config ./test/jest-e2e.json --runInBand
```

> Les tests e2e nécessitent PostgreSQL et le seed de démonstration (`prisma/seed.ts`).

## Licence

Propriétaire — Chams Entreprise Groups.
