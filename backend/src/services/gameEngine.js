const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');
const { getRedisClient } = require('./redis');
const { getDatabase } = require('./database');

class GameEngine {
  constructor() {
    this.games = new Map(); // Map des parties actives
    this.players = new Map(); // Map des joueurs connectés
    this.rooms = new Map(); // Map des rooms avec leurs configurations
    
    // Configuration des rooms
    this.initializeRooms();
    
    // Paramètres du jeu
    this.gameConfig = {
      arenaSize: { width: 2000, height: 2000 },
      playerSpeed: 2,
      playerSize: 10,
      foodSize: 5,
      maxPlayersPerRoom: 50,
      gameTickRate: 60, // FPS
      collisionDistance: 15,
      foodSpawnRate: 100, // ms
      maxFoodPerRoom: 200
    };
  }

  initializeRooms() {
    const roomConfigs = [
      { id: 'bronze', name: 'Bronze', stake: 1, unlockFee: 0, color: '#CD7F32' },
      { id: 'silver', name: 'Argent', stake: 2, unlockFee: 0, color: '#C0C0C0' },
      { id: 'gold', name: 'Or', stake: 3, unlockFee: 0, color: '#FFD700' },
      { id: 'platinum', name: 'Platine', stake: 5, unlockFee: 0, color: '#E5E4E2' },
      { id: 'diamond', name: 'Diamant', stake: 10, unlockFee: 2, color: '#B9F2FF' },
      { id: 'emerald', name: 'Émeraude', stake: 20, unlockFee: 4, color: '#50C878' },
      { id: 'ruby', name: 'Rubis', stake: 50, unlockFee: 10, color: '#E0115F' },
      { id: 'obsidian', name: 'Obsidienne', stake: 100, unlockFee: 20, color: '#000000' }
    ];

    roomConfigs.forEach(config => {
      this.rooms.set(config.id, {
        ...config,
        players: new Set(),
        food: new Map(),
        gameState: 'waiting', // waiting, active, finished
        createdAt: Date.now(),
        lastActivity: Date.now()
      });
    });
  }

  // Créer une nouvelle partie dans une room
  createGame(roomId) {
    const room = this.rooms.get(roomId);
    if (!room) {
      throw new Error(`Room ${roomId} non trouvée`);
    }

    const gameId = uuidv4();
    const game = {
      id: gameId,
      roomId,
      players: new Map(),
      food: new Map(),
      state: 'waiting',
      createdAt: Date.now(),
      lastTick: Date.now(),
      tickInterval: null,
      foodSpawnInterval: null
    };

    this.games.set(gameId, game);
    logger.info(`🎮 Nouvelle partie créée: ${gameId} dans room ${roomId}`);
    
    return game;
  }

  // Ajouter un joueur à une partie
  addPlayerToGame(gameId, playerData) {
    const game = this.games.get(gameId);
    if (!game) {
      throw new Error(`Partie ${gameId} non trouvée`);
    }

    const player = {
      id: playerData.id,
      username: playerData.username,
      position: this.getRandomSpawnPosition(),
      velocity: { x: 0, y: 0 },
      size: this.gameConfig.playerSize,
      score: 0,
      earnings: 0,
      stake: playerData.stake,
      isAlive: true,
      lastUpdate: Date.now(),
      segments: [], // Segments du serpent
      color: this.generatePlayerColor(),
      kills: 0,
      deaths: 0
    };

    game.players.set(player.id, player);
    this.players.set(player.id, { gameId, roomId: game.roomId });

    logger.info(`👤 Joueur ${player.username} ajouté à la partie ${gameId}`);
    return player;
  }

  // Retirer un joueur d'une partie
  removePlayerFromGame(gameId, playerId) {
    const game = this.games.get(gameId);
    if (!game) return;

    const player = game.players.get(playerId);
    if (!player) return;

    // Calculer les gains si le joueur est vivant
    if (player.isAlive && player.earnings > 0) {
      this.processPlayerExit(player, game);
    }

    game.players.delete(playerId);
    this.players.delete(playerId);

    logger.info(`👤 Joueur ${player.username} retiré de la partie ${gameId}`);
  }

  // Traiter la sortie d'un joueur
  async processPlayerExit(player, game) {
    try {
      const db = getDatabase();
      
      // Créditer le portefeuille du joueur
      await db('wallets')
        .where('user_id', player.id)
        .increment('balance', player.earnings);

      // Enregistrer la transaction
      await db('transactions').insert({
        user_id: player.id,
        type: 'game_exit',
        amount: player.earnings,
        game_id: game.id,
        room_id: game.roomId,
        status: 'completed',
        created_at: new Date()
      });

      logger.info(`💰 Joueur ${player.username} a gagné ${player.earnings}€`);
    } catch (error) {
      logger.error('Erreur lors du traitement de sortie:', error);
    }
  }

  // Mettre à jour la position d'un joueur
  updatePlayerPosition(gameId, playerId, newPosition, velocity) {
    const game = this.games.get(gameId);
    if (!game) return;

    const player = game.players.get(playerId);
    if (!player || !player.isAlive) return;

    // Validation de la position
    if (!this.isValidPosition(newPosition)) {
      logger.warn(`Position invalide pour le joueur ${playerId}:`, newPosition);
      return;
    }

    // Mettre à jour la position
    player.position = newPosition;
    player.velocity = velocity;
    player.lastUpdate = Date.now();

    // Mettre à jour les segments du serpent
    this.updateSnakeSegments(player);

    // Vérifier les collisions
    this.checkCollisions(game, player);
  }

  // Mettre à jour les segments du serpent
  updateSnakeSegments(player) {
    // Ajouter la nouvelle position à la tête
    player.segments.unshift({ ...player.position });
    
    // Maintenir la longueur basée sur le score
    const maxSegments = Math.max(10, Math.floor(player.score / 10));
    if (player.segments.length > maxSegments) {
      player.segments = player.segments.slice(0, maxSegments);
    }
  }

  // Vérifier les collisions
  checkCollisions(game, player) {
    // Collision avec d'autres joueurs
    for (const [otherId, otherPlayer] of game.players) {
      if (otherId === player.id || !otherPlayer.isAlive) continue;

      const distance = this.calculateDistance(player.position, otherPlayer.position);
      if (distance < this.gameConfig.collisionDistance) {
        this.handlePlayerCollision(game, player, otherPlayer);
      }
    }

    // Collision avec la nourriture
    for (const [foodId, food] of game.food) {
      const distance = this.calculateDistance(player.position, food.position);
      if (distance < this.gameConfig.playerSize + this.gameConfig.foodSize) {
        this.handleFoodCollection(game, player, foodId, food);
      }
    }
  }

  // Gérer la collision entre joueurs
  handlePlayerCollision(game, player1, player2) {
    // Le joueur avec le plus grand score gagne
    if (player1.score > player2.score) {
      this.killPlayer(game, player2, player1);
    } else if (player2.score > player1.score) {
      this.killPlayer(game, player1, player2);
    } else {
      // En cas d'égalité, les deux meurent
      this.killPlayer(game, player1, null);
      this.killPlayer(game, player2, null);
    }
  }

  // Tuer un joueur
  killPlayer(game, player, killer) {
    if (!player.isAlive) return;

    player.isAlive = false;
    player.deaths++;

    // Calculer les gains
    const earnings = player.stake + player.earnings;
    
    if (killer) {
      killer.earnings += earnings;
      killer.kills++;
      killer.score += player.score;
      
      logger.info(`💀 ${killer.username} a tué ${player.username} et gagné ${earnings}€`);
    } else {
      // Le joueur meurt sans tueur (collision avec le bord, etc.)
      logger.info(`💀 ${player.username} est mort sans tueur`);
    }

    // Créer de la nourriture à partir du corps du joueur
    this.createFoodFromPlayer(game, player);

    // Notifier les clients
    this.broadcastPlayerDeath(game, player, killer);
  }

  // Créer de la nourriture à partir d'un joueur mort
  createFoodFromPlayer(game, player) {
    const foodCount = Math.max(5, Math.floor(player.score / 20));
    
    for (let i = 0; i < foodCount; i++) {
      const foodId = uuidv4();
      const food = {
        id: foodId,
        position: this.getRandomPositionNear(player.position),
        value: Math.max(1, Math.floor(player.earnings / foodCount)),
        type: 'player_drop',
        createdAt: Date.now()
      };
      
      game.food.set(foodId, food);
    }
  }

  // Gérer la collecte de nourriture
  handleFoodCollection(game, player, foodId, food) {
    // Supprimer la nourriture
    game.food.delete(foodId);
    
    // Augmenter le score et les gains
    player.score += 10;
    player.earnings += food.value;
    
    // Augmenter la taille du joueur
    player.size = Math.min(50, player.size + 0.5);
    
    logger.info(`🍎 ${player.username} a collecté de la nourriture (+${food.value}€)`);
  }

  // Générer de la nourriture aléatoire
  spawnRandomFood(game) {
    if (game.food.size >= this.gameConfig.maxFoodPerRoom) return;

    const foodId = uuidv4();
    const food = {
      id: foodId,
      position: this.getRandomSpawnPosition(),
      value: Math.floor(Math.random() * 5) + 1,
      type: 'random',
      createdAt: Date.now()
    };

    game.food.set(foodId, food);
  }

  // Obtenir une position de spawn aléatoire
  getRandomSpawnPosition() {
    const margin = 100;
    return {
      x: Math.random() * (this.gameConfig.arenaSize.width - 2 * margin) + margin,
      y: Math.random() * (this.gameConfig.arenaSize.height - 2 * margin) + margin
    };
  }

  // Obtenir une position aléatoire près d'un point
  getRandomPositionNear(position) {
    const radius = 50;
    const angle = Math.random() * 2 * Math.PI;
    const distance = Math.random() * radius;
    
    return {
      x: position.x + Math.cos(angle) * distance,
      y: position.y + Math.sin(angle) * distance
    };
  }

  // Valider une position
  isValidPosition(position) {
    return position.x >= 0 && 
           position.x <= this.gameConfig.arenaSize.width &&
           position.y >= 0 && 
           position.y <= this.gameConfig.arenaSize.height;
  }

  // Calculer la distance entre deux points
  calculateDistance(pos1, pos2) {
    const dx = pos1.x - pos2.x;
    const dy = pos1.y - pos2.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  // Générer une couleur aléatoire pour un joueur
  generatePlayerColor() {
    const colors = [
      '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4',
      '#FFEAA7', '#DDA0DD', '#98D8C8', '#F7DC6F',
      '#BB8FCE', '#85C1E9', '#F8C471', '#82E0AA'
    ];
    return colors[Math.floor(Math.random() * colors.length)];
  }

  // Diffuser la mort d'un joueur
  broadcastPlayerDeath(game, player, killer) {
    // Cette méthode sera appelée par le service Socket.io
    // pour notifier tous les clients de la mort
  }

  // Obtenir l'état du jeu pour un joueur
  getGameStateForPlayer(gameId, playerId) {
    const game = this.games.get(gameId);
    if (!game) return null;

    const player = game.players.get(playerId);
    if (!player) return null;

    // Filtrer les données sensibles
    const otherPlayers = Array.from(game.players.values())
      .filter(p => p.id !== playerId)
      .map(p => ({
        id: p.id,
        username: p.username,
        position: p.position,
        size: p.size,
        score: p.score,
        color: p.color,
        segments: p.segments.slice(0, 10) // Limiter les segments pour la performance
      }));

    return {
      gameId: game.id,
      player: {
        id: player.id,
        username: player.username,
        position: player.position,
        size: player.size,
        score: player.score,
        earnings: player.earnings,
        color: player.color,
        segments: player.segments
      },
      otherPlayers,
      food: Array.from(game.food.values()),
      arenaSize: this.gameConfig.arenaSize,
      timestamp: Date.now()
    };
  }

  // Nettoyer les parties inactives
  cleanupInactiveGames() {
    const now = Date.now();
    const inactiveThreshold = 5 * 60 * 1000; // 5 minutes

    for (const [gameId, game] of this.games) {
      if (now - game.lastTick > inactiveThreshold && game.players.size === 0) {
        this.games.delete(gameId);
        logger.info(`🧹 Partie ${gameId} nettoyée (inactive)`);
      }
    }
  }

  // Obtenir les statistiques du jeu
  getGameStats(gameId) {
    const game = this.games.get(gameId);
    if (!game) return null;

    const players = Array.from(game.players.values());
    const alivePlayers = players.filter(p => p.isAlive);
    const totalEarnings = players.reduce((sum, p) => sum + p.earnings, 0);

    return {
      totalPlayers: players.length,
      alivePlayers: alivePlayers.length,
      totalFood: game.food.size,
      totalEarnings,
      gameDuration: Date.now() - game.createdAt
    };
  }
}

// Instance singleton du moteur de jeu
let gameEngineInstance = null;

function initializeGameEngine() {
  if (!gameEngineInstance) {
    gameEngineInstance = new GameEngine();
    
    // Démarrer le nettoyage périodique
    setInterval(() => {
      gameEngineInstance.cleanupInactiveGames();
    }, 60000); // Toutes les minutes
    
    logger.info('🎮 Moteur de jeu initialisé');
  }
  return gameEngineInstance;
}

function getGameEngine() {
  if (!gameEngineInstance) {
    throw new Error('Moteur de jeu non initialisé');
  }
  return gameEngineInstance;
}

module.exports = {
  initializeGameEngine,
  getGameEngine,
  GameEngine
};
