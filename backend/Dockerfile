# Utiliser l'image Node.js officielle avec Alpine Linux
FROM node:18-alpine AS base

# Installer les dépendances système nécessaires
RUN apk add --no-cache \
    python3 \
    make \
    g++ \
    curl \
    dumb-init

# Créer le répertoire de travail
WORKDIR /app

# Copier les fichiers de dépendances
COPY package*.json ./
COPY pnpm-lock.yaml ./

# Installer pnpm globalement
RUN npm install -g pnpm

# Installer les dépendances
RUN pnpm install --frozen-lockfile

# Copier le code source
COPY . .

# Créer un utilisateur non-root pour la sécurité
RUN addgroup -g 1001 -S nodejs
RUN adduser -S nodejs -u 1001

# Changer les permissions
RUN chown -R nodejs:nodejs /app
USER nodejs

# Exposer le port
EXPOSE 3000

# Utiliser dumb-init pour gérer les signaux
ENTRYPOINT ["dumb-init", "--"]

# Commande par défaut
CMD ["pnpm", "start"]

# Stage de développement
FROM base AS development

# Installer nodemon pour le hot reload
RUN pnpm add -D nodemon

# Commande de développement
CMD ["pnpm", "dev"]

# Stage de production
FROM base AS production

# Copier uniquement les fichiers nécessaires
COPY --from=base /app /app

# Optimiser pour la production
ENV NODE_ENV=production

# Commande de production
CMD ["pnpm", "start"]
