-- Script d'initialisation de la base de données Slither.cash

-- Créer la base de données si elle n'existe pas
CREATE DATABASE IF NOT EXISTS slither_cash;

-- Utiliser la base de données
\c slither_cash;

-- Extension pour les UUID
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Table des utilisateurs
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    date_of_birth DATE,
    phone VARCHAR(20),
    country VARCHAR(100),
    kyc_status VARCHAR(20) DEFAULT 'pending',
    kyc_verified_at TIMESTAMP,
    is_active BOOLEAN DEFAULT true,
    is_banned BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Table des portefeuilles
CREATE TABLE IF NOT EXISTS wallets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    balance DECIMAL(15,2) DEFAULT 0.00,
    total_earnings DECIMAL(15,2) DEFAULT 0.00,
    total_deposits DECIMAL(15,2) DEFAULT 0.00,
    total_withdrawals DECIMAL(15,2) DEFAULT 0.00,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id)
);

-- Table des transactions
CREATE TABLE IF NOT EXISTS transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL, -- deposit, withdrawal, game_exit, room_entry, room_unlock
    amount DECIMAL(15,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'EUR',
    status VARCHAR(20) DEFAULT 'pending', -- pending, completed, failed, cancelled
    game_id UUID,
    room_id VARCHAR(50),
    stripe_payment_intent_id VARCHAR(255),
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Table des accès aux rooms
CREATE TABLE IF NOT EXISTS room_access (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    room_id VARCHAR(50) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, room_id)
);

-- Table des parties
CREATE TABLE IF NOT EXISTS games (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    room_id VARCHAR(50) NOT NULL,
    status VARCHAR(20) DEFAULT 'active', -- active, finished, cancelled
    player_count INTEGER DEFAULT 0,
    total_earnings DECIMAL(15,2) DEFAULT 0.00,
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ended_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Table des joueurs dans les parties
CREATE TABLE IF NOT EXISTS game_players (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    game_id UUID REFERENCES games(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    username VARCHAR(50) NOT NULL,
    stake DECIMAL(15,2) NOT NULL,
    earnings DECIMAL(15,2) DEFAULT 0.00,
    score INTEGER DEFAULT 0,
    kills INTEGER DEFAULT 0,
    deaths INTEGER DEFAULT 0,
    is_alive BOOLEAN DEFAULT true,
    joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    left_at TIMESTAMP,
    UNIQUE(game_id, user_id)
);

-- Table des kills
CREATE TABLE IF NOT EXISTS kills (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    game_id UUID REFERENCES games(id) ON DELETE CASCADE,
    killer_id UUID REFERENCES users(id),
    victim_id UUID REFERENCES users(id),
    earnings DECIMAL(15,2) NOT NULL,
    position_x DECIMAL(10,2),
    position_y DECIMAL(10,2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Table des sessions de jeu
CREATE TABLE IF NOT EXISTS game_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    game_id UUID REFERENCES games(id) ON DELETE CASCADE,
    room_id VARCHAR(50) NOT NULL,
    session_start TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    session_end TIMESTAMP,
    earnings DECIMAL(15,2) DEFAULT 0.00,
    status VARCHAR(20) DEFAULT 'active' -- active, completed, disconnected
);

-- Table des skins/cosmétiques
CREATE TABLE IF NOT EXISTS skins (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    rarity VARCHAR(20) DEFAULT 'common', -- common, rare, epic, legendary
    price DECIMAL(10,2),
    image_url VARCHAR(255),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Table des skins possédés par les utilisateurs
CREATE TABLE IF NOT EXISTS user_skins (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    skin_id UUID REFERENCES skins(id) ON DELETE CASCADE,
    is_equipped BOOLEAN DEFAULT false,
    acquired_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, skin_id)
);

-- Table des logs d'audit
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    details JSONB,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Table des paramètres système
CREATE TABLE IF NOT EXISTS system_settings (
    key VARCHAR(100) PRIMARY KEY,
    value TEXT NOT NULL,
    description TEXT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Index pour optimiser les performances
CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_type ON transactions(type);
CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions(created_at);
CREATE INDEX IF NOT EXISTS idx_game_players_game_id ON game_players(game_id);
CREATE INDEX IF NOT EXISTS idx_game_players_user_id ON game_players(user_id);
CREATE INDEX IF NOT EXISTS idx_kills_game_id ON kills(game_id);
CREATE INDEX IF NOT EXISTS idx_kills_killer_id ON kills(killer_id);
CREATE INDEX IF NOT EXISTS idx_kills_victim_id ON kills(victim_id);
CREATE INDEX IF NOT EXISTS idx_room_access_user_id ON room_access(user_id);
CREATE INDEX IF NOT EXISTS idx_room_access_expires_at ON room_access(expires_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);

-- Insérer les paramètres système par défaut
INSERT INTO system_settings (key, value, description) VALUES
('maintenance_mode', 'false', 'Mode maintenance de l''application'),
('max_players_per_room', '50', 'Nombre maximum de joueurs par room'),
('min_stake', '1', 'Mise minimum autorisée'),
('max_stake', '100', 'Mise maximum autorisée'),
('kyc_required', 'true', 'KYC obligatoire pour les retraits'),
('withdrawal_minimum', '10', 'Montant minimum pour les retraits'),
('withdrawal_fee', '0', 'Frais de retrait en pourcentage'),
('room_unlock_duration_days', '30', 'Durée de déblocage des rooms en jours');

-- Insérer quelques skins par défaut
INSERT INTO skins (name, description, rarity, price, image_url) VALUES
('Serpent Classique', 'Le serpent par défaut', 'common', 0, '/skins/classic.png'),
('Serpent Doré', 'Un serpent doré brillant', 'rare', 5.00, '/skins/golden.png'),
('Serpent Électrique', 'Un serpent avec des effets électriques', 'epic', 15.00, '/skins/electric.png'),
('Serpent Légendaire', 'Le serpent le plus rare et puissant', 'legendary', 50.00, '/skins/legendary.png');

-- Fonction pour mettre à jour le timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers pour mettre à jour automatiquement updated_at
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_wallets_updated_at BEFORE UPDATE ON wallets FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_transactions_updated_at BEFORE UPDATE ON transactions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Fonction pour créer automatiquement un portefeuille pour un nouvel utilisateur
CREATE OR REPLACE FUNCTION create_wallet_for_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO wallets (user_id) VALUES (NEW.id);
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Trigger pour créer automatiquement un portefeuille
CREATE TRIGGER create_wallet_trigger AFTER INSERT ON users FOR EACH ROW EXECUTE FUNCTION create_wallet_for_user();

-- Vues utiles
CREATE OR REPLACE VIEW user_stats AS
SELECT 
    u.id,
    u.username,
    w.balance,
    w.total_earnings,
    COUNT(DISTINCT gp.game_id) as games_played,
    SUM(gp.kills) as total_kills,
    SUM(gp.deaths) as total_deaths,
    AVG(gp.earnings) as avg_earnings_per_game
FROM users u
LEFT JOIN wallets w ON u.id = w.user_id
LEFT JOIN game_players gp ON u.id = gp.user_id
GROUP BY u.id, u.username, w.balance, w.total_earnings;

CREATE OR REPLACE VIEW room_stats AS
SELECT 
    room_id,
    COUNT(DISTINCT game_id) as total_games,
    COUNT(DISTINCT user_id) as unique_players,
    SUM(earnings) as total_earnings,
    AVG(earnings) as avg_earnings,
    MAX(earnings) as max_earnings
FROM game_players
GROUP BY room_id;

-- Permissions
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO slither_user;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO slither_user;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO slither_user;
