# Guide Administrateur — CHAMS ENTREPRISE GROUPS

**Version :** 1.0
**Date :** 2026-11-30

---

## 1. Introduction

Ce guide est destiné aux administrateurs de la plateforme CHAMS ENTREPRISE GROUPS. Il explique comment configurer et gérer l'application.

## 2. Installation

### 2.1 Prérequis
- Node.js 20 LTS
- PostgreSQL 16
- Docker + Docker Compose (optionnel)

### 2.2 Installation du backend
```bash
cd backend
npm install
npx prisma generate
npx prisma db push
npx ts-node prisma/seed.ts
npm run start:dev
```

### 2.3 Installation du frontend
```bash
cd frontend
npm install
npm run dev
```

### 2.4 Variables d'environnement
Copier `backend/.env.example` en `backend/.env` et remplir :
- `DATABASE_URL` : connexion PostgreSQL
- `JWT_SECRET` : secret JWT (générer avec `openssl rand -hex 32`)
- `JWT_REFRESH_SECRET` : secret refresh (générer avec `openssl rand -hex 32`)
- `CORS_ORIGINS` : origines autorisées

## 3. Gestion des utilisateurs

### 3.1 Rôles disponibles
- SUPER_ADMIN : gestion de la plateforme
- ADMIN : pilotage de l'entreprise
- DIRECTEUR : vision stratégique
- COMMERCIAL : clients, commandes
- COMPTABLE : finances, comptabilité
- GESTIONNAIRE_STOCK : produits, stocks
- CAISSIER : encaissements
- PREPARATEUR : préparation commandes
- LIVREUR : tournées
- CLIENT : portail client

### 3.2 Création d'un utilisateur
1. Aller dans le module approprié
2. Utiliser l'endpoint `POST /users` (protégé par RBAC)
3. Assigner le rôle et le tenant

### 3.3 Association client-compte
L'administrateur peut associer un compte web à une fiche client existante sans créer de doublon.

## 4. Gestion des données

### 4.1 Sauvegarde
```bash
# Export manuel
curl -X POST http://localhost:3000/api/v1/export/clients

# Sauvegarde base de données
pg_dump -U chams -d chams -F c -f backup.dump
```

### 4.2 Restauration
```bash
pg_restore -U chams -d chams backup.dump
```

### 4.3 Migration des données
Utiliser le script `scripts/migrate-data.ts` pour migrer depuis l'ancienne application (localStorage).

## 5. Configuration

### 5.1 Paramètres fiscaux
- TVA : 18% (paramétrable)
- AIRSI : 5% (paramétrable)

### 5.2 Plan comptable
- Plan OHADA paramétrable par tenant.
- Journaux : VTE, ACH, CAI, BAN, OD.

### 5.3 Notifications
- Canaux : IN_APP, EMAIL, SMS, WHATSAPP, PUSH.
- Templates personnalisables.

## 6. Monitoring

### 6.1 Logs
- Backend : Pino (JSON structuré)
- Frontend : Console (dev), Sentry (prod)

### 6.2 Santé du système
- Vérifier `/api/v1/auth/login` pour tester l'API
- Vérifier la connexion PostgreSQL
- Vérifier le Service Worker (PWA)

## 7. Dépannage

### 7.1 Le backend ne démarre pas
- Vérifier `DATABASE_URL`
- Vérifier que PostgreSQL est démarré
- Vérifier les logs

### 7.2 Le frontend ne se connecte pas
- Vérifier `VITE_API_URL`
- Vérifier CORS
- Vérifier que le backend est démarré

### 7.3 Erreur d'authentification
- Vérifier `JWT_SECRET` et `JWT_REFRESH_SECRET`
- Vérifier que le tenant existe
- Vérifier que l'utilisateur est actif

---

*Guide administrateur — CHAMS ENTREPRISE GROUPS — v1.0*
