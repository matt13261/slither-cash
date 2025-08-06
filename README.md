# 🐍 Slither.cash - Jeu de compétition à argent réel

Un jeu mobile multi-joueurs inspiré de Slither.io où les compétences réelles déterminent les gains réels.

## 🎮 Concept du jeu

Slither.cash est un jeu de compétition basé sur les compétences où les joueurs contrôlent des serpents dans une arène 2D. Contrairement aux jeux de hasard, tous les résultats sont déterminés par l'habileté, les réflexes et la stratégie des joueurs.

### 🏆 Mécaniques principales
- **Contrôle en temps réel** : Mouvement fluide et réactif
- **Système de rooms** : 8 niveaux de mise (1€ à 100€)
- **Gains basés sur les compétences** : Collectez les gains des adversaires vaincus
- **Sortie sécurisée** : Quittez à tout moment pour conserver vos gains
- **Portefeuille intégré** : Gestion sécurisée des fonds

## 💰 Modèle économique

### 🎯 Rooms et mises
| Room | Mise d'entrée | Déblocage mensuel | Accès |
|------|---------------|-------------------|-------|
| Bronze | 1€ | Gratuit | Libre |
| Argent | 2€ | Gratuit | Libre |
| Or | 3€ | Gratuit | Libre |
| Platine | 5€ | Gratuit | Libre |
| Diamant | 10€ | 2€ | Premium |
| Émeraude | 20€ | 4€ | Premium |
| Rubis | 50€ | 10€ | Premium |
| Obsidienne | 100€ | 20€ | Premium |

### 🔐 Système de portefeuille
- **Rechargement sécurisé** : Dépôts via Stripe
- **KYC/AML** : Conformité réglementaire
- **Retraits vérifiés** : Processus sécurisé
- **Historique complet** : Traçabilité des transactions

## 🛡️ Conformité et sécurité

### 📋 Réglementaire
- ✅ Jeu de compétition basé sur les compétences
- ✅ Aucun élément de hasard (RNG)
- ✅ Conformité KYC/AML
- ✅ Protection des données (GDPR)

### 🔒 Sécurité technique
- 🔐 Chiffrement end-to-end
- 🛡️ Anti-bot et anti-triche
- 📊 Validation côté serveur
- 🚨 Surveillance des transactions

## 🏗️ Architecture technique

```
Slither.cash/
├── 📱 mobile/          # Application Flutter
├── 🔧 backend/         # API Node.js/Express
├── 🗄️ database/        # Schémas PostgreSQL
├── 🐳 docker/          # Configuration Docker
└── 📋 docs/           # Documentation
```

### 🚀 Technologies

#### Frontend (Mobile)
- **Flutter 3.16+** : Interface utilisateur
- **WebSocket** : Communication temps réel
- **Provider** : Gestion d'état
- **GetX** : Navigation et injection

#### Backend
- **Node.js 18+** : Runtime
- **Express.js** : API REST
- **Socket.io** : Communication temps réel
- **PostgreSQL** : Base de données principale
- **Redis** : Cache et sessions

#### Infrastructure
- **Docker** : Containerisation
- **Nginx** : Reverse proxy
- **Stripe** : Paiements
- **Sentry** : Monitoring d'erreurs

## 🎯 Fonctionnalités MVP

### ✅ Core Gameplay
- [x] Contrôle du serpent en temps réel
- [x] Collision et système de mort
- [x] Collecte des gains des adversaires
- [x] Sortie sécurisée avec gains

### ✅ Système économique
- [x] 8 rooms avec mises différentes
- [x] Système de déblocage mensuel
- [x] Portefeuille sécurisé
- [x] Retraits KYC/AML

### ✅ Multi-joueurs
- [x] Matchmaking intelligent
- [x] Synchronisation temps réel
- [x] Gestion des déconnexions
- [x] Anti-lag et optimisation

### ✅ Sécurité
- [x] Validation côté serveur
- [x] Détection de triche
- [x] Rate limiting
- [x] Chiffrement des données

## 🚀 Installation rapide

1. **Prérequis** : Voir [INSTALLBEFORE](./INSTALLBEFORE)
2. **Cloner** : `git clone https://github.com/votre-repo/slither.cash`
3. **Backend** : `cd backend && pnpm install && pnpm dev`
4. **Mobile** : `cd mobile && flutter pub get && flutter run`

## 📊 Métriques de performance

### Latence cible
- **Matchmaking** : < 2 secondes
- **Mouvement** : < 50ms
- **Collision** : < 100ms
- **Paiements** : < 5 secondes

### Scalabilité
- **Joueurs simultanés** : 10,000+
- **Rooms actives** : 500+
- **Transactions/sec** : 1,000+

## 🔮 Roadmap

### Phase 1 (MVP) - Q1 2024
- ✅ Core gameplay
- ✅ Système de rooms
- ✅ Portefeuille basique
- ✅ KYC/AML

### Phase 2 (Enhancement) - Q2 2024
- 🎯 Leaderboards
- 🎯 Skins et cosmétiques
- 🎯 Événements spéciaux
- 🎯 Mode équipe

### Phase 3 (Scale) - Q3 2024
- 🚀 Internationalisation
- 🚀 API publique
- 🚀 Marketplace de skins
- 🚀 Tournois

## 🤝 Contribution

### Développement
1. Fork le repository
2. Créer une branche feature
3. Implémenter les changements
4. Tests complets
5. Pull request

### Tests
```bash
# Backend
pnpm test
pnpm test:e2e

# Mobile
flutter test
flutter drive --target=test_driver/app.dart
```

## 📞 Support

- **Email** : support@slither.cash
- **Discord** : [Slither.cash Community](https://discord.gg/slithercash)
- **Documentation** : [docs.slither.cash](https://docs.slither.cash)

## 📄 Licence

Ce projet est sous licence MIT. Voir [LICENSE](./LICENSE) pour plus de détails.

---

**⚠️ Avertissement légal** : Ce jeu implique des mises d'argent réel. Jouez de manière responsable et uniquement avec des fonds que vous pouvez vous permettre de perdre. Les gains ne sont pas garantis et dépendent entièrement de vos compétences.

**🎯 Compétition basée sur les compétences** : Aucun élément de hasard n'intervient dans les résultats. Seules vos compétences déterminent vos gains.
