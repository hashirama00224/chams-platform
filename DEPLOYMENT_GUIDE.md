# GUIDE DE DÉPLOIEMENT PRODUCTION — CHAMS ENTREPRISE GROUPS

**Version :** 1.0  
**Date :** 2026-12-09  
**Cible :** Serveur Linux (Ubuntu 22.04/24.04) ou Windows Server 2019+  
**Stack :** NestJS (backend) + Vue 3/Vite (frontend) + PostgreSQL 16 + Redis 7

---

## 1. PRÉREQUIS SERVEUR

| Composant | Version minimale | Notes |
|---|---|---|
| Node.js | 20 LTS (20.10+) | `nvm install 20` recommandé |
| PostgreSQL | 16 | `postgresql-16` + `postgresql-client-16` |
| Redis | 7 | Pour sessions, cache, rate-limiting |
| Nginx | 1.24+ | Reverse proxy + SSL termination |
| PM2 | Latest | Process manager Node.js |
| Certbot | Latest | Certificats Let’s Encrypt |

### 1.1 Ports à ouvrir (firewall)
```
22/tcp   (SSH)
80/tcp   (HTTP → redirect HTTPS)
443/tcp  (HTTPS)
5432/tcp (PostgreSQL — **uniquement localhost / VPN interne**)
6379/tcp (Redis — **uniquement localhost**)
```

### 1.2 Utilisateur d’exécution
```bash
adduser --system --group --home /opt/chams --shell /bin/bash chams
usermod -aG chams $USER  # pour déploiement via votre user
```

---

## 2. BASE DE DONNÉES (PostgreSQL)

### 2.1 Création de la base et rôles
```bash
sudo -u postgres psql <<'SQL'
CREATE ROLE chams_app WITH LOGIN PASSWORD 'MOT_DE_PASSE_FORT_APP' NOINHERIT;
CREATE ROLE chams_admin WITH LOGIN PASSWORD 'MOT_DE_PASSE_FORT_ADMIN' CREATEDB;
CREATE DATABASE chams_prod OWNER chams_admin;
GRANT CONNECT ON DATABASE chams_prod TO chams_app;
\c chams_prod
GRANT USAGE ON SCHEMA public TO chams_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO chams_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO chams_app;
SQL
```

### 2.2 Activer RLS (Row Level Security) — **obligatoire (S0.6)**
Exécuter le script `backend/prisma/rls.sql` en tant que `chams_admin` :
```bash
sudo -u postgres psql -d chams_prod -f /opt/chams/backend/prisma/rls.sql
```
Puis créer la fonction `set_config('app.tenant_id', ...)` et les politiques FORCE RLS sur toutes les tables à `tenant_id` (le script le fait).

### 2.3 Vérifier l’extension `uuid-ossp` (si UUID généraés en SQL)
```bash
sudo -u postgres psql -d chams_prod -c "CREATE EXTENSION IF NOT EXISTS \"uuid-ossp\";"
```

---

## 3. REDIS

```bash
# /etc/redis/redis.conf
bind 127.0.0.1
protected-mode yes
requirepass MOT_DE_PASSE_REDIS_FORT
maxmemory 256mb
maxmemory-policy allkeys-lru
```
```bash
systemctl enable --now redis-server
```

---

## 4. VARIABLES D’ENVIRONNEMENT (BACKEND)

Créer `/opt/chams/backend/.env` (chmod 600, owner chams:chams) :

```env
# === APP ===
NODE_ENV=production
PORT=3000

# === DATABASE ===
# Rôle applicatif (RLS forcé, non owner, non superuser)
DATABASE_URL=postgresql://chams_app:MOT_DE_PASSE_FORT_APP@localhost:5432/chams_prod
# Rôle admin (migrations, seed, backup) — utilisé UNIQUEMENT par scripts CI/CD
DATABASE_URL_ADMIN=postgresql://chams_admin:MOT_DE_PASSE_FORT_ADMIN@localhost:5432/chams_prod

# === JWT ===
JWT_SECRET=GENERE_AVEC_OPENSSL_RAND_HEX_32
JWT_REFRESH_SECRET=GENERE_AVEC_OPENSSL_RAND_HEX_32_DIFFERENT

# === REDIS ===
REDIS_URL=redis://:MOT_DE_PASSE_REDIS_FORT@localhost:6379/0

# === CORS ===
CORS_ORIGINS=https://votre-domaine.com

# === TENANT ===
DEFAULT_TENANT_SLUG=chams-demo

# === EMAIL (optionnel) ===
SMTP_HOST=smtp.votre-fournisseur.com
SMTP_PORT=587
SMTP_USER=...
SMTP_PASS=...
EMAIL_FROM=Chams <no-reply@votre-domaine.com>
```

> ⚠️ **Générer les secrets** : `openssl rand -hex 32` (deux fois, valeurs différentes).

---

## 5. VARIABLES D’ENVIRONNEMENT (FRONTEND)

Créer `/opt/chams/frontend/.env.production` :

```env
VITE_API_URL=https://votre-domaine.com/api/v1
VITE_APP_NAME=CHAMS ENTREPRISE GROUPS
```

---

## 6. BUILD & DÉPLOIEMENT BACKEND

```bash
cd /opt/chams/backend
npm ci --omit=dev          # installe seulement prod deps
npx prisma generate        # génère Prisma Client
npx prisma migrate deploy  # applique migrations (S0.11)
npm run build              # nest build → dist/
```

### 6.1 Seed production (une seule fois, premier déploiement)
```bash
# Variables requises : ADMIN_EMAIL, ADMIN_PASSWORD, TENANT_SLUG, TENANT_NOM
ADMIN_EMAIL=admin@votre-domaine.com \
ADMIN_PASSWORD=MotDePasseAdminFort123! \
TENANT_SLUG=chams-demo \
TENANT_NOM="Chams Entreprise Groups" \
npm run seed:prod
```
> Crée **un seul admin** (pas de comptes démo), mot de passe depuis l’env, tenant configuré.

---

## 7. BUILD & DÉPLOIEMENT FRONTEND

```bash
cd /opt/chams/frontend
npm ci --omit=dev
npm run build              # Vite build → dist/ (PWA + Service Worker)
```

> Le dossier `dist/` est servi statiquement par Nginx.

---

## 8. CONFIGURATION NGINX

### 8.1 `/etc/nginx/sites-available/chams.conf`
```nginx
upstream chams_backend {
    server 127.0.0.1:3000;
    keepalive 32;
}

server {
    listen 80;
    server_name votre-domaine.com www.votre-domaine.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name votre-domaine.com www.votre-domaine.com;

    ssl_certificate     /etc/letsencrypt/live/votre-domaine.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/votre-domaine.com/privkey.pem;
    ssl_protocols       TLSv1.2 TLSv1.3;
    ssl_ciphers         HIGH:!aNULL:!MD5;

    # Security headers (CSP déjà géré par Helmet backend, mais défense en profondeur)
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Permissions-Policy "geolocation=(), microphone=(), camera=()" always;

    # Frontend (SPA + PWA)
    root /opt/chams/frontend/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
        # Cache assets longs (hash dans nom de fichier)
        location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff2?|ttf|eot)$ {
            expires 1y;
            add_header Cache-Control "public, immutable";
        }
        # Service Worker — pas de cache
        location /sw.js {
            add_header Cache-Control "no-store, no-cache, must-revalidate";
        }
    }

    # Backend API
    location /api/ {
        proxy_pass http://chams_backend;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 60s;
        proxy_send_timeout 60s;
        # WebSocket pour notifications temps réel si utilisé
        proxy_set_header Sec-WebSocket-Extensions $http_sec_websocket_extensions;
        proxy_set_header Sec-WebSocket-Key $http_sec_websocket_key;
        proxy_set_header Sec-WebSocket-Version $http_sec_websocket_version;
    }

    # Health check (optionnel)
    location /health {
        access_log off;
        return 200 "healthy\n";
        add_header Content-Type text/plain;
    }
}
```

### 8.2 Activer + Certificat SSL
```bash
ln -s /etc/nginx/sites-available/chams.conf /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx
certbot --nginx -d votre-domaine.com -d www.votre-domaine.com
```

---

## 9. PM2 (PROCESS MANAGER)

### 9.1 `/opt/chams/ecosystem.config.js`
```js
module.exports = {
  apps: [
    {
      name: 'chams-backend',
      cwd: '/opt/chams/backend',
      script: 'dist/src/main.js',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
      instances: 1,           // ou 'max' pour cluster mode (attention sessions Redis)
      exec_mode: 'fork',
      watch: false,
      max_memory_restart: '500M',
      error_file: '/var/log/chams/backend-error.log',
      out_file: '/var/log/chams/backend-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
    },
  ],
};
```

### 9.2 Démarrage + auto-start
```bash
mkdir -p /var/log/chams
chown -R chams:chams /var/log/chams
cd /opt/chams
pm2 start ecosystem.config.js
pm2 save
pm2 startup systemd -u chams --hp /opt/chams
# → exécuter la commande affichée en root pour activer au boot
```

---

## 10. SAUVEGARDE AUTOMATIQUE (S0.13)

### 10.1 Script de backup (déjà dans `scripts/backup.ps1` pour Windows, adapter en `.sh` pour Linux)
Créer `/opt/chams/scripts/backup.sh` :
```bash
#!/usr/bin/env bash
set -euo pipefail
DB_URL="${DATABASE_URL_ADMIN}"
BACKUP_DIR="/opt/chams/backups"
RETENTION_DAYS=30
mkdir -p "$BACKUP_DIR"
STAMP=$(date +%Y%m%d-%H%M%S)
FILE="${BACKUP_DIR}/chams_prod-${STAMP}.dump"
pg_dump "$DB_URL" -Fc -Z 6 -f "$FILE"
find "$BACKUP_DIR" -name 'chams_prod-*.dump' -mtime +$RETENTION_DAYS -delete
echo "OK $FILE"
```
```bash
chmod +x /opt/chams/scripts/backup.sh
```

### 10.2 Cron quotidien (02:00)
```bash
# crontab -u chams -e
0 2 * * * /opt/chams/scripts/backup.sh >> /var/log/chams/backup.log 2>&1
```

### 10.3 Test de restauration (mensuel)
Script `scripts/restore-test.ps1` adapté en `.sh` : restaure le dernier dump dans une base `chams_prod_restore_test`, compare les comptages des tables critiques, puis drop la base temporaire.

---

## 11. MONITORING & LOGS

| Outil | Usage |
|---|---|
| **Sentry** (DSN dans `.env`) | Erreurs backend + frontend |
| **PM2 logs** | `pm2 logs chams-backend` |
| **Nginx access/error** | `/var/log/nginx/` |
| **PostgreSQL** | `pg_stat_activity`, `pg_stat_statements` |
| **Redis** | `redis-cli INFO memory` |
| **Uptime** | UptimeRobot / Better Uptime sur `/health` |

---

## 12. CHECKLIST PRÉ-PRODUCTION

- [ ] Base `chams_prod` créée, rôles `chams_app` / `chams_admin`, RLS FORCE appliqué (`prisma/rls.sql`)
- [ ] `.env` backend + `.env.production` frontend renseignés, secrets forts, permissions 600
- [ ] `npm ci --omit=dev` + `prisma generate` + `prisma migrate deploy` + `npm run build` (backend)
- [ ] `npm run seed:prod` exécuté **une fois** (admin unique, pas de comptes démo)
- [ ] `npm ci --omit=dev` + `npm run build` (frontend) → `dist/` servi par Nginx
- [ ] Nginx configuré (SSL Let’s Encrypt, headers sécurité, proxy `/api/` → backend)
- [ ] PM2 lancé, `pm2 save` + `pm2 startup` configuré
- [ ] Backup quotidien cron + test restauration mensuel validé
- [ ] Sentry DSN configuré, health-check `/health` répond 200
- [ ] Firewall : seuls 80/443/22 exposés ; 5432/6379 **localhost only**
- [ ] Test complet : login admin, login client, création commande, paiement, export CSV, documents PDF

---

## 13. MISE À JOUR (DÉPLOIEMENT CONTINU)

```bash
# 1. Sauvegarde pré-déploiement
/opt/chams/scripts/backup.sh

# 2. Pull code
cd /opt/chams && git pull origin main

# 3. Backend
cd /opt/chams/backend
npm ci --omit=dev
npx prisma generate
npx prisma migrate deploy   # migrations seulement (pas db push)
npm run build
pm2 reload chams-backend

# 4. Frontend
cd /opt/chams/frontend
npm ci --omit=dev
npm run build
nginx -s reload   # recharge config + nouveaux assets statiques
```

> **Rollback** : `git checkout <ancien-tag>` + ré-exécuter étapes 3-4 + restaurer backup si migration destructive.

---

## 14. FICHIERS CRITIQUES À NE PAS PERDRE

| Fichier | Rôle |
|---|---|
| `backend/prisma/schema.prisma` | Schéma DB (source de vérité) |
| `backend/prisma/migrations/` | Historique migrations (S0.11) |
| `backend/prisma/rls.sql` | Politiques RLS FORCE (S0.6) |
| `backend/prisma/seed.prod.ts` | Seed production (admin unique) |
| `scripts/backup.sh` + `scripts/restore-test.sh` | Sauvegarde/restauration testées |
| `ecosystem.config.js` | Config PM2 |
| `/etc/nginx/sites-available/chams.conf` | Config Nginx |

---

## 15. CONTACT / SUPPORT

- **Repo** : privé (GitHub/GitLab)
- **Docs** : `docs/` (PRD, TRD, DESIGN_SYSTEM, PROCEDURE_RESTAURATION, DEPLOYMENT)
- **Admin par défaut** : email/mot de passe définis dans `seed:prod` (variables d’env)

---
