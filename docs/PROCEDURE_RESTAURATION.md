# Procédure de restauration — CHAMS ENTREPRISE GROUPS

**Version :** 1.0
**Date :** 2026-11-30

---

## 1. Sauvegarde

### 1.1 Sauvegarde automatique
- Dump PostgreSQL quotidien (pg_dump) → stockage chiffré.
- WAL archiving pour point-in-time recovery.
- Rétention : 30 jours (quotidien), 12 mois (mensuel).

### 1.2 Sauvegarde manuelle
```bash
# Dump complet
pg_dump -U chams -d chams -F c -f backup_$(date +%Y%m%d).dump

# Export JSON (par tenant)
curl -X GET http://localhost:3000/api/v1/export/all -H "Authorization: Bearer <token>"
```

## 2. Restauration complète

### 2.1 Arrêter l'application
```bash
# Arrêter le backend
# Arrêter le frontend (si en dev)
```

### 2.2 Restaurer la base de données
```bash
# Supprimer la base existante (si nécessaire)
dropdb -U postgres chams

# Créer la base
createdb -U postgres -O chams chams

# Restaurer
pg_restore -U chams -d chams backup_20261130.dump
```

### 2.3 Vérifier l'intégrité
```bash
# Compter les enregistrements
psql -U chams -d chams -c "SELECT count(*) FROM clients;"
psql -U chams -d chams -c "SELECT count(*) FROM produits;"
psql -U chams -d chams -c "SELECT count(*) FROM commandes;"

# Vérifier les relations
psql -U chams -d chams -c "SELECT count(*) FROM commandes WHERE client_id NOT IN (SELECT id FROM clients);"
```

### 2.4 Redémarrer l'application
```bash
cd backend && npm run start:prod
cd frontend && npm run build && # servir dist/
```

### 2.5 Vérifier le fonctionnement
- Tester le login admin
- Tester le login client
- Vérifier le dashboard
- Vérifier les KPIs

## 3. Restauration par entreprise (si possible)

Si la base est multi-tenant, il est possible de restaurer les données d'une entreprise spécifique.

```bash
# Exporter les données d'un tenant
pg_dump -U chams -d chams -t clients -t produits -t commandes --data-only --where="tenant_id = 'xxx'" -f tenant_backup.sql

# Importer
psql -U chams -d chams -f tenant_backup.sql
```

## 4. Reprise après incident

### 4.1 Perte de données
1. Arrêter l'application
2. Identifier le dernier backup valide
3. Restaurer la base de données
4. Vérifier l'intégrité
5. Redémarrer l'application
6. Informer les utilisateurs

### 4.2 Corruption de données
1. Identifier les données corrompues
2. Restaurer depuis le dernier backup valide
3. Réappliquer les opérations manquantes (si possible)
4. Vérifier l'intégrité

### 4.3 Perte du serveur
1. Provisionner un nouveau serveur
2. Installer PostgreSQL
3. Restaurer la base de données
4. Déployer l'application
5. Configurer les DNS
6. Vérifier le fonctionnement

## 5. Objectifs de reprise

| Objectif | Valeur |
|---|---|
| RPO (Recovery Point Objective) | 1 heure |
| RTO (Recovery Time Objective) | 4 heures |

## 6. Checklist de restauration

- [ ] Sauvegarde identifiée
- [ ] Application arrêtée
- [ ] Base de données restaurée
- [ ] Intégrité vérifiée
- [ ] Application redémarrée
- [ ] Fonctionnement vérifié
- [ ] Utilisateurs informés

---

*Procédure de restauration — CHAMS ENTREPRISE GROUPS — v1.0*
