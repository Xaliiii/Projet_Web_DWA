import { Component, OnInit, OnDestroy, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { SocketService } from '../../../../services/socket.service';
import { AuthService } from '../../../../services/auth.service';
import { User } from '../../../../models/user.model';
import { NgIconsModule, provideIcons } from '@ng-icons/core';
import {
  heroUserCircle,
  heroEllipsisHorizontalCircle,
  heroUserPlus,
  heroUsers,
  heroArrowRightOnRectangle,
  heroCodeBracketSquare,
  heroArrowUturnLeft
} from '@ng-icons/heroicons/outline';
import { ToastrService } from 'ngx-toastr';
import { Injector } from '@angular/core';
import { UserService } from '../../../../services/user.service';
import { WebSocketService } from '../../../../services/websocket/websocket.service';
import { WebSocketGameService } from '../../../../services/websocket/websocket-game.service';
import { StompSubscription } from '@stomp/stompjs';
import { Subscription, interval } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { GameService } from '../../../../services/game.service';
import { Game, GameResponse } from '../../../../models/game.model';
import { ChangeDetectorRef } from '@angular/core';
import { GamePasswordDialogComponent } from '../game-password-dialog/game-password-dialog.component';
import { first } from 'rxjs/operators';
import { PublicApiService } from '../../../../services/public-api.service';

// Enum pour les types de messages
enum MessageType {
  JOIN_WAITING_ROOM = 'JOIN_WAITING_ROOM',
  LEAVE_WAITING_ROOM = 'LEAVE_WAITING_ROOM',
  GET_USERS = 'GET_USERS',
  START_GAME = 'START_GAME'
}

@Component({
  selector: 'app-game-waiting',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, NgIconsModule, GamePasswordDialogComponent],
  templateUrl: './game-waiting.component.html',
  styleUrls: ['./game-waiting.component.css']
})
export class GameWaitingComponent implements OnInit, OnDestroy {
  gameId: string = '';
  game: GameResponse | null = null;
  loading: boolean = true;
  error: string = '';
  connectedUsers: User[] = [];
  private subscriptions: Subscription[] = [];
  private stompSubscriptions: any[] = []; // Utiliser any[] pour contourner le problème de typage
  currentUser: string = '';
  currentUserId: number | null = null;
  private intervalSubscription: Subscription | null = null;
  isSocketConnected: boolean = false;
  private joinAttempts: number = 0;
  private maxJoinAttempts: number = 3;
  isInWaitingRoom: boolean = true;
  private usersWhoLeftIds: Set<number> = new Set();
  private hasShownJoinSuccess = false;
  private hasShownLeaveInfo = false;
  gameStarted: boolean = false; ///< Indique si la partie a démarré
  showPasswordDialog = false;
  gamePasswordVerified = false;
  canAccessRoom = false; // Nouvelle propriété pour contrôler l'accès à la salle

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    public socketService: SocketService,
    private authService: AuthService,
    private webSocketService: WebSocketService,
    private toastr: ToastrService,
    private injector: Injector,
    private userService: UserService,
    private gameService: GameService,
    private webSocketGameService: WebSocketGameService,
    private cdr: ChangeDetectorRef,
    private publicApiService: PublicApiService
  ) { }

  ngOnInit(): void {
    // Récupérer l'ID du jeu depuis l'URL
    this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      if (id) {
        this.gameId = id;

        // Récupérer l'utilisateur courant
        const currentUserObj = this.authService.currentUserValue;
        this.currentUser = currentUserObj?.username || '';
        this.currentUserId = currentUserObj?.id || null;

        console.log(`[GameWaiting] Initialisation pour la partie ${this.gameId}, utilisateur: ${this.currentUser} (ID: ${this.currentUserId})`);

        // Vérifier si l'utilisateur peut accéder à la salle d'attente
        this.checkAccessibility();
      } else {
        this.error = 'ID de partie non trouvé.';
        this.loading = false;
      }
    });
  }

  ngOnDestroy(): void {
    console.log('[GameWaiting] Destruction du composant, nettoyage des ressources');

    // Arrêter les mises à jour périodiques
    if (this.intervalSubscription) {
      this.intervalSubscription.unsubscribe();
      console.log('[GameWaiting] Mises à jour périodiques arrêtées');
    }

    // Se désabonner de tous les événements de la socket
    this.subscriptions.forEach(sub => {
      sub.unsubscribe();
    });
    console.log('[GameWaiting] Désabonnement des souscriptions socket');

    // Se désabonner des souscriptions Stomp
    this.stompSubscriptions.forEach(sub => {
      if (sub && sub.unsubscribe) {
        try {
          sub.unsubscribe();
        } catch (error) {
          console.error('[GameWaiting] Erreur lors du désabonnement:', error);
        }
      }
    });
    console.log('[GameWaiting] Désabonnement des souscriptions Stomp');

    // Vérifier si nous sommes toujours dans la salle d'attente
    if (this.isInWaitingRoom) {
      console.log('[GameWaiting] Utilisateur toujours dans la salle, envoi de la requête de départ');

      // Quitter la salle d'attente seulement si nécessaire
      try {
        // Utiliser directement le service WebSocketGameService pour quitter proprement
        const gameId = parseInt(this.gameId, 10);
        if (!isNaN(gameId)) {
          // Obtenir le service WebSocketGameService via l'injecteur
          const webSocketGameService = this.injector.get(WebSocketGameService);
          webSocketGameService.leaveWaitingRoom(gameId);
          console.log(`[GameWaiting] Requête de départ envoyée via WebSocketGameService`);
        } else {
          // Fallback au leaveRoom classique
          this.leaveRoom();
          console.log(`[GameWaiting] Requête de départ envoyée via leaveRoom`);
        }
      } catch (error) {
        console.error('[GameWaiting] Erreur lors de la tentative de quitter la salle:', error);
      }
    } else {
      console.log('[GameWaiting] Utilisateur déjà marqué comme ayant quitté la salle');
    }

    // S'assurer que l'utilisateur n'est plus considéré dans la salle
    this.isInWaitingRoom = false;

    // Naviguer uniquement si la partie n'a pas démarré
    if (!this.gameStarted) {
      console.warn(`[GameWaiting][ngOnDestroy] Redirection vers /dashboard car gameStarted = ${this.gameStarted}`);
      this.router.navigate(['/dashboard']);
    } else {
      console.log(`[GameWaiting][ngOnDestroy] PAS de redirection car gameStarted = ${this.gameStarted}`);
    }
  }

  /**
   * Vérifie si l'utilisateur peut accéder à la salle d'attente
   */
  checkAccessibility(): void {
    this.loading = true;
    this.error = '';

    console.log(`[GameWaiting] Vérification de l'accessibilité de la partie ${this.gameId}`);

    // Utiliser le service public qui ne nécessite pas d'authentification
    this.publicApiService.getGamePublicInfo(this.gameId)
      .subscribe({
        next: (gameInfo) => {
          console.log(`[GameWaiting] Informations reçues pour la partie ${this.gameId}:`, gameInfo);

          // Convertir les dates en objets Date si elles ne le sont pas déjà
          let creationDate = new Date(); // Date par défaut

          if (gameInfo.creationDate) {
            try {
              // Si c'est déjà un objet Date, le garder tel quel
              if (gameInfo.creationDate instanceof Date) {
                creationDate = gameInfo.creationDate;
              }
              // Si c'est une chaîne de caractères, la convertir en Date
              else if (typeof gameInfo.creationDate === 'string') {
                creationDate = new Date(gameInfo.creationDate);
              }
              // Si c'est un nombre, le considérer comme un timestamp
              else if (typeof gameInfo.creationDate === 'number') {
                creationDate = new Date(gameInfo.creationDate);
              }
              // Si c'est un autre format, essayer de le convertir
              else {
                console.warn('[GameWaiting] Format de date non standard:', gameInfo.creationDate);
                creationDate = new Date(String(gameInfo.creationDate));
              }

              // Vérifier que la date est valide
              if (isNaN(creationDate.getTime())) {
                console.error('[GameWaiting] Date invalide:', gameInfo.creationDate);
                creationDate = new Date(); // Utiliser la date actuelle comme fallback
              }
            } catch (error) {
              console.error('[GameWaiting] Erreur lors de la conversion de la date:', error);
              creationDate = new Date(); // Utiliser la date actuelle comme fallback
            }
          }

          // Créer un objet de type GameResponse à partir des informations reçues
          // Ajouter les propriétés manquantes avec des valeurs par défaut
          this.game = {
            id: gameInfo.id,
            name: gameInfo.name,
            title: gameInfo.name,
            isPrivate: gameInfo.isPrivate,
            status: gameInfo.status,
            creatorUsername: gameInfo.creatorUsername,
            gridName: gameInfo.gridName,
            numRounds: gameInfo.numRounds,
            numTurns: gameInfo.numTurns,
            creationDate: creationDate,
            createdAt: creationDate,
            gridId: 0, // Valeur par défaut
            allowSpectators: true, // Valeur par défaut
            players: [] // Tableau vide par défaut
          };

          // Log pour vérifier la date
          console.log('[GameWaiting] Date formatée:', {
            original: gameInfo.creationDate,
            formatted: creationDate,
            isoString: creationDate.toISOString(),
            isValid: !isNaN(creationDate.getTime())
          });

          // Continuer le reste de la méthode...

          // Vérifier le nombre de joueurs dans la partie
          this.gameService.getGameById(this.gameId).subscribe({
            next: (fullGameData) => {
              const playerCount = fullGameData.players?.length || 0;
              console.log(`[GameWaiting] Nombre de joueurs actuels: ${playerCount}`);

              const currentUserObj = this.authService.currentUserValue;
              const username = currentUserObj?.username || '';

              // Vérifier si l'utilisateur est le créateur ou déjà dans la partie
              const isCreator = username === fullGameData.creatorUsername;
              const isAlreadyInGame = fullGameData.players?.includes(username) || false;

              if (playerCount >= 2 && !isCreator && !isAlreadyInGame) {
                // Salle pleine et l'utilisateur n'est ni le créateur ni un joueur actuel
                console.log(`[GameWaiting] Salle pleine (${playerCount} joueurs), accès refusé`);
                this.loading = false;
                this.canAccessRoom = false;
                this.error = "Cette partie est complète (maximum 2 joueurs).";
                this.toastr.error('Cette partie est déjà complète (maximum 2 joueurs)', 'Salle pleine');

                // Rediriger après un court délai
                setTimeout(() => {
                  this.router.navigate(['/dashboard'], {
                    queryParams: {
                      error: 'room_full',
                      message: 'La partie est complète (maximum 2 joueurs)'
                    }
                  });
                }, 2000);
                return;
              }

              // Si la partie est privée, vérifier le mot de passe
              if (gameInfo.isPrivate) {
                if (isCreator) {
                  // Le créateur n'a pas besoin de mot de passe
                  console.log(`[GameWaiting] Créateur détecté, accès autorisé sans mot de passe`);
                  this.gamePasswordVerified = true;
                  this.canAccessRoom = true;
                  this.loading = false;
                  this.continueInitialization();
                } else {
                  // L'utilisateur doit fournir un mot de passe
                  console.log(`[GameWaiting] Partie privée, demande de mot de passe`);
                  this.loading = false;
                  this.showPasswordDialog = true;
                }
              } else {
                // Partie publique, accès autorisé
                console.log(`[GameWaiting] Partie publique, accès autorisé`);
                this.gamePasswordVerified = true;
                this.canAccessRoom = true;
                this.loading = false;
                this.continueInitialization();
              }
            },
            error: (err) => {
              console.error('[GameWaiting] Erreur lors de la vérification des joueurs:', err);
              this.loading = false;
              this.error = `Erreur lors de la vérification des joueurs: ${err.message || 'Problème de connexion au serveur'}`;
              this.toastr.error(this.error, "Erreur");
            }
          });
        },
        error: (error) => {
          this.loading = false;
          console.error('[GameWaiting] Erreur lors du chargement de la partie:', error);
          this.error = `Erreur lors du chargement de la partie: ${error.message || error.statusText || 'Problème de connexion au serveur'}`;
          this.toastr.error(this.error, "Erreur");
        }
      });
  }

  /**
   * Continue l'initialisation du composant après avoir vérifié le mot de passe
   */
  continueInitialization(): void {
    // Vérifier d'abord si la salle n'est pas déjà pleine
    this.gameService.getGameById(this.gameId).subscribe({
      next: (gameData) => {
        if (gameData && gameData.players && gameData.players.length >= 2) {
          // Vérifier si l'utilisateur actuel est déjà dans la liste
          const currentUserObj = this.authService.currentUserValue;
          const username = currentUserObj?.username || '';

          // Si l'utilisateur actuel n'est pas le créateur et n'est pas déjà dans la partie
          if (username !== gameData.creatorUsername && !gameData.players.includes(username)) {
            console.log(`[GameWaiting] Salle déjà pleine avec ${gameData.players.length} joueurs, redirection vers dashboard`);
            this.toastr.error('Cette partie est déjà complète (maximum 2 joueurs)', 'Salle pleine');
            this.canAccessRoom = false; // Empêcher l'accès à la salle
            this.router.navigate(['/dashboard'], {
              queryParams: {
                error: 'room_full',
                message: 'La partie est complète (maximum 2 joueurs)'
              }
            });
            return;
          }
        }

        // Si on arrive ici, on peut continuer l'initialisation
        this.initializeWaitingRoom();
      },
      error: (err) => {
        console.error('[GameWaiting] Erreur lors de la vérification du nombre de joueurs:', err);
        // Continuer quand même, on gérera l'erreur plus tard
        this.initializeWaitingRoom();
      }
    });
  }

  /**
   * Initialise la salle d'attente avec les abonnements WebSocket
   */
  initializeWaitingRoom(): void {
    // 1. S'abonner au statut de connexion WebSocket
    const socketStatusSub = this.webSocketService.connectionStatus$().subscribe((connected: boolean) => {
      console.log(`[GameWaiting] Statut de connexion WebSocket mis à jour: ${connected}`);
      this.isSocketConnected = connected;

      // Si on vient d'être connecté et qu'on a un utilisateur, rejoindre la salle
      if (connected && this.currentUserId) {
        this.joinRoomWithRetry();
      }
    });
    this.subscriptions.push(socketStatusSub);

    // 2. S'abonner aux événements WebSocket généraux
    this.subscribeToWaitingRoomEvents();

    // 3. S'abonner aux événements spécifiques à cette partie
    this.setupGameSpecificSubscriptions();

    // 4. Charger les détails du jeu
    this.loadGameDetails();

    // 5. Si déjà connecté, rejoindre la salle immédiatement
    if (this.webSocketService.isConnected() && this.currentUserId) {
      this.joinRoomWithRetry();
    }

    // 6. Démarrer les mises à jour périodiques
    this.startPeriodicUpdates();
  }

  /**
   * Démarrer les mises à jour périodiques de la liste des utilisateurs
   */
  startPeriodicUpdates(): void {
    console.log('[GameWaiting] Démarrage des mises à jour périodiques');
    // Augmenter la fréquence des mises à jour pour une meilleure réactivité
    let counter = 0; // Compteur local pour la méthode

    this.intervalSubscription = interval(2000).subscribe(() => {
      console.log('[GameWaiting] Mise à jour périodique de la liste des utilisateurs');

      // Vérifier l'état de la connexion
      if (!this.webSocketService.isConnected()) {
        console.warn('[GameWaiting] Mise à jour périodique - WebSocket déconnecté');
        return;
      }

      // IMPORTANT: Vérifier que le nombre de joueurs ne dépasse pas 2
      if (this.connectedUsers.length > 2) {
        console.warn(`[GameWaiting] Détection de ${this.connectedUsers.length} joueurs (>2), limitation appliquée`);

        // Identifier le créateur
        const creator = this.connectedUsers.find(u => u.username === this.game?.creatorUsername) || this.connectedUsers[0];

        // Identifier l'utilisateur courant
        const currentUserObj = this.authService.currentUserValue;
        const currentUser = currentUserObj ?
          this.connectedUsers.find(u => u.id === currentUserObj.id) : null;

        // Si l'utilisateur courant n'est ni le créateur ni parmi les deux premiers joueurs, rediriger
        if (currentUserObj && creator) {
          const isCreator = creator.id === currentUserObj.id;

          if (!isCreator) {
            // Chercher si l'utilisateur est le second joueur
            const otherPlayers = this.connectedUsers.filter(u => u.id !== creator.id);
            const isSecondPlayer = otherPlayers.length > 0 && otherPlayers[0].id === currentUserObj.id;

            if (!isSecondPlayer) {
              console.warn(`[GameWaiting] L'utilisateur actuel n'est ni le créateur ni le second joueur, redirection vers dashboard`);
              this.toastr.error('Cette partie est déjà complète (maximum 2 joueurs)', 'Salle pleine');
              this.isInWaitingRoom = false;
              this.router.navigate(['/dashboard'], {
                queryParams: {
                  error: 'room_full',
                  message: 'La partie est complète (maximum 2 joueurs)'
                }
              });
              return;
            }
          }
        }

        // Limiter l'affichage à 2 joueurs maximum
        if (this.connectedUsers.length > 2) {
          const limitedUsers: User[] = [];

          // Ajouter le créateur en premier
          limitedUsers.push(creator as User);

          // Ajouter l'utilisateur courant s'il n'est pas le créateur
          if (currentUser && currentUser.id !== creator.id) {
            limitedUsers.push(currentUser as User);
          }
          // Sinon, ajouter le premier joueur qui n'est pas le créateur
          else {
            const firstNonCreator = this.connectedUsers.find(u => u.id !== creator.id);
            if (firstNonCreator) {
              limitedUsers.push(firstNonCreator as User);
            }
          }

          console.log(`[GameWaiting] Liste des utilisateurs limitée de ${this.connectedUsers.length} à ${limitedUsers.length}`);
          this.connectedUsers = limitedUsers;
        }
      }

      // Vérifier si l'utilisateur est bien dans la liste
      this.ensureCurrentUserInList();

      // Demander la liste complète des utilisateurs toutes les 3 cycles
      counter = (counter + 1) % 3;
      if (counter === 0) {
        console.log('[GameWaiting] Demande complète de la liste tous les 3 cycles');
        this.requestUsersList();
      }
    });
  }

  /**
   * S'assure que l'utilisateur courant est bien dans la liste
   */
  ensureCurrentUserInList(): void {
    if (!this.isInWaitingRoom) {
      console.log('[GameWaiting] ensureCurrentUserInList ignoré car isInWaitingRoom = false');
      return;
    }
    const currentUserObj = this.authService.currentUserValue;
    if (!currentUserObj) {
      console.warn('[GameWaiting] Impossible de vérifier l\'utilisateur courant: non connecté');
      return;
    }

    console.log(`[GameWaiting] Vérification que l'utilisateur ${currentUserObj.username} est dans la liste`);
    console.log(`[GameWaiting] Liste actuelle: ${this.connectedUsers.length} utilisateurs`);

    this.connectedUsers.forEach(user => {
      console.log(`[GameWaiting]  - ${user.username} (ID: ${user.id})`);
    });

    if (!this.connectedUsers.some(u => u.id === currentUserObj.id)) {
      console.warn(`[GameWaiting] L'utilisateur courant n'est pas dans la liste, tentative de correction...`);

      // Si l'utilisateur n'est pas dans la liste après plusieurs tentatives
      // on tente de rejoindre à nouveau la salle
      if (this.joinAttempts < this.maxJoinAttempts) {
        this.joinAttempts++;
        console.log(`[GameWaiting] Tentative #${this.joinAttempts}/${this.maxJoinAttempts} de rejoindre la salle`);
        this.joinRoom();
      } else {
        console.log(`[GameWaiting] Nombre maximum de tentatives atteint (${this.maxJoinAttempts}), ajout manuel de l'utilisateur`);
        this.synchronizeUser(true);

        // Réinitialiser le compteur de tentatives après un certain temps
        setTimeout(() => {
          console.log('[GameWaiting] Réinitialisation du compteur de tentatives de jointure');
          this.joinAttempts = 0;
        }, 10000);
      }
    } else {
      // Réinitialiser le compteur de tentatives, car l'utilisateur est bien dans la liste
      if (this.joinAttempts > 0) {
        console.log('[GameWaiting] Utilisateur présent dans la liste, réinitialisation du compteur de tentatives');
        this.joinAttempts = 0;
      }
    }
  }

  /**
   * Afficher les informations d'authentification pour débogage
   */
  logAuthStatus(): void {
    const currentUser = this.authService.currentUserValue;
    console.log('[GameWaiting] Statut d\'authentification:');
    console.log('- Utilisateur connecté:', !!currentUser);
    if (currentUser) {
      console.log('- ID:', currentUser.id);
      console.log('- Nom d\'utilisateur:', currentUser.username);
      // Ne pas afficher le rôle s'il n'existe pas dans le modèle User
    }
  }

  /**
   * Demande au serveur d'afficher l'état des salles d'attente (débogage)
   */
  debugWaitingRooms(): void {
    console.log('[GameWaiting] Demande de débogage des salles d\'attente');
    // Passer l'ID de la partie au service de socket pour éviter l'erreur "Game ID manquant"
    this.socketService.debugWaitingRooms(this.gameId);
    this.forceRefreshUsers();
  }

  /**
   * Force le rafraîchissement complet de la liste des utilisateurs connectés
   */
  forceRefreshUsers(): void {
    console.log(`[GameWaiting] Forçage du rafraîchissement des utilisateurs pour la partie ${this.gameId}`);

    // Demander la liste des utilisateurs au serveur
    this.requestUsersList();

    // Après un court délai, vérifier que l'utilisateur courant est bien présent
    setTimeout(() => {
      // Obtenir l'utilisateur courant
      const currentUserObj = this.authService.currentUserValue;
      if (!currentUserObj) return;

      // S'assurer que l'utilisateur courant est bien dans la liste
      if (!this.connectedUsers.some(u => u.id === currentUserObj.id)) {
        console.log(`[GameWaiting] Ajout manuel de l'utilisateur courant (ID: ${currentUserObj.id})`);
        this.addCurrentUserToList();
      }

      console.log(`[GameWaiting] État après rafraîchissement: ${this.connectedUsers.length} utilisateurs`);
      this.connectedUsers.forEach(user => {
        console.log(`[GameWaiting]   - Utilisateur: ${user.username} (ID: ${user.id})`);
      });
    }, 1000);
  }

  /**
   * Charger les détails du jeu
   */
  loadGameDetails(): void {
    this.loading = true;
    this.gameService.getGameById(this.gameId).subscribe({
      next: (response: GameResponse) => {
        // S'assurer que les propriétés nécessaires existent
        if (response) {
          // Assurer la compatibilité des champs
          if (!response.title) {
            response.title = response.name;
          }

          if (!response.createdAt && response.creationDate) {
            response.createdAt = response.creationDate;
          }

          // Si la description n'est pas définie, en créer une à partir des infos disponibles
          if (!response.description) {
            response.description = `Partie créée par ${response.creatorUsername} avec la grille ${response.gridName}. ${response.numRounds} rounds, ${response.numTurns} tours par round.`;
          }
        }

        this.game = response;
        this.loading = false;
      },
      error: (error: HttpErrorResponse) => {
        this.error = error.error?.message || 'Erreur lors du chargement des détails du jeu.';
        this.loading = false;
      }
    });
  }

  /**
   * Rejoindre la salle d'attente
   */
  joinRoom(): void {
    if (!this.isInWaitingRoom) {
      console.log('[GameWaiting] joinRoom ignoré car isInWaitingRoom = false');
      return;
    }
    if (!this.webSocketService.isConnected()) {
      console.log('[GameWaiting] Tentative de rejoindre la salle mais WebSocket non connecté, tentative de reconnexion...');
      this.webSocketService.forceReconnect();
      setTimeout(() => this.joinRoom(), 1000);
      return;
    }

    const currentUserObj = this.authService.currentUserValue;
    if (!currentUserObj) {
      console.error('[GameWaiting] Impossible de rejoindre la salle: utilisateur non connecté');
      this.error = 'Vous devez être connecté pour rejoindre une partie.';
      return;
    }

    console.log(`[GameWaiting] Tentative de rejoindre la salle d'attente pour la partie ${this.gameId}`);

    try {
      // 1. Marquer l'utilisateur comme étant en jeu côté client
      this.userService.markUserInGame(currentUserObj.username);

      // 2. Ajouter l'utilisateur à la liste locale immédiatement
      this.addCurrentUserToList();

      // 3. Envoyer une seule requête de jointure avec timestamp
      const joinRequest = {
        action: 'join',
        gameId: this.gameId,
        userId: currentUserObj.id,
        username: currentUserObj.username,
        timestamp: Date.now()
      };

      // 4. Utiliser un seul canal pour la notification
      this.webSocketService.publish('/app/games.waiting.action', joinRequest);

      // 5. Demander la liste des utilisateurs une seule fois après un court délai
      setTimeout(() => {
        this.requestUsersList();
      }, 500);

      // Afficher la notification de succès une seule fois
      if (!this.hasShownJoinSuccess) {
        this.toastr.success(`Vous avez rejoint la salle d'attente`, 'Connexion réussie');
        this.hasShownJoinSuccess = true;
      }
    } catch (error) {
      console.error('[GameWaiting] Erreur lors de la tentative de jointure de la salle:', error);
      this.error = 'Erreur lors de la tentative de rejoindre la salle d\'attente.';
    }
  }

  /**
   * Synchroniser l'utilisateur courant - s'assurer qu'il est dans la liste locale et côté serveur
   * @param forceAdd Forcer l'ajout même si l'utilisateur est déjà dans la liste locale
   */
  private synchronizeUser(forceAdd: boolean = false): void {
    const currentUserObj = this.authService.currentUserValue;
    if (!currentUserObj) {
      console.warn('[GameWaiting] Synchronisation impossible: utilisateur non connecté');
      return;
    }

    // Vérifier si l'utilisateur est dans la liste locale
    const isInLocalList = this.connectedUsers.some(u => u.id === currentUserObj.id);
    console.log(`[GameWaiting] Synchronisation - utilisateur ${currentUserObj.username} présent localement: ${isInLocalList}`);

    // Ajouter l'utilisateur à la liste si nécessaire
    if (forceAdd || !isInLocalList) {
      console.log(`[GameWaiting] Synchronisation - ajout ${forceAdd ? 'forcé' : 'nécessaire'} de l'utilisateur ${currentUserObj.username}`);
      this.addCurrentUserToList();

      // Renvoyer une notification côté serveur pour s'assurer que tout le monde voit cet utilisateur
      const syncRequest = {
        action: 'join',
        gameId: this.gameId,
        userId: currentUserObj.id,
        username: currentUserObj.username,
        _sync: true // Marqueur pour le débogage
      };

      console.log('[GameWaiting] Envoi d\'une demande de synchronisation au serveur:', syncRequest);
      this.socketService.emit('joinWaitingRoom', syncRequest);

      // Également via websocket direct
      this.webSocketService.publish('/app/games.waiting.action', syncRequest);
    } else {
      console.log(`[GameWaiting] Synchronisation - utilisateur ${currentUserObj.username} déjà dans la liste locale`);
    }
  }

  /**
   * Ajoute l'utilisateur courant à la liste des utilisateurs connectés
   * Cela sert de solution de secours si le serveur ne renvoie pas correctement la liste
   */
  addCurrentUserToList(): void {
    const currentUser = this.authService.currentUserValue;
    if (!currentUser) return;

    // Vérifier si l'utilisateur est déjà dans la liste
    if (!this.connectedUsers.some(user => user.id === currentUser.id)) {
      console.log(`[GameWaiting] Ajout manuel de l'utilisateur courant à la liste`);
      this.connectedUsers.push({
        id: currentUser.id,
        username: currentUser.username
      });
    }
  }

  /**
   * Demander la liste des utilisateurs dans la salle d'attente
   */
  requestUsersList(): void {
    console.log(`[GameWaiting] Demande de la liste des utilisateurs pour la partie #${this.gameId}`);

    // Récupérer à nouveau l'utilisateur courant pour s'assurer qu'il est à jour
    const currentUser = this.authService.currentUserValue;
    if (!currentUser) {
      console.error('[GameWaiting] Utilisateur non authentifié lors de la demande de liste');
      return;
    }

    // Vérifier la connexion WebSocket
    if (!this.webSocketService.isConnected()) {
      console.error('[GameWaiting] WebSocket non connecté, impossible de demander la liste');
      return;
    }

    console.log(`[GameWaiting] Envoi de la demande avec ID=${currentUser.id}, Username=${currentUser.username}`);

    // S'assurer que gameId est bien une chaîne
    const gameIdString = this.gameId.toString();

    // Envoyer la demande de liste au serveur
    this.socketService.emit('getUsersInWaitingRoom', {
      gameId: gameIdString,
      userId: currentUser.id,
      username: currentUser.username
    });

    // Déboguer l'état des salles d'attente côté serveur
    setTimeout(() => {
      this.socketService.emit('debugWaitingRooms', {});
    }, 300);
  }

  /**
   * Assure une double jointure de la salle d'attente pour maximiser les chances de synchronisation
   */
  joinRoomWithRetry(): void {
    if (!this.isInWaitingRoom) {
      console.log('[GameWaiting] joinRoomWithRetry ignoré car isInWaitingRoom = false');
      return;
    }
    console.log(`[GameWaiting] Jointure avec retry pour la partie ${this.gameId}`);

    // Réinitialiser le compteur de tentatives
    this.joinAttempts = 0;

    // Première jointure
    this.joinRoom();

    // Deuxième jointure après un délai
    setTimeout(() => {
      console.log(`[GameWaiting] Seconde tentative de jointure après délai`);
      this.joinRoom();

      // Demander la liste des utilisateurs après un autre délai
      setTimeout(() => {
        console.log(`[GameWaiting] Demande finale de la liste des utilisateurs`);
        this.requestUsersList();

        // Vérifier une dernière fois que l'utilisateur est bien dans la liste
        setTimeout(() => {
          this.ensureCurrentUserInList();
        }, 500);
      }, 1000);
    }, 2000);
  }

  /**
   * S'abonner aux topics spécifiques à la partie pour recevoir les mises à jour des utilisateurs
   */
  setupGameSpecificSubscriptions(): void {
    console.log(`[GameWaiting] Configuration des abonnements spécifiques à la partie ${this.gameId}`);

    // Liste des topics à surveiller
    const specificTopicPaths = [
      `/topic/games/waiting/${this.gameId}/users`,
      `/topic/gameSpecificUsers/${this.gameId}`
    ];

    // S'abonner à chaque topic
    specificTopicPaths.forEach(topic => {
      console.log(`[GameWaiting] Abonnement au topic: ${topic}`);

      const subscription = this.webSocketService.subscribe(topic, (message) => {
        console.log(`[GameWaiting] Message reçu sur topic ${topic}:`, message);

        try {
          // Extraire les données du message
          let data: any;

          if (typeof message === 'string') {
            data = JSON.parse(message);
          } else if (message && message.body) {
            data = JSON.parse(message.body);
          } else if (typeof message === 'object') {
            data = message;
          } else {
            console.warn(`[GameWaiting] Format de message non reconnu:`, message);
            return;
          }

          console.log(`[GameWaiting] Données extraites du message:`, data);

          // Si le message contient un gameId explicite, vérifier qu'il correspond à notre partie
          if (data.gameId && data.gameId !== this.gameId && data.gameId.toString() !== this.gameId.toString()) {
            console.log(`[GameWaiting] Message ignoré car pour une autre partie (${data.gameId} vs ${this.gameId})`);
            return;
          }

          // Traitement des listes d'utilisateurs
          if (data.users && Array.isArray(data.users)) {
            console.log(`[GameWaiting] Liste d'utilisateurs reçue: ${data.users.length} utilisateurs`);

            // Filtrer les utilisateurs invalides
            const validUsers = data.users.filter(u => u && u.id && u.username);

            if (validUsers.length < data.users.length) {
              console.warn(`[GameWaiting] Certains utilisateurs reçus sont invalides, filtrage appliqué`);
              data.users = validUsers;
            }

            // Filtrer aussi les utilisateurs qui ont quitté récemment
            if (this.usersWhoLeftIds.size > 0) {
              const filteredUsers = data.users.filter(u => !this.usersWhoLeftIds.has(Number(u.id)));

              if (filteredUsers.length < data.users.length) {
                console.log(`[GameWaiting] Suppression des utilisateurs qui ont quitté (${data.users.length} -> ${filteredUsers.length})`);
                data.users = filteredUsers;
              }
            }

            // Mise à jour de la liste des utilisateurs
            this.connectedUsers = [...data.users];

            // Vérifier que l'utilisateur courant est bien présent
            this.ensureCurrentUserInList();

            // Forcer une mise à jour de l'interface
            this.cdr.detectChanges();
          }
        } catch (error) {
          console.error(`[GameWaiting] Erreur lors du traitement du message:`, error);
        }
      });

      if (subscription) {
        this.stompSubscriptions.push(subscription);
      } else {
        console.warn(`[GameWaiting] Échec de l'abonnement au topic ${topic}`);
      }
    });

    // S'abonner au démarrage de la partie
    const startTopic = `/topic/games/waiting/${this.gameId}/start`;
    const startSub = this.webSocketService.subscribe(startTopic, (message) => {
      try {
        let data: any;
        if (typeof message === 'string') {
          data = JSON.parse(message);
        } else if (message && message.body) {
          data = JSON.parse(message.body);
        } else if (typeof message === 'object') {
          data = message;
        }
        if (data && data.success && data.gameId && data.gameId.toString() === this.gameId.toString()) {
          this.gameStarted = true;
          console.log(`[GameWaiting] Redirection vers la page de jeu (play) pour la partie ${this.gameId}`);
          /**
           * \brief Redirection to the game play page when the game starts.
           * This ensures all players are redirected to the play page (GamePlayComponent) when the creator starts the game.
           * Communication between players is maintained for future real-time chat implementation.
           */
          this.router.navigate([`/play/${this.gameId}`]);
        }
      } catch (e) {
        console.error('[GameWaiting] Erreur lors du traitement du démarrage de la partie:', e);
      }
    });
    if (startSub) {
      this.stompSubscriptions.push(startSub);
    }
  }

  /**
   * Configurer l'abonnement spécifique pour les départs d'utilisateurs
   */
  private setupUserLeftSubscription(): void {
    const gameSpecificUserLeftSub = this.webSocketService.subscribe(`/topic/gameSpecificUsers/${this.gameId}/user-left`, (message) => {
      console.log(`[GameWaiting] Message de départ reçu sur topic gameSpecificUsers:`, message);
      let data;

      try {
        if (typeof message === 'string') {
          data = JSON.parse(message);
        } else if (message && message.body) {
          data = JSON.parse(message.body);
        } else if (typeof message === 'object') {
          data = message;
        }

        if (!data) {
          console.warn(`[GameWaiting] Format de message non reconnu:`, message);
          return;
        }

        // Identifier l'utilisateur qui part
        const userId = data.userId || (data.user ? data.user.id : null);
        if (!userId) {
          console.warn(`[GameWaiting] ID utilisateur manquant dans le message de départ`);
          return;
        }

        console.log(`[GameWaiting] Départ détecté pour l'utilisateur ID:${userId}`);

        // Ne pas retirer l'utilisateur courant
        const currentUserObj = this.authService.currentUserValue;
        if (currentUserObj && userId.toString() === currentUserObj.id.toString()) {
          console.log(`[GameWaiting] Ne pas retirer l'utilisateur courant de la liste`);
          return;
        }

        // Ajouter l'utilisateur à la liste des utilisateurs ayant quitté
        this.usersWhoLeftIds.add(Number(userId));

        // Retirer l'utilisateur de la liste
        const beforeLength = this.connectedUsers.length;
        this.connectedUsers = this.connectedUsers.filter(u => u.id?.toString() !== userId.toString());
        const afterLength = this.connectedUsers.length;

        if (beforeLength !== afterLength) {
          console.log(`[GameWaiting] Utilisateur retiré via gameSpecificUsers (${beforeLength} -> ${afterLength})`);
        }
      } catch (error) {
        console.error(`[GameWaiting] Erreur lors du traitement du message de départ:`, error);
      }
    });

    if (gameSpecificUserLeftSub) {
      this.stompSubscriptions.push(gameSpecificUserLeftSub);
    }
  }

  /**
   * Quitter la salle d'attente
   */
  leaveRoom() {
    console.log(`[GameWaiting] Demande de départ de la salle pour la partie ${this.gameId}`);

    const user = this.authService.currentUserValue;
    if (!user) {
      console.error(`[GameWaiting] Impossible de quitter la salle: utilisateur non connecté`);
      return;
    }

    // Marquer comme non-connecté localement immédiatement
    this.isInWaitingRoom = false;

    // Se retirer de la liste locale
    this.connectedUsers = this.connectedUsers.filter(u => u.id !== user.id);

    // S'ajouter à la liste des utilisateurs ayant quitté pour éviter d'être réajouté automatiquement
    this.usersWhoLeftIds.add(user.id);

    // Préparer la requête avec toutes les informations nécessaires
    const leaveRequest = {
      action: 'leave',
      gameId: this.gameId,
      userId: user.id,
      username: user.username
    };

    console.log(`[GameWaiting] Envoi de la requête de départ:`, leaveRequest);

    // Utilisateurs actuellement connectés (pour référence)
    console.log(`[GameWaiting] Utilisateurs connectés avant départ: ${this.connectedUsers.length}`);
    this.connectedUsers.forEach(u => console.log(`[GameWaiting]   - ${u.username} (ID: ${u.id})`));

    // Nettoyer les abonnements websocket inutiles
    this.cleanupWebSocketSubscriptions();

    // Utiliser toutes les méthodes disponibles pour quitter
    try {
      const gameId = parseInt(this.gameId, 10);
      if (!isNaN(gameId)) {
        console.log(`[GameWaiting] Utilisation du WebSocketGameService pour quitter la partie ${gameId}`);
        this.webSocketGameService.leaveWaitingRoom(gameId);
      }

      // Envoyer via socketService également pour compatibilité
      this.socketService.emit('leaveWaitingRoom', leaveRequest);
      console.log(`[GameWaiting] Requête de départ envoyée via socketService`);

      // Utiliser aussi les endpoints directs
      if (this.webSocketService.isConnected()) {
        // Envoyer sur l'endpoint principal
        this.webSocketService.publish('/app/games.waiting.action', leaveRequest);
        console.log(`[GameWaiting] Requête de départ envoyée via WebSocketService (action)`);

        // Envoyer sur l'endpoint spécifique à cette partie
        this.webSocketService.publish(`/app/games/${this.gameId}/leave`, leaveRequest);
        console.log(`[GameWaiting] Requête de départ envoyée via endpoint spécifique`);
      }

      // Informer le service utilisateur que nous ne sommes plus en jeu
      this.userService.markUserNotInGame(user.username);
      console.log(`[GameWaiting] Utilisateur ${user.username} marqué comme n'étant plus en jeu`);

      // Attendre un court instant pour que les messages soient traités
      setTimeout(() => {
        // Forcer la liste locale à être vide concernant cet utilisateur
        if (this.connectedUsers.some(u => u.id === user.id)) {
          console.log(`[GameWaiting] Suppression forcée de l'utilisateur local`);
          this.connectedUsers = this.connectedUsers.filter(u => u.id !== user.id);
        }
        // Rediriger uniquement si la partie n'a pas démarré
        if (!this.gameStarted) {
          console.warn(`[GameWaiting][leaveRoom] Redirection vers /dashboard car gameStarted = ${this.gameStarted}`);
          this.router.navigate(['/dashboard']);
        } else {
          console.log(`[GameWaiting][leaveRoom] PAS de redirection car gameStarted = ${this.gameStarted}`);
        }
      }, 300);
    } catch (error) {
      console.error(`[GameWaiting] Erreur lors de l'envoi de la requête de départ:`, error);
      // Quand même naviguer en cas d'erreur
      if (!this.gameStarted) {
        this.router.navigate(['/dashboard']);
      }
    }

    this.showLeaveNotificationOnce();
  }

  /**
   * Nettoyer les abonnements websocket qui ne sont plus nécessaires
   */
  private cleanupWebSocketSubscriptions(): void {
    console.log(`[GameWaiting] Nettoyage des abonnements websocket`);

    // Désabonner de tous les topics spécifiques à cette partie
    const topicsToCleanup = [
      `/topic/gameSpecificUsers/${this.gameId}`,
      `/topic/games/waiting/${this.gameId}`,
      `/topic/users/game/${this.gameId}`
    ];

    this.stompSubscriptions = this.stompSubscriptions.filter(sub => {
      if (sub) {
        try {
          // Vérifier si cette souscription concerne l'un des topics à nettoyer
          const shouldCleanup = topicsToCleanup.some(topic =>
            sub.destination && sub.destination.includes(topic)
          );

          if (shouldCleanup) {
            console.log(`[GameWaiting] Désabonnement du topic: ${sub.destination}`);
            sub.unsubscribe();
            return false; // Retirer de la liste
          }
        } catch (error) {
          console.warn(`[GameWaiting] Erreur lors du nettoyage d'un abonnement:`, error);
        }
      }
      return true; // Garder dans la liste
    });
  }

  /**
   * Souscrire aux événements de la salle d'attente
   */
  subscribeToWaitingRoomEvents(): void {
    console.log(`[GameWaiting] Souscription aux événements de la salle d'attente pour la partie ${this.gameId}`);

    // Mise à jour de la liste des utilisateurs connectés via WebSocket
    // En passant le gameId, on écoute aussi les messages sur le topic spécifique à la partie
    const usersSub = this.socketService.listen('waitingRoomUsers', this.gameId).subscribe((data: any) => {
      console.log(`[GameWaiting] Événement 'waitingRoomUsers' reçu:`, data);
      console.log(`[GameWaiting] Source: ${data._sourceTopic || 'inconnue'}`);

      if (!data.gameId) {
        console.warn(`[GameWaiting] Message sans gameId, vérification du contenu:`, data);
        // Essayer de trouver un gameId dans les données
        if (data._sourceTopic && data._sourceTopic.includes(this.gameId)) {
          console.log(`[GameWaiting] GameId trouvé dans le topic: ${this.gameId}`);
          data.gameId = this.gameId;
        }
      }

      // Vérifier si le message concerne notre partie
      if (data.gameId && data.gameId.toString() === this.gameId.toString()) {
        if (data.users && Array.isArray(data.users)) {
          // Créer une nouvelle liste pour éviter les problèmes de référence
          const updatedUsers = [...data.users];

          // Ajouter des logs détaillés
          console.log(`[GameWaiting] Liste reçue contient ${updatedUsers.length} utilisateurs:`);
          updatedUsers.forEach(user => {
            console.log(`[GameWaiting]   - Utilisateur: ${user.username} (ID: ${user.id})`);
          });

          // Conserver l'utilisateur courant s'il est dans notre liste locale mais pas dans la liste reçue
          const currentUserObj = this.authService.currentUserValue;
          const currentUserInLocalList = currentUserObj &&
            this.connectedUsers.some(u => u.id === currentUserObj.id);
          const currentUserInReceivedList = currentUserObj &&
            updatedUsers.some(u => u.id === currentUserObj.id);

          if (currentUserInLocalList && !currentUserInReceivedList && currentUserObj) {
            console.warn(`[GameWaiting] Utilisateur courant absent de la liste reçue mais présent localement, conservation`);
            const localCurrentUser = this.connectedUsers.find(u => u.id === currentUserObj.id);
            if (localCurrentUser) {
              updatedUsers.push(localCurrentUser);
            }
          }

          // Mettre à jour la liste des utilisateurs connectés
          this.connectedUsers = updatedUsers;

          // S'assurer que l'utilisateur courant est bien présent
          if (currentUserObj && !this.connectedUsers.some(u => u.id === currentUserObj.id)) {
            console.log(`[GameWaiting] L'utilisateur courant ${currentUserObj.username} n'est pas dans la liste reçue, ajout manuel`);
            this.addCurrentUserToList();
          }
        } else {
          console.warn(`[GameWaiting] Données de users non valides:`, data.users);
          // S'assurer que l'utilisateur courant est au moins présent
          this.addCurrentUserToList();
        }
      } else {
        console.warn(`[GameWaiting] Message reçu pour un autre gameId: ${data.gameId}, attendu: ${this.gameId}`);
      }
    });

    // Abonnement direct aux topics spécifiques
    const topicSub = this.webSocketService.subscribe(`/topic/games/waiting/${this.gameId}/users`, (message) => {
      console.log(`[GameWaiting] Message direct reçu sur topic spécifique:`, message);
      try {
        if (message && message.body) {
          const data = JSON.parse(message.body);
          console.log(`[GameWaiting] Données du topic spécifique:`, data);

          if (data.gameId === this.gameId && data.users && Array.isArray(data.users)) {
            console.log(`[GameWaiting] Liste directe reçue: ${data.users.length} utilisateurs`);

            // Conserver l'utilisateur courant s'il est dans notre liste locale mais pas dans la liste reçue
            const currentUserObj = this.authService.currentUserValue;
            const currentUserInLocalList = currentUserObj &&
              this.connectedUsers.some(u => u.id === currentUserObj.id);
            const currentUserInReceivedList = currentUserObj &&
              data.users.some(u => u.id === currentUserObj.id);

            // Créer une nouvelle liste à partir des données reçues
            const newUsersList = [...data.users];

            if (currentUserInLocalList && !currentUserInReceivedList && currentUserObj) {
              console.warn(`[GameWaiting] Utilisateur courant absent de la liste directe mais présent localement`);
              const localCurrentUser = this.connectedUsers.find(u => u.id === currentUserObj.id);
              if (localCurrentUser) {
                newUsersList.push(localCurrentUser);
              }
            }

            // Mettre à jour la liste des utilisateurs
            this.connectedUsers = newUsersList;

            // Vérifier que l'utilisateur courant est présent
            if (currentUserObj && !this.connectedUsers.some(u => u.id === currentUserObj.id)) {
              this.addCurrentUserToList();
            }
          }
        }
      } catch (error) {
        console.error(`[GameWaiting] Erreur lors du traitement du message spécifique:`, error);
      }
    });

    // Écouter aussi les jointures d'utilisateurs
    const userJoinSub = this.socketService.listen('userJoinedWaitingRoom', this.gameId).subscribe((data: any) => {
      console.log(`[GameWaiting] Événement 'userJoinedWaitingRoom' reçu:`, data);
      console.log(`[GameWaiting] Source: ${data._sourceTopic || 'inconnue'}`);

      if (!data.gameId && data._sourceTopic && data._sourceTopic.includes(this.gameId)) {
        console.log(`[GameWaiting] Ajout du gameId manquant à partir du topic`);
        data.gameId = this.gameId;
      }

      if (data.gameId && data.gameId.toString() === this.gameId.toString() && data.user) {
        // Vérifier si l'utilisateur n'est pas déjà dans la liste (en comparant par ID et non par username)
        if (!this.connectedUsers.some(u => u.id === data.user.id)) {
          console.log(`[GameWaiting] Ajout de l'utilisateur ${data.user.username} (ID: ${data.user.id}) à la liste`);
          this.connectedUsers = [...this.connectedUsers, data.user];
        } else {
          console.log(`[GameWaiting] Utilisateur ${data.user.username} déjà présent dans la liste`);
        }
      } else if (!data.gameId || !data.user) {
        console.warn(`[GameWaiting] Données incomplètes dans l'événement userJoinedWaitingRoom:`, data);
      }
    });

    // Écouter les départs d'utilisateurs
    const userLeaveSub = this.socketService.listen('userLeftWaitingRoom', this.gameId).subscribe((data: any) => {
      console.log(`[GameWaiting] Événement 'userLeftWaitingRoom' reçu:`, data);
      console.log(`[GameWaiting] Source: ${data._sourceTopic || 'inconnue'}`);

      if (!data.gameId && data._sourceTopic && data._sourceTopic.includes(this.gameId)) {
        console.log(`[GameWaiting] Ajout du gameId manquant à partir du topic`);
        data.gameId = this.gameId;
      }

      if (data.gameId && data.gameId.toString() === this.gameId.toString()) {
        // Identifier l'utilisateur qui part par son ID
        const userId = data.userId || (data.user ? data.user.id : null);

        if (!userId) {
          console.warn(`[GameWaiting] Événement de départ sans ID utilisateur:`, data);
          return;
        }

        console.log(`[GameWaiting] Traitement du départ de l'utilisateur ID:${userId}`);

        // Vérifier si c'est l'utilisateur courant - ne pas le retirer si c'est le cas
        const currentUserObj = this.authService.currentUserValue;
        if (currentUserObj && userId.toString() === currentUserObj.id.toString()) {
          console.log(`[GameWaiting] Tentative de retrait de l'utilisateur courant ignorée`);
          return;
        }

        // État avant suppression
        console.log(`[GameWaiting] Liste avant suppression: ${this.connectedUsers.length} utilisateurs`);

        // Retirer l'utilisateur par ID
        const beforeLength = this.connectedUsers.length;
        this.connectedUsers = this.connectedUsers.filter((u: any) => {
          // Convertir les IDs en chaînes pour comparaison fiable
          const result = u.id?.toString() !== userId.toString();
          if (!result) {
            console.log(`[GameWaiting] Suppression de l'utilisateur ${u.username} (ID: ${u.id})`);
          }
          return result;
        });
        const afterLength = this.connectedUsers.length;

        console.log(`[GameWaiting] Utilisateur retiré: ${beforeLength !== afterLength} (Avant: ${beforeLength}, Après: ${afterLength})`);

        // Forcer une actualisation de la liste après un court délai
        setTimeout(() => {
          console.log(`[GameWaiting] Demande de la liste à jour après départ`);
          this.requestUsersList();
        }, 500);
      }
    });

    // Écouter aussi directement le topic spécifique des départs (approche WebSocket)
    const specificUserLeftSub = this.webSocketService.subscribe(`/topic/games/waiting/${this.gameId}/user-left`, (message) => {
      console.log(`[GameWaiting] Message direct reçu sur topic spécifique de départ:`, message);
      try {
        let data: any;

        if (typeof message === 'string') {
          data = JSON.parse(message);
        } else if (message && message.body) {
          data = JSON.parse(message.body);
        } else if (typeof message === 'object') {
          data = message;
        } else {
          console.warn(`[GameWaiting] Format de message non reconnu:`, message);
          return;
        }

        console.log(`[GameWaiting] Données du départ sur topic spécifique:`, data);

        // Identifier l'utilisateur qui part
        const userId = data.userId || (data.user ? data.user.id : null);

        if (!userId) {
          console.warn(`[GameWaiting] ID utilisateur manquant dans le message de départ`);
          return;
        }

        // Ne pas retirer l'utilisateur courant
        const currentUserObj = this.authService.currentUserValue;
        if (currentUserObj && userId.toString() === currentUserObj.id.toString()) {
          console.log(`[GameWaiting] Ignorer le départ de l'utilisateur courant`);
          return;
        }

        // Retirer l'utilisateur de la liste locale
        const beforeLength = this.connectedUsers.length;
        this.connectedUsers = this.connectedUsers.filter(u => u.id?.toString() !== userId.toString());
        const afterLength = this.connectedUsers.length;

        if (beforeLength !== afterLength) {
          console.log(`[GameWaiting] Utilisateur retiré via topic direct (${beforeLength} -> ${afterLength})`);
          this.toastr.info(`${data.user?.username || 'Un utilisateur'} a quitté la partie`);
        }
      } catch (error) {
        console.error(`[GameWaiting] Erreur lors du traitement du message de départ:`, error);
      }
    });

    if (specificUserLeftSub) {
      this.stompSubscriptions.push(specificUserLeftSub);
    }

    // Démarrage du jeu
    const gameStartSub = this.socketService.listen('gameStarted').subscribe((data: any) => {
      console.log(`[GameWaiting] Événement 'gameStarted' reçu:`, data);
      if (data.gameId && data.gameId.toString() === this.gameId.toString()) {
        this.gameStarted = true;
        console.log(`[GameWaiting] Redirection vers la page de jeu (play) pour la partie ${this.gameId}`);
        /**
         * \brief Redirection to the game play page when the game starts.
         * This ensures all players are redirected to the play page (GamePlayComponent) when the creator starts the game.
         * Communication between players is maintained for future real-time chat implementation.
         */
        this.router.navigate([`/play/${this.gameId}`]);
      }
    });

    // Écouter les erreurs
    const errorsSub = this.socketService.listen('gameErrors').subscribe((data: any) => {
      console.log(`[GameWaiting] Événement 'gameErrors' reçu:`, data);
      if (data.gameId && data.gameId.toString() === this.gameId.toString()) {
        this.error = data.message || 'Une erreur est survenue';

        // Afficher l'erreur pendant 5 secondes, puis la masquer
        setTimeout(() => {
          this.error = '';
        }, 5000);
      }
    });

    if (topicSub) {
      this.stompSubscriptions.push(topicSub);
    }

    this.subscriptions.push(usersSub, userJoinSub, userLeaveSub, gameStartSub, errorsSub);
  }

  /**
   * Déclenche un rafraîchissement manuel des utilisateurs
   */
  updateUsers(): void {
    console.log(`[GameWaiting] Mise à jour manuelle des utilisateurs`);
    // Demander la liste des utilisateurs au serveur
    this.requestUsersList();

    // Après un court délai, vérifier que l'utilisateur courant est bien présent
    setTimeout(() => {
      const currentUserObj = this.authService.currentUserValue;
      if (currentUserObj && !this.connectedUsers.some(u => u.id === currentUserObj.id)) {
        this.addCurrentUserToList();
      }
    }, 500);

    this.toastr.info('Actualisation de la liste des joueurs...');
  }

  /**
   * Vérifier si l'utilisateur est le créateur du jeu
   */
  isGameCreator(): boolean {
    return this.game?.creatorUsername === this.currentUser;
  }

  /**
   * Quitter la salle d'attente et revenir à la liste des parties
   */
  leaveLobby(): void {
    this.isInWaitingRoom = false;
    console.log('[GameWaiting] Quitter la salle d\'attente');

    const currentUserObj = this.authService.currentUserValue;
    if (currentUserObj) {
      // 1. Envoyer d'abord la notification de départ
      const leaveRequest = {
        action: 'leave',
        gameId: this.gameId,
        userId: currentUserObj.id,
        username: currentUserObj.username,
        timestamp: Date.now()
      };

      this.webSocketService.publish('/app/games.waiting.action', leaveRequest);

      // 2. Marquer l'utilisateur comme n'étant plus en jeu
      this.userService.markUserNotInGame(currentUserObj.username);

      // 3. Nettoyer les abonnements
      this.cleanupSubscriptions();

      // 4. Rediriger uniquement si la partie n'a pas démarré
      if (!this.gameStarted) {
        console.warn(`[GameWaiting][leaveLobby] Redirection vers /dashboard car gameStarted = ${this.gameStarted}`);
        this.router.navigate(['/dashboard']);
      } else {
        console.log(`[GameWaiting][leaveLobby] PAS de redirection car gameStarted = ${this.gameStarted}`);
      }
    }

    this.showLeaveNotificationOnce();
  }

  /**
   * Démarrer le jeu (uniquement pour le créateur)
   */
  startGame(): void {
    if (this.isGameCreator()) {
      console.log(`[GameWaiting] Tentative de démarrage de la partie ${this.gameId} par le créateur`);

      // Vérifier qu'il y a au moins 2 joueurs dans la salle d'attente
      if (this.connectedUsers.length < 2) {
        console.error(`[GameWaiting] Impossible de démarrer la partie : minimum 2 joueurs requis (actuellement ${this.connectedUsers.length})`);
        this.error = "Au moins 2 joueurs sont nécessaires pour démarrer la partie.";

        // Masquer le message d'erreur après 5 secondes
        setTimeout(() => {
          this.error = '';
        }, 5000);

        return;
      }

      // Envoyer l'action pour démarrer la partie
      console.log(`[GameWaiting] Envoi de la demande de démarrage avec ${this.connectedUsers.length} joueurs`);
      this.socketService.emit('startGame', {
        gameId: this.gameId.toString()
      });

      // Attendre une redirection automatique via l'événement gameStarted
      console.log(`[GameWaiting] En attente de la confirmation de démarrage du serveur...`);
    } else {
      console.warn(`[GameWaiting] Tentative de démarrage par un utilisateur non créateur`);
    }
  }

  /**
   * Force une reconnexion WebSocket
   */
  reconnectWebSocket(): void {
    console.log(`[GameWaiting] Demande de reconnexion manuelle du WebSocket`);
    this.toastr.info('Tentative de reconnexion en cours...', 'WebSocket');

    // Forcer la reconnexion du service WebSocket
    this.webSocketService.forceReconnect();

    // Réessayer de rejoindre la salle après un court délai
    setTimeout(() => {
      if (this.webSocketService.isConnected()) {
        console.log(`[GameWaiting] Reconnexion réussie, tentative de rejoindre à nouveau la salle`);
        this.joinRoomWithRetry();
      } else {
        console.error(`[GameWaiting] Échec de la reconnexion WebSocket`);
        this.toastr.error('La reconnexion a échoué. Veuillez actualiser la page.', 'Erreur');
      }
    }, 2000);
  }

  /**
   * Nettoie les abonnements WebSocket
   */
  private cleanupSubscriptions(): void {
    console.log('[GameWaiting] Nettoyage des abonnements WebSocket');

    // Désabonner de tous les topics spécifiques à cette partie
    const topicsToCleanup = [
      `/topic/gameSpecificUsers/${this.gameId}`,
      `/topic/games/waiting/${this.gameId}`,
      `/topic/users/game/${this.gameId}`
    ];

    this.stompSubscriptions = this.stompSubscriptions.filter(sub => {
      if (sub) {
        try {
          // Vérifier si cette souscription concerne l'un des topics à nettoyer
          const shouldCleanup = topicsToCleanup.some(topic =>
            sub.destination && sub.destination.includes(topic)
          );

          if (shouldCleanup) {
            console.log(`[GameWaiting] Désabonnement du topic: ${sub.destination}`);
            sub.unsubscribe();
            return false; // Retirer de la liste
          }
        } catch (error) {
          console.warn(`[GameWaiting] Erreur lors du nettoyage d'un abonnement:`, error);
        }
      }
      return true; // Garder dans la liste
    });
  }

  private showLeaveNotificationOnce(): void {
    if (!this.hasShownLeaveInfo) {
      this.toastr.info('Vous avez quitté la salle d\'attente', 'Déconnexion');
      this.hasShownLeaveInfo = true;
    }
  }

  /**
   * Vérifie le mot de passe de la partie
   * @param password Le mot de passe saisi par l'utilisateur
   */
  verifyGamePassword(password: string): void {
    this.loading = true;
    console.log(`[GameWaiting] Vérification du mot de passe pour la partie ${this.gameId}`);

    // Convertir l'ID de string à number
    const gameIdNumber = parseInt(this.gameId, 10);

    this.publicApiService.verifyGamePassword(gameIdNumber, password)
      .subscribe({
        next: (response) => {
          this.loading = false;
          console.log(`[GameWaiting] Réponse de vérification:`, response);

          if (response.valid) {
            // Mot de passe valide, fermer le dialogue et configurer la connexion
            this.showPasswordDialog = false;
            this.gamePasswordVerified = true;
            this.canAccessRoom = true; // Autoriser l'accès à la salle
            this.continueInitialization();
            this.toastr.success("Accès autorisé", "Vérification réussie");
          } else {
            // Mot de passe invalide, afficher un message d'erreur
            this.error = response.message || 'Mot de passe incorrect';
            this.toastr.error(this.error, "Accès refusé");

            // Masquer le message d'erreur après 3 secondes
            setTimeout(() => {
              this.error = '';
            }, 3000);
          }
        },
        error: (error) => {
          this.loading = false;
          console.error('[GameWaiting] Erreur lors de la vérification du mot de passe:', error);
          this.error = 'Erreur lors de la vérification du mot de passe, veuillez réessayer.';
          this.toastr.error(this.error, "Erreur de connexion");
        }
      });
  }

  /**
   * Annule la vérification du mot de passe et redirige vers le tableau de bord
   */
  cancelPasswordVerification(): void {
    this.showPasswordDialog = false;
    this.router.navigate(['/dashboard']);
  }

  /**
   * Fonction utilitaire pour permettre d'utiliser parseInt dans le template
   * Angular n'accepte pas la fonction parseInt globale avec le second paramètre
   */
  parseInt(value: string): number {
    return parseInt(value);
  }

  connectToWaitingRoom() {
    this.loading = true;
    const gameId = this.gameId;
    const currentUser = this.authService.currentUserValue;
    const userId = currentUser?.id;
    const username = currentUser?.username;

    if (!gameId || !userId || !username) {
      this.error = 'Informations utilisateur manquantes';
      this.loading = false;
      return;
    }

    // Vérifier si déjà connecté ou forcer la connexion
    if (!this.webSocketService.isConnected()) {
      this.webSocketService.forceReconnect();
    }

    // Attendre un court instant pour s'assurer que la connexion est établie
    setTimeout(() => {
      if (this.webSocketService.isConnected()) {
        // Souscription au topic principal de la salle d'attente
        this.webSocketService.subscribe(`/topic/games/waiting/${gameId}/users`, (response) => {
          this.handleWaitingRoomResponse(response);
        });

        // Souscription aux messages d'erreur privés (plusieurs canaux)
        // 1. Canal standard des erreurs utilisateur
        this.webSocketService.subscribe(`/user/queue/errors`, (errorResponse) => {
          console.log('[GameWaiting] Erreur reçue sur /user/queue/errors:', errorResponse);
          this.handleErrorResponse(errorResponse);
        });

        // 2. Canal d'erreur spécifique à la partie
        this.webSocketService.subscribe(`/topic/games/waiting/${gameId}/errors`, (errorResponse) => {
          console.log(`[GameWaiting] Erreur reçue sur /topic/games/waiting/${gameId}/errors:`, errorResponse);
          this.handleErrorResponse(errorResponse);
        });

        // 3. Canal d'erreur global des jeux
        this.webSocketService.subscribe(`/topic/games/errors`, (errorResponse) => {
          console.log('[GameWaiting] Erreur reçue sur /topic/games/errors:', errorResponse);
          this.handleErrorResponse(errorResponse);
        });

        // 4. Canal d'erreur direct de l'utilisateur (spécifique Angular)
        const userDirectChannel = `/user/${username}/queue/errors`;
        this.webSocketService.subscribe(userDirectChannel, (errorResponse) => {
          console.log(`[GameWaiting] Erreur reçue sur ${userDirectChannel}:`, errorResponse);
          this.handleErrorResponse(errorResponse);
        });

        // Souscription aux mises à jour du jeu
        this.webSocketService.subscribe(`/topic/games/waiting/${gameId}/status`, (gameInfo) => {
          this.handleGameStatusUpdate(gameInfo);
        });

        // Souscription aux messages de chat
        this.webSocketService.subscribe(`/topic/games/waiting/${gameId}/chat`, (message) => {
          this.handleChatMessage(message);
        });

        // Envoyer une demande pour rejoindre la salle d'attente
        this.webSocketService.publish(`/app/games/waiting/${gameId}/join`, {
          userId: userId.toString(),
          username: username
        });

        this.loading = false;
      } else {
        this.error = 'Erreur de connexion à la salle d\'attente';
        this.loading = false;
      }
    }, 1000);
  }

  /**
   * Gère les réponses d'erreur de manière centralisée
   */
  handleErrorResponse(errorResponse: any) {
    console.log('[GameWaiting] Erreur reçue:', errorResponse);

    // Vérifier si l'erreur concerne une salle pleine - élargir les conditions pour capturer tous les cas
    if (errorResponse.message &&
      (errorResponse.message.includes('salle d\'attente est pleine') ||
        errorResponse.message.includes('maximum 2 joueurs') ||
        errorResponse.success === false)) {

      this.toastr.error('Cette partie est déjà complète (maximum 2 joueurs)', 'Salle pleine');

      // Forcer l'état isInWaitingRoom à false pour éviter les tentatives de rejoindre à nouveau
      this.isInWaitingRoom = false;

      // Redirection immédiate
      console.log('[GameWaiting] Redirection vers le dashboard car la salle est pleine');
      this.router.navigate(['/dashboard'], {
        queryParams: {
          error: 'room_full',
          message: 'La partie est complète (maximum 2 joueurs)'
        }
      });
    } else {
      // Gestion des autres types d'erreur
      this.toastr.error(errorResponse.message || 'Une erreur est survenue', 'Erreur');
    }
  }

  /**
   * Gère la réponse de la salle d'attente
   */
  handleWaitingRoomResponse(response: any) {
    if (response.success === false) {
      this.handleErrorResponse(response);
      return;
    }

    // Traitement normal de la réponse...
    if (response.users) {
      // RENFORCEMENT: Limiter l'affichage à 2 joueurs maximum
      if (response.users.length > 2) {
        console.warn(`[GameWaiting] La salle d'attente contient ${response.users.length} joueurs, limitation à 2 joueurs maximum.`);

        // Identifier le créateur (supposé être le premier utilisateur)
        const creator = response.users.find((user: any) => {
          // Trouver l'utilisateur qui a le même nom d'utilisateur que le créateur du jeu
          return this.game && this.game.creatorUsername && user.username === this.game.creatorUsername;
        }) || response.users[0]; // Fallback au premier utilisateur si le créateur n'est pas trouvé

        // Filtrer la liste pour garder uniquement le créateur et le joueur actuel si présent
        const currentUserId = this.authService.currentUserValue?.id;
        const filteredUsers = response.users.filter((user: any) => {
          // Garder le créateur
          if (user.id === creator.id) return true;

          // Garder l'utilisateur actuel s'il n'est pas le créateur
          if (user.id === currentUserId && user.id !== creator.id) return true;

          // Pour compléter jusqu'à 2 joueurs si l'utilisateur actuel n'est pas dans la liste
          if (currentUserId && currentUserId !== creator.id && response.users.findIndex((u: any) => u.id === currentUserId) === -1) {
            // Si l'utilisateur actuel n'est pas dans la liste, prendre le premier joueur qui n'est pas le créateur
            return user.id !== creator.id;
          }

          return false;
        });

        // S'assurer qu'on a au maximum 2 joueurs
        const limitedUsers = filteredUsers.slice(0, 2);

        // Mettre à jour la liste des utilisateurs
        this.connectedUsers = limitedUsers;

        // Si l'utilisateur actuel n'est pas dans la liste limitée, le rediriger vers le dashboard
        if (currentUserId && !limitedUsers.some((user: any) => user.id === currentUserId)) {
          console.warn('[GameWaiting] L\'utilisateur actuel a été exclu de la salle d\'attente limitée.');
          setTimeout(() => {
            this.router.navigate(['/dashboard'], {
              queryParams: {
                error: 'room_full',
                message: 'La partie est complète (maximum 2 joueurs)'
              }
            });
          }, 1000);
        }
      } else {
        // Si le nombre d'utilisateurs est déjà <= 2, pas besoin de filtrer
        this.connectedUsers = response.users;
      }
    }
  }

  /**
   * Gère les mises à jour de statut du jeu
   */
  handleGameStatusUpdate(gameInfo: any) {
    // Mettre à jour les informations du jeu
    if (gameInfo.status === 'STARTED') {
      this.gameStarted = true;
      this.router.navigate([`/play/${this.gameId}`]);
    }
  }

  /**
   * Gère les messages de chat
   */
  handleChatMessage(message: any) {
    // Traitement des messages de chat (à implémenter si nécessaire)
    console.log(`[GameWaiting] Message de chat reçu:`, message);
  }

  /**
   * Formate la date de manière sécurisée pour l'affichage
   * @param date La date à formater
   * @returns La date formatée sous forme de chaîne de caractères
   */
  formatDate(date: Date | undefined | any): string {
    if (!date) {
      return 'Date non disponible';
    }

    try {
      let dateObj: Date;

      // Si c'est un tableau (format Java LocalDateTime serialisé)
      if (Array.isArray(date)) {
        console.log('[GameWaiting] Conversion d\'un tableau de date en objet Date:', date);
        // Format typique [année, mois-1, jour, heure, minute, seconde, nanoseconde]
        if (date.length >= 3) {
          // Attention: dans les tableaux de date Java, le mois est indexé à 1, mais en JS il est indexé à 0
          const year = date[0];
          const month = date[1] - 1; // Soustraire 1 car les mois JS commencent à 0
          const day = date[2];
          const hour = date.length > 3 ? date[3] : 0;
          const minute = date.length > 4 ? date[4] : 0;
          const second = date.length > 5 ? date[5] : 0;

          dateObj = new Date(year, month, day, hour, minute, second);
          console.log('[GameWaiting] Date convertie depuis tableau:', dateObj);
        } else {
          console.error('[GameWaiting] Format de tableau de date invalide:', date);
          return 'Format de date invalide';
        }
      }
      // Si c'est déjà un objet Date
      else if (date instanceof Date) {
        dateObj = date;
      }
      // Si c'est une chaîne de caractères
      else if (typeof date === 'string') {
        dateObj = new Date(date);
      }
      // Si c'est un timestamp (nombre)
      else if (typeof date === 'number') {
        dateObj = new Date(date);
      }
      // Autre format inconnu
      else {
        console.error('[GameWaiting] Format de date non pris en charge:', date);
        return 'Format de date non supporté';
      }

      // Vérifier que la date est valide
      if (isNaN(dateObj.getTime())) {
        console.error('[GameWaiting] Date invalide après conversion:', dateObj);
        return 'Date invalide';
      }

      // Formater la date manuellement pour éviter les problèmes de pipe
      const day = dateObj.getDate().toString().padStart(2, '0');
      const month = (dateObj.getMonth() + 1).toString().padStart(2, '0'); // +1 car les mois commencent à 0
      const year = dateObj.getFullYear();
      const hours = dateObj.getHours().toString().padStart(2, '0');
      const minutes = dateObj.getMinutes().toString().padStart(2, '0');

      return `${day}/${month}/${year} ${hours}:${minutes}`;
    } catch (error) {
      console.error('[GameWaiting] Erreur lors du formatage de la date:', error);
      return 'Erreur de date';
    }
  }
} 