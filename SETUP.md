# 🚀 Guide de démarrage rapide - Slither.cash

Ce guide vous permettra de configurer et lancer le projet Slither.cash en quelques minutes.

## 📋 Prérequis

Avant de commencer, assurez-vous d'avoir installé :

1. **Docker Desktop** (version 4.20+)
2. **WSL2** avec Ubuntu 22.04
3. **Flutter SDK** (version 3.16+)
4. **Node.js** (version 18.18+)
5. **pnpm** (version 8.6+)

Voir le fichier [INSTALLBEFORE](./INSTALLBEFORE) pour les instructions détaillées d'installation.

## 🎯 Démarrage rapide

### 1. Cloner le projet

```bash
git clone https://github.com/votre-repo/slither.cash.git
cd slither.cash
```

### 2. Configuration de l'environnement

Créez le fichier `.env` à la racine du projet :

```bash
# Copier le fichier d'exemple
cp .env.example .env

# Éditer les variables d'environnement
nano .env
```

Variables d'environnement requises :

```env
# Base de données
DATABASE_URL=postgresql://slither_user:slither_password@localhost:5432/slither_cash
REDIS_URL=redis://:redis_password@localhost:6379

# Sécurité
JWT_SECRET=your-super-secret-jwt-key-change-in-production

# Paiements (Stripe)
STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key
STRIPE_PUBLISHABLE_KEY=pk_test_your_stripe_publishable_key

# Frontend
FRONTEND_URL=http://localhost:8080

# Monitoring
SENTRY_DSN=your_sentry_dsn
```

### 3. Démarrer les services avec Docker

```bash
# Démarrer tous les services
docker-compose up -d

# Vérifier que tous les services sont démarrés
docker-compose ps
```

### 4. Initialiser la base de données

```bash
# Attendre que PostgreSQL soit prêt
sleep 10

# Exécuter les migrations
docker-compose exec backend pnpm migrate

# Insérer les données de test (optionnel)
docker-compose exec backend pnpm seed
```

### 5. Installer les dépendances du backend

```bash
cd backend
pnpm install
```

### 6. Installer les dépendances Flutter

```bash
cd ../mobile
flutter pub get
```

### 7. Lancer l'application mobile

```bash
# Vérifier que Flutter est configuré
flutter doctor

# Lancer l'application
flutter run
```

## 🎮 Tester l'application

### Backend API

- **URL** : http://localhost:3000
- **Health check** : http://localhost:3000/health
- **Documentation API** : http://localhost:3000/api-docs

### Monitoring

- **Grafana** : http://localhost:3001 (admin/admin)
- **Prometheus** : http://localhost:9090
- **Kibana** : http://localhost:5601

### Base de données

- **PostgreSQL** : localhost:5432
- **Redis** : localhost:6379

## 🧪 Tests

### Tests backend

```bash
cd backend
pnpm test
pnpm test:e2e
```

### Tests mobile

```bash
cd mobile
flutter test
flutter drive --target=test_driver/app.dart
```

### Tests avec Docker

```bash
# Lancer tous les tests
docker-compose --profile test up test-runner
```

## 🔧 Développement

### Mode développement

```bash
# Backend avec hot reload
cd backend
pnpm dev

# Mobile avec hot reload
cd mobile
flutter run
```

### Logs

```bash
# Voir les logs de tous les services
docker-compose logs -f

# Logs d'un service spécifique
docker-compose logs -f backend
docker-compose logs -f postgres
```

### Base de données

```bash
# Se connecter à PostgreSQL
docker-compose exec postgres psql -U slither_user -d slither_cash

# Voir les tables
\dt

# Requête d'exemple
SELECT * FROM users LIMIT 5;
```

## 🚨 Dépannage

### Problèmes courants

1. **Ports déjà utilisés**
   ```bash
   # Vérifier les ports utilisés
   netstat -ano | findstr :3000
   
   # Arrêter les services
   docker-compose down
   ```

2. **Base de données non accessible**
   ```bash
   # Redémarrer PostgreSQL
   docker-compose restart postgres
   
   # Vérifier les logs
   docker-compose logs postgres
   ```

3. **Flutter ne se connecte pas**
   ```bash
   # Vérifier la connectivité
   curl http://localhost:3000/health
   
   # Redémarrer le backend
   docker-compose restart backend
   ```

4. **Erreurs de dépendances**
   ```bash
   # Nettoyer les caches
   flutter clean
   flutter pub get
   
   # Nettoyer Docker
   docker system prune -a
   ```

### Commandes utiles

```bash
# Redémarrer tous les services
docker-compose restart

# Arrêter tous les services
docker-compose down

# Reconstruire les images
docker-compose build --no-cache

# Nettoyer les volumes
docker-compose down -v

# Voir l'utilisation des ressources
docker stats
```

## 📊 Monitoring et logs

### Métriques de performance

- **Latence API** : < 100ms
- **Temps de réponse** : < 2s
- **Disponibilité** : 99.9%

### Logs importants

```bash
# Logs du backend
docker-compose logs -f backend

# Logs de la base de données
docker-compose logs -f postgres

# Logs Redis
docker-compose logs -f redis
```

## 🔒 Sécurité

### Variables d'environnement sensibles

- `JWT_SECRET` : Clé secrète pour les tokens JWT
- `STRIPE_SECRET_KEY` : Clé secrète Stripe
- `DATABASE_URL` : URL de la base de données

### Bonnes pratiques

1. **Ne jamais commiter** les fichiers `.env`
2. **Changer les mots de passe** par défaut
3. **Utiliser HTTPS** en production
4. **Activer l'authentification** à deux facteurs

## 🚀 Déploiement

### Environnement de production

```bash
# Build de production
docker-compose -f docker-compose.prod.yml up -d

# Variables d'environnement de production
cp .env.production .env
```

### Configuration serveur

- **CPU** : 4 cores minimum
- **RAM** : 8GB minimum
- **Stockage** : 100GB SSD
- **Bande passante** : 100 Mbps

## 📞 Support

- **Documentation** : [docs.slither.cash](https://docs.slither.cash)
- **Issues** : [GitHub Issues](https://github.com/slither-cash/issues)
- **Discord** : [Slither.cash Community](https://discord.gg/slithercash)

## 🎯 Prochaines étapes

1. **Configurer Stripe** pour les paiements
2. **Configurer Sentry** pour le monitoring
3. **Tester les fonctionnalités** principales
4. **Configurer les notifications** push
5. **Optimiser les performances**

---

**🎮 Bon jeu !** Votre application Slither.cash est maintenant prête à être utilisée.
