# Image Node
FROM node:18

# Dossier de travail
WORKDIR /app

# Copier fichiers
COPY package*.json ./

# Installer dépendances
RUN npm install

# Copier le reste
COPY . .
# Build
RUN npm run build

# Exposer port
EXPOSE 3000

# Lancer app
CMD ["node", "dist/main"]
