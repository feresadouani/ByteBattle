# PI – Plateforme d’apprentissage et d’arène de code

## Overview

Ce dépôt regroupe une application web **full stack** : parcours d’apprentissage, quiz, défis de programmation, **compétitions 1v1** avec éditeur de code et exécution côté serveur, matchmaking, badges et espace d’administration. Le projet est pensé pour être publié sur **GitHub** (voir [Getting Started](#getting-started) pour lier le dépôt distant).

## Features

- Authentification et profils utilisateurs  
- Compétitions / batailles de code (création, rejoindre par code, soumission, verdict IA)  
- Éditeur Monaco, exécution de code et anti-triche basique (fair play)  
- Quiz et génération / assistance IA (selon configuration)  
- Matchmaking et parties  
- Parcours (path / levels), challenges, classements  
- Badges et récompenses  
- Messagerie / support et panneau admin  

## Tech Stack

### Frontend

- React 19  
- Vite 7  
- React Router  
- Axios  
- Socket.IO client  
- Monaco Editor (`@monaco-editor/react`)  
- ApexCharts, React Markdown  

### Backend

- NestJS 11  
- TypeORM + **MongoDB**  
- Mongoose (modules dédiés)  
- JWT, cookies, validation (`class-validator`)  
- Socket.IO (WebSockets)  
- Exécution de code (service dédié), intégrations IA (Google GenAI, Mistral selon config)  
- Nodemailer, rate limiting  

## Architecture

```
pi/
├── frontend/     # SPA React (Vite), consomme l’API REST + Socket.IO
├── backend/      # API NestJS, logique métier, persistance MongoDB
└── README.md
```

- Le **frontend** appelle le backend via HTTP (souvent `API_BASE_URL` dans la config front).  
- Les fonctionnalités temps réel (ex. compétition) utilisent **Socket.IO**.  
- Les entités principales (utilisateurs, compétitions, quiz, jeux, etc.) sont gérées par des **modules NestJS** découplés (`auth`, `competition`, `quiz`, `matchmaking`, …).

## Contributors

| Nom | GitHub |
|-----|--------|
| Feres Adouani | [@feresadouani](https://github.com/feresadouani) |
| Hsouna Sallemi | [@hsounaSellami](https://github.com/hsounaSellami) |
| Moahmed aziz Hammami  | [@Mutedly007](https://github.com/Mutedly007) |
| Abderrahmen Nasri | [@Abderrahmen2002](https://github.com/Abderrahmen2002) |
| Saif Khemiri  | [@usersaif123](https://github.com/usersaif123) |

> Remplacez ce tableau par les membres de votre équipe avant la remise PIDEV.

## Academic Context

Projet réalisé dans le cadre du module **PIDEV** (3ème année ingénieur) à **Esprit School of Engineering** – Tunisie, année universitaire **2025–2026**.  
L’exigence institutionnelle impose d’identifier l’établissement par la mention officielle **Esprit School of Engineering**.

## Getting Started

### Prérequis

- Node.js (LTS recommandé)  
- MongoDB accessible (local ou cloud)  
- Variables d’environnement pour le backend (JWT, URI MongoDB, clés API si besoin)

### Installation locale

```bash
# Cloner le dépôt (remplacez par l’URL de votre repo GitHub)
git clone https://github.com/VOTRE_COMPTE/VOTRE_REPO.git
cd VOTRE_REPO

# Backend
cd backend
npm install
# Créer un fichier .env à partir des variables attendues par le projet
npm run start:dev

# Frontend (nouveau terminal)
cd ../frontend
npm install
npm run dev
```

### Lier le projet à GitHub (si le dossier existe déjà sans remote)

```bash
cd pi
git init
git remote add origin https://github.com/VOTRE_COMPTE/VOTRE_REPO.git
git branch -M main
git add .
git commit -m "Initial commit"
git push -u origin main
```

Adaptez `VOTRE_COMPTE` / `VOTRE_REPO` à votre organisation ou compte GitHub.

## Acknowledgments

- **Esprit School of Engineering** pour l’encadrement pédagogique du module PIDEV.  
- Communautés open source : React, Vite, NestJS, TypeORM, Socket.IO, Monaco Editor, et mainteneurs des bibliothèques listées dans les `package.json`.
