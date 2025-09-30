import { Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { WebSocketService } from './websocket.service';
import { StompSubscription } from '@stomp/stompjs';
import { WebSocket } from './websocket.interface';
import { Game, GamesListResponse } from '../../models/game.model';
import { UserService } from '../user.service';
import { AuthService } from '../auth.service';

/**
 * Service pour gérer les WebSocket liés aux jeux
 */
@Injectable({
  providedIn: 'root'
})
export class WebSocketGameService implements WebSocket, OnDestroy {
  private gamesListSubscription: StompSubscription | null = null;
  private gameDetailSubscriptions: Map<number, StompSubscription> = new Map();

  private gamesListSubject = new BehaviorSubject<GamesListResponse | null>(null);
  private gameDetailSubjects: Map<number, BehaviorSubject<Game | null>> = new Map();

  readonly TOPICS = {
    GAMES_LIST: '/topic/games/list',
    GAME_DETAIL: '/topic/games/', // À compléter avec l'ID du jeu
    GAMES_LIST_REQUEST: '/app/games.list.request',
    GAME_JOIN: '/app/games.join',
    GAME_LEAVE: '/app/games.leave',
    GAME_START: '/app/games.start',
    WAITING_ROOM_JOIN: '/app/games.waiting.join',
    WAITING_ROOM_LEAVE: '/app/games.waiting.leave',
    WAITING_ROOM_USERS: '/topic/games/waiting/users',
    USER_JOINED_WAITING_ROOM: '/topic/games/waiting/user-joined',
    USER_LEFT_WAITING_ROOM: '/topic/games/waiting/user-left',
    GAME_STARTED: '/topic/games/started',
    PLAYER_READY: '/app/games.player.ready',
    GAME_PLAY_STATUS: '/app/games.play.status'
  } as const;

  constructor(
    private webSocketService: WebSocketService,
    private userService: UserService,
    private authService: AuthService
  ) {
    console.log('[WebSocketGameService] Initialisation du service');
    this.initializeSubscriptions();
  }

  /**
   * Initialise les souscriptions WebSocket
   */
  initializeSubscriptions(): void {
    if (this.webSocketService.isConnected()) {
      this.subscribeToGamesList();
    }

    // Écouter les changements de statut de connexion
    this.webSocketService.connectionStatus$().subscribe((connected: boolean) => {
      console.log('[WebSocketGameService] Changement du statut de connexion:', connected);
      if (connected) {
        this.subscribeToGamesList();
      } else {
        this.cleanupSubscriptions();
      }
    });
  }

  /**
   * S'abonne à la liste des parties
   */
  private subscribeToGamesList(): void {
    if (this.gamesListSubscription) {
      return; // Déjà abonné
    }

    this.gamesListSubscription = this.webSocketService.subscribe(
      this.TOPICS.GAMES_LIST,
      (message) => {
        try {
          // Si le message est déjà un objet (pas une chaîne), l'utiliser directement
          let gamesList;
          if (typeof message === 'object' && message !== null) {
            gamesList = message;
          } else if (message && message.body && message.body !== 'undefined' && message.body.trim() !== '') {
            gamesList = JSON.parse(message.body);
          } else {
            this.gamesListSubject.next({
              success: true,
              message: "Aucune partie disponible",
              games: [],
              total: 0
            });
            return;
          }

          if (gamesList.games) {
            this.gamesListSubject.next(gamesList);
          } else {
            this.gamesListSubject.next({
              success: true,
              message: "Format incorrect",
              games: [],
              total: 0
            });
          }
        } catch (error) {
          // Envoyer un objet vide mais valide pour éviter les erreurs d'affichage
          this.gamesListSubject.next({
            success: true,
            message: "Erreur lors du chargement des parties",
            games: [],
            total: 0
          });
        }
      }
    );

    // Demander une mise à jour initiale
    this.requestGamesList();
  }

  /**
   * S'abonne aux mises à jour d'une partie spécifique
   * @param gameId L'ID de la partie
   */
  subscribeToGameDetail(gameId: number): Observable<Game | null> {
    if (!this.gameDetailSubjects.has(gameId)) {
      this.gameDetailSubjects.set(gameId, new BehaviorSubject<Game | null>(null));
    }

    if (!this.gameDetailSubscriptions.has(gameId) && this.webSocketService.isConnected()) {
      const topic = `${this.TOPICS.GAME_DETAIL}${gameId}`;

      const subscription = this.webSocketService.subscribe(topic, (message) => {
        try {
          if (message.body && message.body !== 'undefined' && message.body.trim() !== '') {
            const gameDetail = JSON.parse(message.body) as Game;
            const subject = this.gameDetailSubjects.get(gameId);
            if (subject) {
              subject.next(gameDetail);
            }
          }
        } catch (error) {
          // Erreur lors du traitement des données
        }
      });

      if (subscription) {
        this.gameDetailSubscriptions.set(gameId, subscription);
      }
    }

    const subject = this.gameDetailSubjects.get(gameId);
    if (!subject) {
      throw new Error(`Impossible de créer un sujet pour la partie ${gameId}`);
    }

    return subject.asObservable();
  }

  /**
   * Se désabonne des mises à jour d'une partie spécifique
   * @param gameId L'ID de la partie
   */
  unsubscribeFromGameDetail(gameId: number): void {
    const subscription = this.gameDetailSubscriptions.get(gameId);
    if (subscription) {
      subscription.unsubscribe();
      this.gameDetailSubscriptions.delete(gameId);
    }

    const subject = this.gameDetailSubjects.get(gameId);
    if (subject) {
      subject.complete();
      this.gameDetailSubjects.delete(gameId);
    }
  }

  /**
   * Demande une mise à jour de la liste des parties
   */
  requestGamesList(): void {
    if (this.webSocketService.isConnected()) {
      // Ajouter un délai court pour s'assurer que les souscriptions sont bien établies
      setTimeout(() => {
        this.webSocketService.publish(this.TOPICS.GAMES_LIST_REQUEST);

        // Vérification supplémentaire après un court délai
        setTimeout(() => {
          // Si aucune réponse n'a été reçue, réessayer
          const currentGames = this.gamesListSubject.getValue();
          if (!currentGames || (currentGames.games && currentGames.games.length === 0)) {
            this.webSocketService.publish(this.TOPICS.GAMES_LIST_REQUEST);
          }
        }, 2000);
      }, 300);
    }
  }

  /**
   * Observable de la liste des parties
   */
  gamesList$(): Observable<GamesListResponse | null> {
    return this.gamesListSubject.asObservable();
  }

  /**
   * Notifie qu'un joueur rejoint une partie
   * @param gameId L'ID de la partie
   * @param userId L'ID de l'utilisateur
   */
  joinGame(gameId: number, userId: number): void {
    if (this.webSocketService.isConnected()) {
      this.webSocketService.publish(this.TOPICS.GAME_JOIN, { gameId, userId });

      // Marquer l'utilisateur actuel comme étant en jeu pour qu'il apparaisse comme connecté
      const currentUser = this.authService.currentUserValue;
      if (currentUser && currentUser.username) {
        console.log(`[WebSocketGameService] Marquer l'utilisateur ${currentUser.username} comme étant en jeu`);
        this.userService.markUserInGame(currentUser.username);
      }
    } else {
      console.warn(`[WebSocketGameService] Impossible de rejoindre la partie #${gameId}: WebSocket non connecté`);
    }
  }

  /**
   * Notifie qu'un joueur quitte une partie
   * @param gameId L'ID de la partie
   * @param userId L'ID de l'utilisateur
   */
  leaveGame(gameId: number, userId: number): void {
    if (this.webSocketService.isConnected()) {
      this.webSocketService.publish(this.TOPICS.GAME_LEAVE, { gameId, userId });

      // Marquer l'utilisateur comme n'étant plus en jeu
      const currentUser = this.authService.currentUserValue;
      if (currentUser && currentUser.username) {
        console.log(`[WebSocketGameService] Marquer l'utilisateur ${currentUser.username} comme n'étant plus en jeu`);
        this.userService.markUserNotInGame(currentUser.username);
      }
    } else {
      console.warn(`[WebSocketGameService] Impossible de quitter la partie #${gameId}: WebSocket non connecté`);
    }
  }

  /**
   * Notifie le serveur du démarrage d'une partie
   * @param gameId L'ID de la partie à démarrer
   */
  startGame(gameId: number): void {
    console.log(`[WebSocketGameService] Notification du démarrage de la partie #${gameId}`);
    if (this.webSocketService.isConnected()) {
      this.webSocketService.publish(
        this.TOPICS.GAME_START,
        JSON.stringify({ gameId })
      );
    } else {
      console.warn(`[WebSocketGameService] Impossible de notifier le démarrage de la partie #${gameId}: WebSocket non connecté`);
    }
  }

  /**
   * Rejoindre une salle d'attente pour une partie
   * @param gameId L'ID de la partie
   */
  joinWaitingRoom(gameId: number): void {
    console.log(`[WebSocketGameService] Rejoint la salle d'attente de la partie #${gameId}`);
    if (this.webSocketService.isConnected()) {
      this.webSocketService.publish(
        this.TOPICS.WAITING_ROOM_JOIN,
        JSON.stringify({ gameId })
      );

      // Marquer l'utilisateur comme étant en jeu
      const currentUser = this.authService.currentUserValue;
      if (currentUser && currentUser.username) {
        console.log(`[WebSocketGameService] Marquer l'utilisateur ${currentUser.username} comme étant en jeu (salle d'attente)`);
        this.userService.markUserInGame(currentUser.username);
      }
    } else {
      console.warn(`[WebSocketGameService] Impossible de rejoindre la salle d'attente de la partie #${gameId}: WebSocket non connecté`);
    }
  }

  /**
   * Quitter une salle d'attente pour une partie
   * @param gameId L'ID de la partie
   */
  leaveWaitingRoom(gameId: number): void {
    console.log(`[WebSocketGameService] Quitte la salle d'attente de la partie #${gameId}`);
    if (this.webSocketService.isConnected()) {
      // Récupérer l'utilisateur courant pour s'assurer que toutes les infos sont envoyées
      const currentUser = this.authService.currentUserValue;

      if (!currentUser) {
        console.warn(`[WebSocketGameService] Impossible de quitter la salle: utilisateur non connecté`);
        return;
      }

      // Convertir gameId en string pour assurer la compatibilité
      const gameIdStr = gameId.toString();

      // Préparer les données utilisateur communes
      const userData = {
        userId: currentUser.id,
        username: currentUser.username
      };

      // Envoyer via le point d'entrée unique avec toutes les infos nécessaires
      this.webSocketService.publish(
        '/app/games.waiting.action',
        {
          action: 'leave',
          gameId: gameIdStr,
          ...userData
        }
      );
      console.log(`[WebSocketGameService] Message envoyé sur /app/games.waiting.action`);

      // Envoyer également via l'ancien endpoint pour compatibilité
      this.webSocketService.publish(
        this.TOPICS.WAITING_ROOM_LEAVE,
        JSON.stringify({
          gameId: gameIdStr,
          ...userData
        })
      );
      console.log(`[WebSocketGameService] Message envoyé sur ${this.TOPICS.WAITING_ROOM_LEAVE}`);

      // Envoyer également un message directement au endpoint spécifique avec une syntaxe alternative
      try {
        this.webSocketService.publish(
          `/app/games/${gameIdStr}/leave`,
          JSON.stringify({
            gameId: gameIdStr,
            ...userData
          })
        );
        console.log(`[WebSocketGameService] Message envoyé sur /app/games/${gameIdStr}/leave`);
      } catch (e) {
        console.warn(`[WebSocketGameService] Erreur lors de l'envoi au topic spécifique:`, e);
      }

      // Marquer l'utilisateur comme n'étant plus en jeu
      console.log(`[WebSocketGameService] Marquer l'utilisateur ${currentUser.username} comme n'étant plus en jeu (sortie salle d'attente)`);
      this.userService.markUserNotInGame(currentUser.username);
    } else {
      console.warn(`[WebSocketGameService] Impossible de quitter la salle d'attente de la partie #${gameId}: WebSocket non connecté`);
    }
  }

  /**
   * Indique que le joueur est prêt avec son personnage sélectionné
   * @param gameId L'ID de la partie
   * @param playerId L'ID du joueur
   * @param characterId L'ID du personnage sélectionné
   * @param username Le nom d'utilisateur
   */
  setPlayerReady(gameId: string, playerId: number, characterId: number, username: string): void {
    if (this.webSocketService.isConnected()) {
      console.log(`[WebSocketGameService] Notification du statut prêt - Joueur: ${username}, Partie: ${gameId}, Personnage: ${characterId}`);
      
      const readyStatus = {
        gameId: gameId,
        playerId: playerId,
        isReady: true,
        characterId: characterId,
        username: username
      };

      // Utiliser le nouvel endpoint
      this.webSocketService.publish(this.TOPICS.PLAYER_READY, JSON.stringify(readyStatus));
    } else {
      console.warn(`[WebSocketGameService] Impossible d'envoyer le statut prêt: WebSocket non connecté`);
    }
  }

  /**
   * Nettoie les souscriptions
   */
  cleanupSubscriptions(): void {
    if (this.gamesListSubscription) {
      this.gamesListSubscription.unsubscribe();
      this.gamesListSubscription = null;
    }

    // Nettoyer toutes les souscriptions de jeux individuels
    this.gameDetailSubscriptions.forEach((subscription, gameId) => {
      this.unsubscribeFromGameDetail(gameId);
    });
  }

  ngOnDestroy(): void {
    this.cleanupSubscriptions();
  }
} 