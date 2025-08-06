const express = require('express');
const { createServer } = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const slowDown = require('express-slow-down');
require('dotenv').config();

// Import des middlewares et routes
const { errorHandler } = require('./middleware/errorHandler');
const { authMiddleware } = require('./middleware/auth');
const { validateRequest } = require('./middleware/validation');

// Import des routes
const authRoutes = require('./routes/auth');
const gameRoutes = require('./routes/game');
const walletRoutes = require('./routes/wallet');
const roomRoutes = require('./routes/rooms');
const adminRoutes = require('./routes/admin');

// Import des services
const { initializeDatabase } = require('./services/database');
const { initializeRedis } = require('./services/redis');
const { initializeSocketHandlers } = require('./services/socket');
const { initializeGameEngine } = require('./services/gameEngine');
const { initializeSentry } = require('./services/monitoring');

// Import du logger
const logger = require('./utils/logger');

const app = express();
const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || "http://localhost:8080",
    methods: ["GET", "POST"],
    credentials: true
  },
  transports: ['websocket', 'polling'],
  pingTimeout: 60000,
  pingInterval: 25000
});

// Configuration de la sécurité
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "wss:", "ws:"]
    }
  }
}));

// Configuration CORS
app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:8080",
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limite par IP
  message: {
    error: 'Trop de requêtes depuis cette IP, veuillez réessayer plus tard.'
  },
  standardHeaders: true,
  legacyHeaders: false
});

// Slow down pour les requêtes répétées
const speedLimiter = slowDown({
  windowMs: 15 * 60 * 1000, // 15 minutes
  delayAfter: 50, // permettre 50 requêtes par 15 minutes
  delayMs: 500 // ajouter 500ms de délai par requête après la limite
});

app.use(limiter);
app.use(speedLimiter);

// Middlewares de base
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Middleware de logging
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path} - ${req.ip}`);
  next();
});

// Routes publiques
app.use('/api/auth', authRoutes);
app.use('/api/game', gameRoutes);
app.use('/api/rooms', roomRoutes);

// Routes protégées
app.use('/api/wallet', authMiddleware, walletRoutes);
app.use('/api/admin', authMiddleware, adminRoutes);

// Route de santé
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: process.env.npm_package_version || '1.0.0'
  });
});

// Route 404
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Route non trouvée',
    path: req.originalUrl
  });
});

// Middleware de gestion d'erreurs
app.use(errorHandler);

// Initialisation des services
async function initializeServices() {
  try {
    // Initialiser Sentry pour le monitoring
    initializeSentry();

    // Initialiser la base de données
    await initializeDatabase();
    logger.info('✅ Base de données initialisée');

    // Initialiser Redis
    await initializeRedis();
    logger.info('✅ Redis initialisé');

    // Initialiser le moteur de jeu
    await initializeGameEngine();
    logger.info('✅ Moteur de jeu initialisé');

    // Initialiser les handlers Socket.io
    initializeSocketHandlers(io);
    logger.info('✅ Socket.io initialisé');

    logger.info('🚀 Tous les services initialisés avec succès');
  } catch (error) {
    logger.error('❌ Erreur lors de l\'initialisation des services:', error);
    process.exit(1);
  }
}

// Gestion des signaux d'arrêt
process.on('SIGTERM', () => {
  logger.info('SIGTERM reçu, arrêt gracieux...');
  server.close(() => {
    logger.info('Serveur fermé');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('SIGINT reçu, arrêt gracieux...');
  server.close(() => {
    logger.info('Serveur fermé');
    process.exit(0);
  });
});

// Gestion des erreurs non capturées
process.on('uncaughtException', (error) => {
  logger.error('Erreur non capturée:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Promesse rejetée non gérée:', reason);
  process.exit(1);
});

// Démarrage du serveur
const PORT = process.env.PORT || 3000;

async function startServer() {
  await initializeServices();
  
  server.listen(PORT, () => {
    logger.info(`🎮 Serveur Slither.cash démarré sur le port ${PORT}`);
    logger.info(`📱 Mode: ${process.env.NODE_ENV || 'development'}`);
    logger.info(`🔗 URL: http://localhost:${PORT}`);
    logger.info(`📊 Health check: http://localhost:${PORT}/health`);
  });
}

startServer().catch((error) => {
  logger.error('❌ Erreur lors du démarrage du serveur:', error);
  process.exit(1);
});

module.exports = { app, server, io };
