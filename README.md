# Qui est-ce ? - Jeu en ligne

Nous vous présentons une version en ligne du célèbre jeu de société "Qui est-ce".

## Description du projet

Les joueurs peuvent créer des comptes, jouer en ligne contre d'autres joueurs, et personnaliser leurs grilles de jeu avec des images de leur choix.

## Choix de conception et d'implémentation

### Architecture

Notre application utilise une architecture client-serveur moderne :

- **Backend** : API REST développée avec Spring Boot, qui offre une facilité de développement

  - Spring Security pour la gestion des utilisateurs et l'authentification
  - Spring JPA pour la persistance des données
  - WebSockets pour la communication en temps réel pendant les parties

- **Frontend** : Application Angular (version 19), pour l'interface utilisateur
  - Approche SPA (Single Page Application) pour une expérience utilisateur fluide
  - Interface réactive adaptée aux différents appareils

### Base de données

Nous avons choisi PostgreSQL pour sa fiabilité et ses fonctionnalités avancées. Le schéma de base de données inclut les entités principales :

- Users : gestion des utilisateurs et authentification
- Games : information sur les parties
- Grids : représente les grilles de jeu avec leurs images
- Images : stockage des images utilisées dans les grilles
- Rounds et Participations : gestion du déroulement des parties (non implémenté dans le code)

### Fonctionnalités principales

1. **Authentification sécurisée** : JWT pour l'authentification des utilisateurs
2. **Gestion des parties** : création, recherche et participation aux parties
3. **Personnalisation** : possibilité de créer des grilles personnalisées
4. **Communication en temps réel** : Par WebSockets pour une expérience de jeu fluide et en temps réel

## Prérequis pour lancer l'application en local

- Java 17+
- Node.js 18+
- PostgreSQL 14+
- Maven 3.8+

## Installation

### Configuration de la base de données PostgreSQL

1. Téléchargez PostgreSQL sur [le site officiel](https://www.postgresql.org/download/)
2. Installez PostgreSQL en suivant les instructions pour votre système d'exploitation
3. Créez une base de données pour le projet

### Configuration de l'application

1. **Backend (Spring Boot)** :

   - Clonez le dépôt GitHub
   - Créez un fichier `application.properties` dans le dossier `backend/src/main/resources`
   - Configurez la connexion à la base de données (Important) :

   ```properties
   spring.datasource.url=jdbc:postgresql://localhost:5432/nom_base_de_donnees
   spring.datasource.username=votre_username
   spring.datasource.password=votre_password
   spring.jpa.hibernate.ddl-auto=update
   ```

2. **Frontend (Angular)** :
   - Vérifiez que le proxy est correctement configuré dans `proxy.conf.json` pour pointer vers le backend

## Lancement de l'application

1. **Backend** :

   ```bash
   cd backend
   mvn spring-boot:run
   ```

2. **Frontend** :
   ```bash
   cd frontend
   npm install
   npm start
   ```

L'application sera accessible sur `http://localhost:4200`. Ouvrez plusieurs fenêtre avec plusieurs comptes pour tester les différentes fonctionnalités.

## Guide d'utilisation du site

1. **Inscription/Connexion** :

   - Créez un compte ou connectez-vous si vous avez déjà un compte

2. **Accueil et découverte** :

   - Depuis la page d'accueil, vous pouvez accéder aux différentes fonctionnalités
   - Explorez les grilles disponibles dans la section "Gestion des grilles"
   - Vous pouvez lire les règles dans la saction "Règles du jeu"
   - Voyez si votre amis est en ligne ou non

3. **Créer une partie** :

   - Cliquez sur "Créer une partie"
   - Sélectionnez une grille
   - Définissez les paramètres (nombre de tours, partie privée ou publique)
   - Rejoignez votre partie directement depuis le Dashboard

4. **Jouer une partie** :

   - Choisissez votre personnage et cliquez sur "Prêt"
   - Chacun votre tour, posez des questions
   - Répondez aux questions par "oui" ou par "non"
   - Passez votre tour ou tentez votre chance

5. **Créer une grille personnalisée** :
   - Accédez à "Mes grilles"
   - Cliquez sur "Créer une nouvelle grille"
   - Téléchargez des images et organisez-les
   - Nommez et sauvegardez votre grille

## Répartition du travail

Nous avons utilisé GitLab pour la gestion de versions et avons travaillé ensemble en utilisant une approche de développement basée sur les fonctionnalités, chacun se concentrant sur différentes parties du projet.
Nous nous sommes donc réparti les tâches de manière équitable ; par exemple, pendant qu'une des deux personnes travaillait sur la gestion des grilles, l'autre travaillait sur la gestion des parties.
Nous avons eu beaucoup de difficultés à nous répartir les tâches. En effet, nous voulions au maximum éviter les conflits lors des différents merges de branches et éviter de répéter des fonctionnalités pour une finalité différente.
Par exemple, nous ne pouvions pas travailler à deux en même temps sur les parties, car sinon nous créions trop de conflits dans le code.

## Déploiement et Conteneurisation

Notre application est entièrement conteneurisée avec Docker, ce qui facilite son déploiement et garantit sa portabilité sur différents environnements.

### Architecture de Conteneurisation

Notre solution de déploiement utilise Docker Compose pour orchestrer trois services principaux :

1. **PostgreSQL** : Une base de données robuste avec persistance des données via des volumes Docker
2. **Backend Spring Boot** : API REST et gestion des WebSockets, configurée spécifiquement pour l'environnement de production
3. **Frontend Angular** : Application servie via Nginx, qui agit également comme proxy inverse vers le backend

### Images Docker et construction multi-étapes

Nous utilisons des builds multi-étapes dans nos Dockerfiles pour optimiser les images finales :

- **Backend** :

  - Première étape avec Maven pour compiler l'application
  - Seconde étape avec une JRE Alpine légère pour l'exécution
  - Configuration des répertoires pour le stockage des images uploadées
  - Utilisation d'un utilisateur non-root pour renforcer la sécurité

- **Frontend** :
  - Première étape avec Node.js pour le build de l'application Angular
  - Seconde étape avec Nginx pour servir l'application compilée
  - Configuration Nginx optimisée avec gestion des routes SPA et proxy vers le backend

### Déploiement avec Docker (mode production)

Nous avons conteneurisé l'ensemble du projet avec Docker Compose, et déployé l'application sur un serveur Hetzner.

### Pourquoi Hetzner ?

- Coût abordable
- Ressources serveur stables
- Bonne bande passante
- Contrôle total via SSH

### Composition des services

Le fichier docker-compose.yml orchestre trois services principaux :

**PostgreSQL**

- Image officielle légère postgres:16-alpine
- Volume persistant postgres_data

**Backend (Spring Boot)**

- Build multi-étape via Dockerfile.backend
- Lancement avec profil prod
- Volume partagé pour les images uploadées

**Frontend (Angular + Nginx)**

- Compilation Angular en production
- Servie via Nginx
- Reverse proxy vers /api et /ws

### Sécurité et optimisation

Le fichier nginx.conf met en place :

- Headers de sécurité (XSS, HSTS…)
- Redirection Angular SPA (try_files)
- Configuration WebSocket
- CORS strict pour notre domaine
- Cache optimisé pour les fichiers statiques

### Déploiement

Sur notre serveur Hetzner, nous avons simplement lancé :

```bash
docker-compose up --build -d
```

Cela lance tous les services dans un réseau Docker isolé, avec des volumes persistants.

L'application est accessible à l'adresse publique :
http://91.99.99.31

### Fichiers Docker et leurs rôles

Notre application est déployée via plusieurs fichiers de configuration Docker :

1. **docker-compose.yml** :

   - Fichier principal qui orchestre tous les services
   - Définit les dépendances entre services (le frontend dépend du backend, qui dépend de la base de données)
   - Configure les volumes pour la persistance des données
   - Crée un réseau isolé pour la communication entre les conteneurs

2. **backend/Dockerfile.backend** :

   - Build en deux étapes pour réduire la taille de l'image finale
   - Première étape : compilation du code Java avec Maven
   - Seconde étape : exécution avec une JRE Alpine légère
   - Crée et configure les répertoires pour le stockage des images
   - Utilise un utilisateur non-root (spring) pour renforcer la sécurité

3. **frontend/Dockerfile.frontend** :

   - Build en deux étapes pour optimiser la taille
   - Première étape : compilation de l'application Angular avec Node.js
   - Seconde étape : déploiement avec Nginx
   - Configure les environnements de développement et production
   - Optimise Nginx pour servir une SPA Angular

4. **frontend/nginx.conf** :

   - Configure Nginx comme serveur web et proxy inverse
   - Gère les routes Angular pour éviter les erreurs 404 lors des rafraîchissements
   - Configure le proxy pour les API vers le backend
   - Optimise la mise en cache des ressources statiques
   - Configure les WebSockets pour la communication en temps réel
   - Met en place les headers de sécurité et CORS

5. **.env.docker** :
   - Centralise les variables d'environnement pour la configuration des conteneurs
   - Définit les paramètres de connexion à la base de données
   - Configure le comportement JPA/Hibernate
   - Spécifie les chemins de stockage pour les uploads

### Accès au jeu en ligne

Notre jeu "Qui est-ce ?" est accessible publiquement à l'adresse **http://91.99.99.31**. Cette URL pointe vers notre serveur hébergé sur Hetzner, où l'application est déployée avec Docker Compose comme décrit ci-dessus.
