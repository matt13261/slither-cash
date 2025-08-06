const jwt = require('jsonwebtoken');
const logger = require('../utils/logger');
const { getGameEngine } = require('./gameEngine');
const { getRedisClient } = require('./redis');
const { getDatabase } = require('./database');

class SocketService {
  constructor() {
    this.io = null;
    this.connectedUsers = new Map(); // userId -> socketId
    this.socketToUser = new Map(); // socketId -> userId
    this.userSessions = new Map(); // userId -> session data
  }

  initialize(io) {
    this.io = io;
    
    // Middleware d'authentification
    io.use(this.authenticateSocket.bind(this));
    
    // Gestionnaire de connexion
    io.on('connection', this.handleConnection.bind(this));
    
    logger.info('🔌 Service Socket.io initialisé');
  }

  // Authentifier un socket
  async authenticateSocket(socket, next) {
    try {
      const token = socket.handshake.auth.token || socket.handshake.headers.authorization;
      
      if (!token) {
        return next(new Error('Token d\'authentification manquant'));
      }

      // Vérifier le token JWT
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = decoded.userId;
      socket.username = decoded.username;
      
      next();
    } catch (error) {
      logger.error('Erreur d\'authentification socket:', error);
      next(new Error('Token invalide'));
    }
  }

  // Gérer une nouvelle connexion
  async handleConnection(socket) {
    const userId = socket.userId;
    const username = socket.username;

    logger.info(`🔌 Nouvelle connexion: ${username} (${userId})`);

    // Enregistrer la connexion
    this.connectedUsers.set(userId, socket.id);
    this.socketToUser.set(socket.id, userId);

    // Créer la session utilisateur
    this.userSessions.set(userId, {
      socketId: socket.id,
      userId,
      username,
      connectedAt: Date.now(),
      currentGame: null,
      currentRoom: null
    });

    // Événements de jeu
    socket.on('join_room', this.handleJoinRoom.bind(this, socket));
    socket.on('leave_room', this.handleLeaveRoom.bind(this, socket));
    socket.on('player_move', this.handlePlayerMove.bind(this, socket));
    socket.on('player_exit', this.handlePlayerExit.bind(this, socket));
    socket.on('chat_message', this.handleChatMessage.bind(this, socket));
    socket.on('ping', this.handlePing.bind(this, socket));

    // Événements de gestion
    socket.on('disconnect', this.handleDisconnect.bind(this, socket));
    socket.on('error', this.handleError.bind(this, socket));

    // Envoyer les données initiales
    await this.sendInitialData(socket);
  }

  // Gérer la déconnexion
  async handleDisconnect(socket) {
    const userId = socket.userId;
    const session = this.userSessions.get(userId);

    if (session && session.currentGame) {
      // Traiter la sortie du joueur du jeu
      await this.handlePlayerExit(socket);
    }

    // Nettoyer les données de session
    this.connectedUsers.delete(userId);
    this.socketToUser.delete(socket.id);
    this.userSessions.delete(userId);

    logger.info(`🔌 Déconnexion: ${session?.username || 'Unknown'} (${userId})`);
  }

  // Gérer les erreurs de socket
  handleError(socket, error) {
    logger.error(`Erreur socket pour ${socket.username}:`, error);
    socket.emit('error', { message: 'Une erreur est survenue' });
  }

  // Gérer le ping
  handlePing(socket) {
    socket.emit('pong', { timestamp: Date.now() });
  }

  // Envoyer les données initiales
  async sendInitialData(socket) {
    try {
      const userId = socket.userId;
      const db = getDatabase();

      // Récupérer les données utilisateur
      const user = await db('users').where('id', userId).first();
      const wallet = await db('wallets').where('user_id', userId).first();
      const roomAccess = await db('room_access')
        .where('user_id', userId)
        .where('expires_at', '>', new Date())
        .select('room_id');

      socket.emit('initial_data', {
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          balance: wallet?.balance || 0,
          totalEarnings: wallet?.total_earnings || 0,
          roomAccess: roomAccess.map(ra => ra.room_id)
        },
        rooms: this.getRoomsData(),
        timestamp: Date.now()
      });

    } catch (error) {
      logger.error('Erreur lors de l\'envoi des données initiales:', error);
      socket.emit('error', { message: 'Erreur lors du chargement des données' });
    }
  }

  // Gérer la demande de rejoindre une room
  async handleJoinRoom(socket, data) {
    try {
      const { roomId } = data;
      const userId = socket.userId;
      const gameEngine = getGameEngine();

      logger.info(`🎮 ${socket.username} demande à rejoindre la room ${roomId}`);

      // Vérifier l'accès à la room
      const canAccess = await this.checkRoomAccess(userId, roomId);
      if (!canAccess) {
        socket.emit('room_access_denied', {
          message: 'Vous n\'avez pas accès à cette room'
        });
        return;
      }

      // Vérifier le solde du portefeuille
      const hasBalance = await this.checkWalletBalance(userId, roomId);
      if (!hasBalance) {
        socket.emit('insufficient_balance', {
          message: 'Solde insuffisant pour rejoindre cette room'
        });
        return;
      }

      // Créer ou rejoindre une partie
      const game = await this.findOrCreateGame(roomId);
      const player = gameEngine.addPlayerToGame(game.id, {
        id: userId,
        username: socket.username,
        stake: gameEngine.rooms.get(roomId).stake
      });

      // Mettre à jour la session
      const session = this.userSessions.get(userId);
      session.currentGame = game.id;
      session.currentRoom = roomId;

      // Rejoindre la room socket
      socket.join(game.id);

      // Débiter le portefeuille
      await this.debitWallet(userId, roomId);

      // Notifier le joueur
      socket.emit('room_joined', {
        gameId: game.id,
        roomId,
        player: {
          id: player.id,
          position: player.position,
          color: player.color,
          size: player.size
        },
        stake: player.stake
      });

      // Notifier les autres joueurs
      socket.to(game.id).emit('player_joined', {
        player: {
          id: player.id,
          username: player.username,
          position: player.position,
          color: player.color,
          size: player.size
        }
      });

      logger.info(`✅ ${socket.username} a rejoint la room ${roomId}`);

    } catch (error) {
      logger.error('Erreur lors de la demande de room:', error);
      socket.emit('error', { message: 'Erreur lors de la connexion à la room' });
    }
  }

  // Gérer la sortie d'une room
  async handleLeaveRoom(socket) {
    try {
      const userId = socket.userId;
      const session = this.userSessions.get(userId);
      
      if (!session?.currentGame) {
        socket.emit('error', { message: 'Vous n\'êtes dans aucune partie' });
        return;
      }

      const gameEngine = getGameEngine();
      const player = gameEngine.games.get(session.currentGame)?.players.get(userId);

      if (player && player.isAlive) {
        // Traiter la sortie sécurisée
        await gameEngine.processPlayerExit(player, gameEngine.games.get(session.currentGame));
        
        socket.emit('exit_success', {
          earnings: player.earnings,
          message: `Vous avez gagné ${player.earnings}€`
        });
      }

      // Retirer le joueur du jeu
      gameEngine.removePlayerFromGame(session.currentGame, userId);

      // Quitter la room socket
      socket.leave(session.currentGame);

      // Notifier les autres joueurs
      socket.to(session.currentGame).emit('player_left', {
        playerId: userId,
        username: socket.username
      });

      // Réinitialiser la session
      session.currentGame = null;
      session.currentRoom = null;

      logger.info(`👋 ${socket.username} a quitté la room ${session.currentRoom}`);

    } catch (error) {
      logger.error('Erreur lors de la sortie de room:', error);
      socket.emit('error', { message: 'Erreur lors de la sortie' });
    }
  }

  // Gérer le mouvement du joueur
  handlePlayerMove(socket, data) {
    try {
      const { position, velocity } = data;
      const userId = socket.userId;
      const session = this.userSessions.get(userId);

      if (!session?.currentGame) {
        return;
      }

      const gameEngine = getGameEngine();
      gameEngine.updatePlayerPosition(session.currentGame, userId, position, velocity);

      // Diffuser la nouvelle position aux autres joueurs
      socket.to(session.currentGame).emit('player_moved', {
        playerId: userId,
        position,
        velocity
      });

    } catch (error) {
      logger.error('Erreur lors du mouvement:', error);
    }
  }

  // Gérer la sortie du joueur
  async handlePlayerExit(socket) {
    try {
      const userId = socket.userId;
      const session = this.userSessions.get(userId);

      if (!session?.currentGame) {
        return;
      }

      const gameEngine = getGameEngine();
      const player = gameEngine.games.get(session.currentGame)?.players.get(userId);

      if (player && player.isAlive) {
        await gameEngine.processPlayerExit(player, gameEngine.games.get(session.currentGame));
      }

      gameEngine.removePlayerFromGame(session.currentGame, userId);

      // Notifier les autres joueurs
      socket.to(session.currentGame).emit('player_exited', {
        playerId: userId,
        username: socket.username
      });

    } catch (error) {
      logger.error('Erreur lors de la sortie du joueur:', error);
    }
  }

  // Gérer les messages de chat
  handleChatMessage(socket, data) {
    try {
      const { message } = data;
      const userId = socket.userId;
      const session = this.userSessions.get(userId);

      if (!session?.currentGame) {
        return;
      }

      // Validation du message
      if (!message || message.length > 200) {
        socket.emit('error', { message: 'Message invalide' });
        return;
      }

      // Diffuser le message
      this.io.to(session.currentGame).emit('chat_message', {
        playerId: userId,
        username: socket.username,
        message: message.trim(),
        timestamp: Date.now()
      });

    } catch (error) {
      logger.error('Erreur lors du message de chat:', error);
    }
  }

  // Vérifier l'accès à une room
  async checkRoomAccess(userId, roomId) {
    try {
      const db = getDatabase();
      const room = getGameEngine().rooms.get(roomId);

      if (!room) {
        return false;
      }

      // Les rooms gratuites sont accessibles à tous
      if (room.unlockFee === 0) {
        return true;
      }

      // Vérifier l'accès premium
      const access = await db('room_access')
        .where('user_id', userId)
        .where('room_id', roomId)
        .where('expires_at', '>', new Date())
        .first();

      return !!access;

    } catch (error) {
      logger.error('Erreur lors de la vérification d\'accès:', error);
      return false;
    }
  }

  // Vérifier le solde du portefeuille
  async checkWalletBalance(userId, roomId) {
    try {
      const db = getDatabase();
      const room = getGameEngine().rooms.get(roomId);
      
      const wallet = await db('wallets').where('user_id', userId).first();
      return wallet && wallet.balance >= room.stake;

    } catch (error) {
      logger.error('Erreur lors de la vérification du solde:', error);
      return false;
    }
  }

  // Débiter le portefeuille
  async debitWallet(userId, roomId) {
    try {
      const db = getDatabase();
      const room = getGameEngine().rooms.get(roomId);

      await db('wallets')
        .where('user_id', userId)
        .decrement('balance', room.stake);

      // Enregistrer la transaction
      await db('transactions').insert({
        user_id: userId,
        type: 'room_entry',
        amount: -room.stake,
        room_id: roomId,
        status: 'completed',
        created_at: new Date()
      });

    } catch (error) {
      logger.error('Erreur lors du débit du portefeuille:', error);
      throw error;
    }
  }

  // Trouver ou créer une partie
  async findOrCreateGame(roomId) {
    const gameEngine = getGameEngine();
    
    // Chercher une partie existante avec de la place
    for (const [gameId, game] of gameEngine.games) {
      if (game.roomId === roomId && game.players.size < gameEngine.gameConfig.maxPlayersPerRoom) {
        return game;
      }
    }

    // Créer une nouvelle partie
    return gameEngine.createGame(roomId);
  }

  // Obtenir les données des rooms
  getRoomsData() {
    const gameEngine = getGameEngine();
    const rooms = [];

    for (const [roomId, room] of gameEngine.rooms) {
      rooms.push({
        id: roomId,
        name: room.name,
        stake: room.stake,
        unlockFee: room.unlockFee,
        color: room.color,
        playerCount: room.players.size,
        maxPlayers: gameEngine.gameConfig.maxPlayersPerRoom
      });
    }

    return rooms;
  }

  // Diffuser un événement à tous les joueurs d'une partie
  broadcastToGame(gameId, event, data) {
    if (this.io) {
      this.io.to(gameId).emit(event, data);
    }
  }

  // Envoyer un message à un utilisateur spécifique
  sendToUser(userId, event, data) {
    const socketId = this.connectedUsers.get(userId);
    if (socketId && this.io) {
      this.io.to(socketId).emit(event, data);
    }
  }

  // Obtenir les statistiques de connexion
  getConnectionStats() {
    return {
      totalConnected: this.connectedUsers.size,
      activeSessions: this.userSessions.size,
      games: getGameEngine().games.size
    };
  }
}

// Instance singleton
let socketServiceInstance = null;

function initializeSocketHandlers(io) {
  if (!socketServiceInstance) {
    socketServiceInstance = new SocketService();
    socketServiceInstance.initialize(io);
  }
  return socketServiceInstance;
}

function getSocketService() {
  if (!socketServiceInstance) {
    throw new Error('Service Socket non initialisé');
  }
  return socketServiceInstance;
}

module.exports = {
  initializeSocketHandlers,
  getSocketService,
  SocketService
};
