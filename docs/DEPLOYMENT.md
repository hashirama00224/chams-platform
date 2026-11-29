# Guide de déploiement — Chams Entreprise Groups

## Environnements

### 1. Développement
```bash
# Backend
cd backend
npm install
npx prisma generate
npx prisma db push
npx ts-node prisma/seed.ts
npm run start:dev

# Frontend
cd frontend
npm install
npm run dev
```

### 2. Production

#### Prérequis
- Node.js 20 LTS
- PostgreSQL 16 (ou MariaDB 11)
- Docker + Docker Compose
- Nom de domaine avec certificat HTTPS

#### Backend
```bash
cd backend
npm install --production
npx prisma generate
npx prisma migrate deploy
npm run build
npm run start:prod
```

#### Frontend
```bash
cd frontend
npm install
npm run build
# Servir le dossier dist/ avec Nginx ou un CDN
```

#### Docker (production)
```bash
docker compose -f docker-compose.prod.yml up -d
```

### 3. Variables d'environnement (production)
```env
NODE_ENV=production
PORT=3000
DATABASE_URL=postgresql://user:password@host:5432/chams
JWT_SECRET=<secret-fort-256-bits>
JWT_REFRESH_SECRET=<secret-fort-256-bits>
CORS_ORIGINS=https://app.chams-entreprise.com
```

### 4. Checklist de sécurité pré-production
- [ ] Mots de passe hashés (bcrypt/argon2)
- [ ] HTTPS activé
- [ ] CORS configuré (whitelist)
- [ ] Rate limiting activé
- [ ] Helmet activé
- [ ] Variables d'environnement sécurisées
- [ ] Sauvegardes automatiques configurées
- [ ] Monitoring (Sentry) configuré
- [ ] Tests d'intégration passants
- [ ] Audit de sécurité effectué

### 5. Procédure de restauration
1. Arrêter l'application
2. Restaurer la base de données depuis le dernier backup
3. Vérifier l'intégrité des données
4. Redémarrer l'application
5. Vérifier les logs

### 6. Mises à jour
1. Sauvegarder la base de données
2. Déployer le nouveau code
3. Exécuter les migrations (`prisma migrate deploy`)
4. Redémarrer l'application
5. Vérifier les logs et le fonctionnement
6. En cas de problème : rollback (restaurer le backup + l'ancien code)
```

### 7. Monitoring
- **Erreurs** : Sentry (frontend + backend)
- **Métriques** : Grafana + Prometheus
- **Logs** : Loki
- **Uptime** : UptimeRobot
- **Alertes** : Slack / e-mail
