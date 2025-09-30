import { Component, OnInit, OnDestroy, ChangeDetectorRef, NgZone, ViewChild, ElementRef } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { WebSocketService } from '../../../../services/websocket/websocket.service';
import { WebSocketGameService } from '../../../../services/websocket/websocket-game.service';
import { AuthService } from '../../../../services/auth.service';
import { GameService } from '../../../../services/game.service';
import { Game, Image } from '../../../../models/game.model';
import { GameGridComponent } from './components/game-grid.component';
import { NotificationService } from '../../../../services/notification.service';
import { GridService } from '../../../../services/grid.service';
import { ImagePathService } from '../../../../services/image-path.service';
import { UserService } from '../../../../services/user.service';

interface ChatMessage {
  user: string;
  text: string;
  type?: 'question' | 'answer' | 'normal' | 'system' | 'guess' | 'guess_response';
  answer?: 'yes' | 'no';
  gameId?: string;
  timestamp?: number;
  guessedCharacterId?: number;
  guessedCharacterName?: string;
  isCorrectGuess?: boolean;
  turnAction?: 'pass' | 'guess';
}

interface GameReadyStatus {
  gameId: string;
  playerId: number;
  isReady: boolean;
  characterId?: number;
  username?: string;
}

@Component({
  selector: 'app-game-play',
  standalone: true,
  imports: [CommonModule, FormsModule, GameGridComponent],
  templateUrl: './game-play.component.html',
  styleUrls: ['./game-play.component.css']
})
export class GamePlayComponent implements OnInit, OnDestroy {
  @ViewChild('chatMessages') chatMessagesRef!: ElementRef;

  gameId: string = '';
  messages: ChatMessage[] = [];
  newMessage: string = '';
  currentUser: string = '';
  private chatSubscription: any = null;
  private statusSubscription: any = null;
  private isSubscribed: boolean = false;
  showAnswerButtons: boolean = false;
  activeQuestion: ChatMessage | null = null;

  // Nouveaux champs pour la grille et l'état du jeu
  gameDetails: Game | null = null;
  isGameReady: boolean = false;
  isPlayerReady: boolean = false;
  isOpponentReady: boolean = false;
  playerCharacter: Image | undefined = undefined;
  currentRound: number = 1;
  opponentUsername: string = '';
  isCurrentPlayerTurn: boolean = false;
  isGameStarted: boolean = false;

  isQuitting: boolean = false;
  showQuitModal: boolean = false;
  quitCountdown: number = 5;
  private quitTimer: any;
  private countdownInterval: any;

  // Nouvelles propriétés pour gérer le tour de jeu
  showGuessButtons: boolean = false;  // Affiche les boutons "Passer" ou "Deviner"
  isGuessingMode: boolean = false;    // Mode pour sélectionner un personnage à deviner
  lastAnswerByOpponent: 'yes' | 'no' | null = null; // Dernière réponse de l'adversaire
  isWaitingForOpponent: boolean = false; // Indique si on est en attente d'une action de l'adversaire

  // Propriétés pour les animations de victoire/défaite
  showVictoryAnimation: boolean = false;
  showDefeatAnimation: boolean = false;

  // Nouvelle propriété pour savoir si l'adversaire est en train de répondre à une question
  isOpponentAnswering: boolean = false;

  // Handler pour la fermeture de la fenêtre
  private beforeUnloadHandler: any;

  constructor(
    private route: ActivatedRoute,
    private webSocketService: WebSocketService,
    private webSocketGameService: WebSocketGameService,
    private authService: AuthService,
    private gameService: GameService,
    private notificationService: NotificationService,
    private cdr: ChangeDetectorRef,
    private ngZone: NgZone,
    private gridService: GridService,
    private imagePathService: ImagePathService,
    private router: Router,
    private userService: UserService
  ) {
    console.log('[GamePlayComponent] Constructeur appelé');
  }

  /**
   * \brief Vérifie si la connexion WebSocket est active.
   * \return boolean - true si la connexion est active, false sinon
   */
  isConnected(): boolean {
    return this.webSocketService.isConnected();
  }

  /**
   * \brief Initialisation du composant et abonnement au chat temps réel.
   * \details S'abonne au topic de chat de la partie et initialise l'utilisateur courant.
   */
  ngOnInit(): void {
    console.log('[GamePlayComponent] Initialisation du composant');
    this.route.paramMap.subscribe(params => {
      this.gameId = params.get('id') || '';
      console.log('[GamePlayComponent] GameId reçu:', this.gameId);
      if (!this.gameId) {
        console.error('[GamePlayComponent] GameId manquant');
      } else {
        // Charger les détails de la partie
        this.loadGameDetails();

        // Charger les messages du localStorage si présents
        const saved = localStorage.getItem(this.getStorageKey());
        if (saved) {
          try {
            this.messages = JSON.parse(saved);
          } catch (e) {
            this.messages = [];
          }
        } else {
          // Ajouter un message d'accueil si pas de messages existants
          this.addSystemMessage("Bienvenue dans la partie ! Sélectionnez un personnage que votre adversaire devra deviner. Une fois que les deux joueurs seront prêts, la partie commencera.");
        }
      }
    });

    // Utiliser le vrai nom d'utilisateur courant
    const user = this.authService.currentUserValue;
    this.currentUser = user ? user.username : 'Inconnu';
    console.log('[GamePlayComponent] Utilisateur courant:', this.currentUser);

    // S'abonner aux changements de statut de connexion WebSocket
    this.webSocketService.connectionStatus$().subscribe(isConnected => {
      console.log('[GamePlayComponent] Statut de connexion WebSocket:', isConnected);
      if (!isConnected) {
        // Réinitialiser l'état d'abonnement si la connexion est perdue
        this.isSubscribed = false;
      }
      if (isConnected && this.gameId && !this.isSubscribed) {
        this.subscribeToChat();
        this.subscribeToGameStatus();
      }
    });

    // S'abonner aux événements de déconnexion
    this.webSocketService.subscribe(`/topic/games/${this.gameId}/quit`, (data: any) => {
      this.ngZone.run(() => {
        this.handlePlayerQuit(data);
      });
    });

    // Ajouter un gestionnaire d'événement pour la fermeture de l'onglet/fenêtre
    this.beforeUnloadHandler = this.handleBeforeUnload.bind(this);
    window.addEventListener('beforeunload', this.beforeUnloadHandler);
  }

  /**
   * \brief Charge les détails de la partie
   */
  loadGameDetails(): void {
    if (!this.gameId) {
      console.error('[GamePlayComponent] ID de partie manquant');
      return;
    }

    this.gameService.getGameById(this.gameId).subscribe({
      next: (gameResponse) => {
        this.gameDetails = gameResponse;
        console.log('[GamePlayComponent] Détails de la partie chargés:', this.gameDetails);

        // Si la partie a une grille, charger ses détails
        if (this.gameDetails && this.gameDetails.gridId) {
          this.gridService.getGridById(this.gameDetails.gridId).subscribe({
            next: (grid) => {
              if (this.gameDetails) {
                this.gameDetails.grid = grid;
                // Normaliser les chemins des images
                if (grid.images) {
                  this.gameDetails.grid.images = this.imagePathService.normalizeImagePaths(grid.images);
                }
                console.log('[GamePlayComponent] Grille et images chargées:', grid);
                this.cdr.detectChanges();
              }
            },
            error: (error) => {
              console.error('[GamePlayComponent] Erreur lors du chargement de la grille:', error);
              this.notificationService.showError('Impossible de charger la grille de jeu', 'Erreur');
            }
          });
        }
      },
      error: (error) => {
        console.error('[GamePlayComponent] Erreur lors du chargement des détails de la partie:', error);
        this.notificationService.showError('Impossible de charger les détails de la partie', 'Erreur');
      }
    });
  }

  /**
   * \brief S'abonne au topic de chat de la partie.
   */
  private subscribeToChat(): void {
    if (!this.gameId) {
      console.warn('[GamePlayComponent] Impossible de s\'abonner: gameId manquant');
      return;
    }

    const topic = `/topic/games/play/${this.gameId}/chat`;
    console.log('[GamePlayComponent] Tentative d\'abonnement au topic:', topic);

    this.chatSubscription = this.webSocketService.subscribe(topic, (message: any) => {
      this.ngZone.run(() => {
        console.log('[Chat] Message brut reçu du serveur :', message);
        try {
          let data: any = message;
          if (typeof message === 'string') {
            data = JSON.parse(message);
          }
          this.processMessage(data);
        } catch (e) {
          console.error('[GamePlay][Chat] Erreur lors de la réception du message de chat:', e);
        }
      });
    });

    if (this.chatSubscription) {
      this.isSubscribed = true;
      console.log('[GamePlayComponent] Abonnement au chat réussi');
    } else {
      console.error('[GamePlayComponent] Échec de l\'abonnement au chat');
    }
  }

  /**
   * \brief S'abonne au status de la partie (joueurs prêts)
   */
  private subscribeToGameStatus(): void {
    if (!this.gameId) {
      console.warn('[GamePlayComponent] Impossible de s\'abonner au status: gameId manquant');
      return;
    }

    const topic = `/topic/games/play/${this.gameId}/status`;
    console.log('[GamePlayComponent] Tentative d\'abonnement au topic status:', topic);

    this.statusSubscription = this.webSocketService.subscribe(topic, (message: any) => {
      this.ngZone.run(() => {
        console.log('[Status] Message de status reçu :', message);
        try {
          let data: GameReadyStatus = message;
          if (typeof message === 'string') {
            data = JSON.parse(message);
          }

          // Traiter le statut
          this.processGameStatus(data);
        } catch (e) {
          console.error('[GamePlay][Status] Erreur lors de la réception du statut:', e);
        }
      });
    });
  }

  /**
   * \brief Traite un statut de jeu reçu
   */
  private processGameStatus(status: GameReadyStatus): void {
    const currentUserId = this.authService.currentUserValue?.id;

    if (status.playerId === currentUserId) {
      // C'est notre statut
      this.isPlayerReady = status.isReady;
    } else {
      // C'est le statut de l'adversaire
      this.isOpponentReady = status.isReady;
      // Mettre à jour le nom de l'adversaire si disponible
      if (status.username) {
        this.opponentUsername = status.username;
      }
    }

    // Si les deux joueurs sont prêts, on commence la partie
    if (this.isPlayerReady && this.isOpponentReady && !this.isGameReady) {
      this.startGame();
    }

    this.cdr.detectChanges();
  }

  /**
   * Démarre la partie quand les deux joueurs sont prêts
   */
  private startGame(): void {
    this.isGameReady = true;
    this.isGameStarted = true;
    this.ngZone.run(() => {
      // Déterminer qui commence (le créateur de la partie commence)
      const isCreator = this.gameDetails?.creatorUsername === this.currentUser;
      this.isCurrentPlayerTurn = isCreator;

      // Si c'est au tour de l'adversaire, on est en attente
      this.isWaitingForOpponent = !isCreator;

      // Ajouter le message système approprié
      if (isCreator) {
        this.addSystemMessage("Les deux joueurs sont prêts ! La partie commence. C'est à vous de commencer.");
      } else {
        this.addSystemMessage(`Les deux joueurs sont prêts ! La partie commence. C'est à ${this.opponentUsername} de commencer.`);
      }

      // Forcer la mise à jour de la vue
      this.cdr.detectChanges();
    });
  }

  /**
   * \brief Gère la sélection d'un personnage
   */
  onCharacterSelected(character: Image | undefined): void {
    this.playerCharacter = character;
    console.log('[GamePlayComponent] Personnage sélectionné:', character);
  }

  /**
   * \brief Indique que le joueur est prêt à commencer
   */
  setReady(): void {
    if (!this.playerCharacter) {
      this.notificationService.showError('Veuillez sélectionner un personnage avant de vous déclarer prêt', 'Erreur');
      return;
    }

    // Récupérer les informations nécessaires
    const playerId = this.authService.currentUserValue?.id || 0;
    const characterId = this.playerCharacter.id;

    // Envoyer un message de type "system" via le chat qui contient aussi les informations de statut prêt
    // Cette approche évite les problèmes de désérialisation en réutilisant un canal qui fonctionne déjà
    const readyMessage = {
      user: this.currentUser,
      text: `${this.currentUser} est prêt à jouer avec son personnage!`,
      type: 'system',
      gameId: this.gameId,
      timestamp: Date.now(),
      // Ajouter des propriétés spécifiques pour le statut prêt
      isPlayerReady: true,
      playerId: playerId,
      characterId: characterId
    };

    console.log('[GamePlayComponent] Envoi du statut prêt via le canal de chat:', readyMessage);
    this.webSocketService.publish('/app/games.play.chat', readyMessage);

    this.isPlayerReady = true;
    this.addSystemMessage(`Vous avez choisi votre personnage et êtes prêt à commencer !`);
  }

  /**
   * \brief Ajoute un message système dans le chat
   */
  private addSystemMessage(text: string): void {
    const systemMessage: ChatMessage = {
      user: 'Système',
      text: text,
      type: 'system',
      timestamp: Date.now()
    };

    this.messages.push(systemMessage);
    localStorage.setItem(this.getStorageKey(), JSON.stringify(this.messages));
    this.cdr.detectChanges();
    this.scrollChatToBottom();
  }

  /**
   * \brief Envoie un message de chat en temps réel à tous les joueurs de la partie.
   */
  sendMessage(): void {
    if (!this.newMessage.trim()) {
      console.log('[Chat] Message vide, ignoré');
      return;
    }

    if (!this.isConnected()) {
      console.error('[Chat] Impossible d\'envoyer le message: WebSocket non connecté');
      return;
    }

    let messageType: 'question' | 'normal' = 'normal';
    let messageText = this.newMessage;

    // Vérifier si c'est une commande de question
    if (this.newMessage.toLowerCase().startsWith('/question')) {
      // Vérifier si l'utilisateur est en train de répondre à une question (boutons Oui/Non affichés)
      if (this.showAnswerButtons) {
        this.notificationService.showWarning('Vous devez d\'abord répondre à la question en cours', 'Action non autorisée');
        return;
      }

      // Vérifier si c'est le tour du joueur
      if (!this.isCurrentPlayerTurn) {
        this.notificationService.showWarning('Ce n\'est pas votre tour de poser une question', 'Action non autorisée');
        return;
      }

      // Vérifier si on attend une réponse de l'adversaire
      if (this.isOpponentAnswering) {
        this.notificationService.showWarning('Veuillez attendre que votre adversaire réponde à votre question', 'Action non autorisée');
        return;
      }

      // Vérifier si le joueur est en attente de l'adversaire
      if (this.isWaitingForOpponent) {
        this.notificationService.showWarning('C\'est au tour de votre adversaire de jouer', 'Action non autorisée');
        return;
      }

      messageType = 'question';
      messageText = this.newMessage.substring('/question'.length).trim();
      if (!messageText) {
        this.notificationService.showWarning('Votre question est vide', 'Action non autorisée');
        return;
      }

      // Marquer que l'adversaire est en train de répondre à notre question
      this.isOpponentAnswering = true;
    }

    const chatMessage = {
      user: this.currentUser,
      text: messageText,
      type: messageType,
      gameId: this.gameId,
      timestamp: Date.now()
    };

    console.log('[Chat] Envoi du message:', chatMessage);
    this.webSocketService.publish('/app/games.play.chat', chatMessage);
    this.newMessage = '';
  }

  /**
   * \brief Envoie une réponse à une question (Oui/Non).
   * @param answer La réponse ('yes' ou 'no')
   */
  sendAnswer(answer: 'yes' | 'no'): void {
    if (!this.activeQuestion) {
      console.error('[Chat] Pas de question active à laquelle répondre');
      return;
    }

    const answerMessage: ChatMessage = {
      user: this.currentUser,
      text: `Réponse à la question de ${this.activeQuestion.user} : \"${this.activeQuestion.text}\" → ${answer === 'yes' ? 'Oui' : 'Non'}`,
      type: 'answer',
      answer: answer,
      gameId: this.gameId,
      timestamp: Date.now()
    };

    console.log('[Chat] Envoi de la réponse:', answerMessage);
    this.webSocketService.publish('/app/games.play.chat', answerMessage);

    // Réinitialiser l'état des boutons et de la question active
    this.showAnswerButtons = false;
    this.activeQuestion = null;

    // Indiquer que c'est maintenant au tour de l'adversaire
    this.isCurrentPlayerTurn = false;

    // L'adversaire est maintenant en attente de décision (Passer/Deviner)
    this.cdr.detectChanges();
  }

  /**
   * \brief Traite un message reçu du chat.
   * @param data Les données du message
   */
  private processMessage(data: any): void {
    // Créer un message de base avec les propriétés communes
    const message: ChatMessage = {
      user: String(data.user),
      text: String(data.text),
      type: data.type || 'normal',
      answer: data.answer,
      guessedCharacterId: data.guessedCharacterId,
      guessedCharacterName: data.guessedCharacterName,
      isCorrectGuess: data.isCorrectGuess,
      turnAction: data.turnAction
    };

    // Vérifier si c'est un message de forfait
    if (message.type === 'system' && data.forfeit && data.winnerByForfeit) {
      console.log('[GamePlayComponent] Message de forfait détecté:', data);

      // Vérifier si je suis le vainqueur par forfait
      if (data.winnerByForfeit === this.currentUser) {
        console.log('[GamePlayComponent] Vous êtes déclaré vainqueur par forfait');

        // Afficher l'animation de victoire
        this.showVictoryAnimation = true;

        // Afficher une notification
        this.notificationService.showSuccess('Votre adversaire a abandonné. Vous êtes déclaré vainqueur par forfait!', 'Victoire');

        // Mettre à jour les statistiques
        this.updatePlayersStats(this.currentUser);

        // Rediriger vers le dashboard après un délai
        setTimeout(() => {
          console.log('[GamePlayComponent] Préparation à la redirection après forfait (vainqueur)...');
          this.ngZone.run(() => {
            this.cleanupLocalStorage();
            this.unsubscribeFromAll();
            this.router.navigate(['/dashboard'])
              .then(() => console.log('[GamePlayComponent] Redirection réussie vers le dashboard (après forfait)'))
              .catch(err => console.error('[GamePlayComponent] Erreur de redirection après forfait:', err));
          });
        }, 5000);
      }
    }

    // Vérifier si c'est un message de statut "prêt"
    if (data.type === 'system' && data.isPlayerReady === true) {
      console.log('[GamePlayComponent] Message de statut "prêt" reçu:', data);

      // Traiter le statut prêt via la méthode existante
      this.processGameStatus({
        gameId: data.gameId,
        playerId: data.playerId,
        isReady: true,
        characterId: data.characterId,
        username: data.user
      });
    }

    // Si c'est une question et que ce n'est pas de l'utilisateur courant
    if (message.type === 'question' && message.user !== this.currentUser) {
      this.activeQuestion = message;
      this.showAnswerButtons = true;
      this.showGuessButtons = false;
      this.isGuessingMode = false;

      // C'est notre tour de répondre
      this.isCurrentPlayerTurn = true;
      this.isWaitingForOpponent = false;
    }

    // Si c'est une réponse, afficher les boutons Passer/Deviner pour l'utilisateur qui a posé la question
    if (message.type === 'answer') {
      this.showAnswerButtons = false;
      this.activeQuestion = null;

      // Si la réponse vient de l'adversaire (à une question posée par le joueur actuel)
      if (message.user !== this.currentUser) {
        this.lastAnswerByOpponent = message.answer as 'yes' | 'no';
        // Montrer les boutons Passer/Deviner au joueur actuel
        this.showGuessButtons = true;
        this.isGuessingMode = false;
        this.isCurrentPlayerTurn = true;
        this.isWaitingForOpponent = false;
        // L'adversaire a répondu, il n'est plus en train de répondre
        this.isOpponentAnswering = false;
      } else {
        // C'est nous qui avons répondu, l'adversaire doit maintenant décider
        this.isCurrentPlayerTurn = false;
        this.isWaitingForOpponent = true;
      }
    }

    // Si c'est un message de passage de tour
    if (message.type === 'system' && message.turnAction === 'pass') {
      // Réinitialiser les états
      this.showAnswerButtons = false;
      this.showGuessButtons = false;
      this.isGuessingMode = false;

      // Si c'est l'adversaire qui passe son tour, c'est maintenant au tour du joueur actuel
      if (message.user === 'Système' && message.text.includes(this.opponentUsername)) {
        this.isCurrentPlayerTurn = true;
        this.isWaitingForOpponent = false;
        // Ne pas ajouter de message supplémentaire car le message système contient déjà cette information
      } else if (message.user === 'Système' && message.text.includes(this.currentUser)) {
        // C'est nous qui avons passé notre tour
        this.isCurrentPlayerTurn = false;
        this.isWaitingForOpponent = true;
      }
    }

    // Si c'est une devinette de l'adversaire
    if (message.type === 'guess' && message.user !== this.currentUser) {
      // Traiter la devinette
      this.processGuess(message);
    }

    // Si c'est une réponse à une devinette
    if (message.type === 'guess_response') {
      if (message.user !== this.currentUser) {
        // C'est une réponse de l'adversaire à notre devinette
        if (message.isCorrectGuess) {
          // Notre devinette était correcte, nous avons gagné
          this.endGame(this.currentUser);
        } else {
          // Notre devinette était incorrecte, l'adversaire a gagné
          this.endGame(message.user);
        }
      }
      // Si c'est notre propre réponse à une devinette, la logique de fin de partie est déjà gérée dans processGuess
    }

    this.messages = [...this.messages, message];
    // Sauvegarder les messages dans le localStorage
    localStorage.setItem(this.getStorageKey(), JSON.stringify(this.messages));
    this.cdr.detectChanges();
    this.scrollChatToBottom();
  }

  /**
   * \brief Fait défiler le chat jusqu'en bas
   */
  private scrollChatToBottom(): void {
    setTimeout(() => {
      if (this.chatMessagesRef) {
        const element = this.chatMessagesRef.nativeElement;
        element.scrollTop = element.scrollHeight;
      }
    }, 50);
  }

  // Génère la clé de stockage pour le localStorage selon la partie
  private getStorageKey(): string {
    return `chat_messages_game_${this.gameId}`;
  }

  /**
   * \brief Nettoyage de l'abonnement au chat lors de la destruction du composant.
   */
  ngOnDestroy(): void {
    console.log('[GamePlayComponent] Destruction du composant');
    if (this.beforeUnloadHandler) {
      window.removeEventListener('beforeunload', this.beforeUnloadHandler);
    }
    if (this.chatSubscription && this.chatSubscription.unsubscribe) {
      console.log('[GamePlayComponent] Désabonnement du chat');
      this.chatSubscription.unsubscribe();
    }

    if (this.statusSubscription && this.statusSubscription.unsubscribe) {
      console.log('[GamePlayComponent] Désabonnement du statut');
      this.statusSubscription.unsubscribe();
    }

    this.isSubscribed = false;
    this.cleanupLocalStorage();
    clearInterval(this.countdownInterval);
  }

  /**
   * Initialise le processus de déconnexion
   */
  initiateQuit(): void {
    this.showQuitModal = true;
    this.isQuitting = true;
    this.quitCountdown = 5;

    // Démarrer le compte à rebours
    this.countdownInterval = setInterval(() => {
      this.quitCountdown--;
      if (this.quitCountdown <= 0) {
        clearInterval(this.countdownInterval);
      }
      this.cdr.detectChanges();
    }, 1000);
  }

  /**
   * Annule le processus de déconnexion
   */
  cancelQuit(event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.showQuitModal = false;
    this.isQuitting = false;
    this.quitCountdown = 5;
    clearInterval(this.countdownInterval);
    this.cdr.detectChanges();
  }

  /**
   * Confirme la déconnexion et nettoie les ressources
   */
  confirmQuit(): void {
    if (this.quitCountdown > 0) return;

    // Envoyer un message pour déclarer l'adversaire vainqueur
    const quitMessage = {
      user: 'Système',
      text: `${this.currentUser} a quitté la partie. ${this.opponentUsername} est déclaré vainqueur par forfait.`,
      type: 'system',
      gameId: this.gameId,
      timestamp: Date.now(),
      forfeit: true,
      winnerByForfeit: this.opponentUsername
    };

    this.webSocketService.publish('/app/games.play.chat', quitMessage);

    // Si la partie a commencé, mettre à jour les statistiques
    if (this.isGameStarted) {
      // Créer un objet pour mettre à jour les stats avec le résultat par forfait
      const gameResult = {
        gameId: this.gameId,
        winner: this.opponentUsername,
        loser: this.currentUser,
        forfeit: true,
        reason: 'forfeit'
      };

      // Publier le résultat de la partie
      this.webSocketService.publish('/app/games.result', gameResult);

      // Mettre à jour les statistiques des joueurs
      this.updatePlayersStats(this.opponentUsername);
    }

    // Envoyer un message spécifique pour le forfait
    const forfeitNotification = {
      gameId: this.gameId,
      username: this.currentUser,
      opponentUsername: this.opponentUsername,
      type: 'forfeit',
      timestamp: Date.now()
    };
    this.webSocketService.publish('/app/games.quit', forfeitNotification);

    // Nettoyer le localStorage
    this.cleanupLocalStorage();

    // Se désabonner des WebSockets
    this.unsubscribeFromAll();

    // Rediriger vers la liste des parties
    this.router.navigate(['/dashboard']);
  }

  /**
   * Nettoie les données du localStorage liées à cette partie
   */
  private cleanupLocalStorage(): void {
    localStorage.removeItem(this.getStorageKey());
  }

  /**
   * Gère la déconnexion d'un joueur
   */
  private handlePlayerQuit(data: any): void {
    const quitUsername = data.username;

    console.log('[GamePlayComponent] Réception d\'un événement de départ:', data);

    if (quitUsername === this.opponentUsername) {
      // Vérifier s'il s'agit d'un forfait (adversaire a quitté intentionnellement en cours de partie)
      if (data.type === 'forfeit' && this.isGameStarted) {
        // Afficher un message de victoire par forfait
        this.addSystemMessage(`${quitUsername} a quitté la partie. Vous êtes déclaré vainqueur par forfait!`);

        // Déclencher l'animation de victoire
        this.showVictoryAnimation = true;

        // Mettre à jour les statistiques si ce n'est pas déjà fait
        this.updatePlayersStats(this.currentUser);

        // Afficher une notification 
        this.notificationService.showSuccess('Vous avez gagné par forfait!', 'Victoire');

        // Arrêter le jeu
        this.isGameStarted = false;
        this.isGameReady = false;
        this.isOpponentReady = false;

        // Rediriger vers le dashboard après un délai pour voir l'animation
        setTimeout(() => {
          this.ngZone.run(() => {
            // Nettoyer le localStorage avant de quitter
            this.cleanupLocalStorage();
            // Se désabonner des WebSockets
            this.unsubscribeFromAll();
            // Naviguer vers le dashboard
            this.router.navigate(['/dashboard']);
          });
        }, 5000); // Délai de 5 secondes pour voir l'animation
      } else {
        // Cas d'un départ normal (avant le début de la partie)
        this.addSystemMessage(`${quitUsername} a quitté la partie.`);
        this.opponentUsername = '';
        this.isOpponentReady = false;
        this.isGameReady = false;

        // Se désabonner de tous les WebSockets
        this.unsubscribeFromAll();

        // Nettoyer le localStorage
        this.cleanupLocalStorage();

        // Afficher une notification
        this.notificationService.showWarning('Votre adversaire a quitté la partie. Vous allez être redirigé.', 'Déconnexion');

        // Rediriger vers le dashboard après un court délai
        setTimeout(() => {
          this.ngZone.run(() => {
            this.router.navigate(['/dashboard']);
          });
        }, 2000);
      }
    }
  }

  /**
   * Se désabonne de tous les WebSockets et nettoie les ressources
   */
  private unsubscribeFromAll(): void {
    if (this.chatSubscription) {
      this.chatSubscription.unsubscribe();
    }
    if (this.statusSubscription) {
      this.statusSubscription.unsubscribe();
    }

    // Informer le serveur que le joueur quitte la partie
    if (this.webSocketService.isConnected()) {
      this.webSocketService.publish('/app/games.quit', {
        gameId: this.gameId,
        playerId: this.authService.currentUserValue?.id,
        username: this.currentUser
      });
    }

    // Stocker les topics auxquels on était abonné
    const topics = [
      `/topic/games/${this.gameId}/quit`,
      `/topic/games/play/${this.gameId}/chat`,
      `/topic/games/play/${this.gameId}/status`
    ];

    // Nettoyer les souscriptions en réinitialisant les subscriptions
    this.chatSubscription = null;
    this.statusSubscription = null;
    this.isSubscribed = false;
  }

  /**
   * \brief Passe le tour après avoir reçu une réponse
   */
  passTurn(): void {
    // Envoyer un message système pour notifier le changement de tour
    const systemMessage = {
      user: 'Système',
      text: `${this.currentUser} passe son tour.`,
      type: 'system',
      gameId: this.gameId,
      timestamp: Date.now(),
      turnAction: 'pass'
    };

    console.log('[GamePlayComponent] Passage de tour:', systemMessage);
    this.webSocketService.publish('/app/games.play.chat', systemMessage);

    // Réinitialiser l'état
    this.showGuessButtons = false;
    this.isGuessingMode = false;
    this.isCurrentPlayerTurn = false;
    this.isWaitingForOpponent = false;
    this.isOpponentAnswering = false;

    // Ajouter un message local indiquant que c'est maintenant le tour de l'adversaire
    this.addSystemMessage(`Vous avez passé votre tour. C'est maintenant au tour de ${this.opponentUsername} de poser une question.`);
  }

  /**
   * \brief Initie la phase de devinette après avoir reçu une réponse
   */
  startGuessing(): void {
    // Activer le mode devinette pour que la grille permette la sélection d'un personnage à deviner
    this.isGuessingMode = true;
    this.showGuessButtons = false;
    this.isOpponentAnswering = false; // Réinitialiser l'état de réponse

    // Ajouter un message pour guider l'utilisateur
    this.addSystemMessage("Sélectionnez un personnage sur la grille que vous pensez être celui de votre adversaire.");
  }

  /**
   * \brief Soumet une devinette sur le personnage de l'adversaire
   * @param character Le personnage deviné
   */
  submitGuess(character: Image): void {
    if (!this.isGuessingMode) return;

    // Envoyer un message avec la devinette
    const guessMessage = {
      user: this.currentUser,
      text: `Je devine que ton personnage est ${character.name} !`,
      type: 'guess',
      gameId: this.gameId,
      timestamp: Date.now(),
      guessedCharacterId: character.id,
      guessedCharacterName: character.name
    };

    console.log('[GamePlayComponent] Soumission d\'une devinette:', guessMessage);
    this.webSocketService.publish('/app/games.play.chat', guessMessage);

    // Réinitialiser l'état
    this.isGuessingMode = false;
    this.isCurrentPlayerTurn = false;
    this.isWaitingForOpponent = true;

    // Ajouter un message local
    this.addSystemMessage(`Vous avez deviné que le personnage de ${this.opponentUsername} est ${character.name}. En attente de confirmation...`);
  }

  /**
   * \brief Traite la réception d'une devinette de la part de l'adversaire
   * @param data Les données de la devinette
   */
  processGuess(data: any): void {
    const isCorrectGuess = data.guessedCharacterId === this.playerCharacter?.id;
    console.log('[GamePlayComponent] Devinette reçue:', data, 'Correcte:', isCorrectGuess);

    // Envoyer une réponse indiquant si la devinette est correcte
    const guessResponseMessage = {
      user: this.currentUser,
      text: isCorrectGuess ?
        `Bravo ! ${data.user} a correctement deviné mon personnage (${this.playerCharacter?.name}) !` :
        `Dommage, ce n'est pas ${data.guessedCharacterName}. Mon personnage était ${this.playerCharacter?.name}.`,
      type: 'guess_response',
      gameId: this.gameId,
      timestamp: Date.now(),
      isCorrectGuess: isCorrectGuess,
      originalGuessId: data.guessedCharacterId
    };

    console.log('[GamePlayComponent] Réponse à une devinette:', guessResponseMessage);
    this.webSocketService.publish('/app/games.play.chat', guessResponseMessage);

    // Ajouter une notification explicite
    if (isCorrectGuess) {
      this.notificationService.showSuccess(`${data.user} a correctement deviné votre personnage !`, 'Partie terminée');
    } else {
      this.notificationService.showWarning(`${data.user} n'a pas deviné correctement.`, 'Vous avez gagné !');
    }

    // Terminer la manche et déterminer le gagnant
    if (isCorrectGuess) {
      // Si la devinette est correcte, le joueur qui a deviné gagne
      console.log('[GamePlayComponent] Terminaison de la partie, gagnant:', data.user);
      this.endGame(data.user);
    } else {
      // Si la devinette est incorrecte, le joueur qui a répondu gagne
      console.log('[GamePlayComponent] Terminaison de la partie, gagnant:', this.currentUser);
      this.endGame(this.currentUser);
    }
  }

  /**
   * Termine la partie et affiche l'écran de victoire ou de défaite
   * @param winner Nom d'utilisateur du gagnant
   */
  private endGame(winner: string): void {
    console.log('[GamePlayComponent] Fin du jeu, gagnant:', winner);

    // Réinitialiser les états de jeu
    this.showAnswerButtons = false;
    this.showGuessButtons = false;
    this.isGuessingMode = false;
    this.isCurrentPlayerTurn = false;
    this.isWaitingForOpponent = false;
    this.isOpponentAnswering = false;

    // Déterminer si le joueur actuel est le gagnant
    const isCurrentUserWinner = this.currentUser === winner;

    // Afficher l'animation de victoire ou de défaite
    if (isCurrentUserWinner) {
      console.log('[GamePlayComponent] Affichage de l\'animation de victoire');
      this.showVictoryAnimation = true;
    } else {
      console.log('[GamePlayComponent] Affichage de l\'animation de défaite');
      this.showDefeatAnimation = true;
    }

    // Ajouter un message de fin de jeu
    this.addSystemMessage(`Le jeu est terminé ! ${winner} a gagné la partie !`);

    // Mettre à jour les statistiques des joueurs
    this.updatePlayersStats(winner);

    // Désactiver les interactions de jeu
    this.isGameReady = false;
  }

  /**
   * Mettre à jour les statistiques des joueurs
   * @param winner Nom d'utilisateur du gagnant
   */
  private updatePlayersStats(winner: string): void {
    // Mettre à jour les statistiques du joueur actuel
    const isCurrentUserWinner = this.currentUser === winner;
    this.userService.updateUserStats(this.currentUser, isCurrentUserWinner).subscribe({
      next: (response) => {
        console.log('[GamePlayComponent] Statistiques mises à jour pour le joueur actuel:', response);
      },
      error: (error) => {
        console.error('[GamePlayComponent] Erreur lors de la mise à jour des statistiques du joueur actuel:', error);
      }
    });

    // Mettre à jour les statistiques de l'adversaire
    const isOpponentWinner = this.opponentUsername === winner;
    if (this.opponentUsername) {
      this.userService.updateUserStats(this.opponentUsername, isOpponentWinner).subscribe({
        next: (response) => {
          console.log('[GamePlayComponent] Statistiques mises à jour pour l\'adversaire:', response);
        },
        error: (error) => {
          console.error('[GamePlayComponent] Erreur lors de la mise à jour des statistiques de l\'adversaire:', error);
        }
      });
    }
  }

  /**
   * Retourne au lobby après une victoire ou une défaite
   */
  returnToLobby(): void {
    this.cleanupLocalStorage();
    this.unsubscribeFromAll();
    this.router.navigate(['/lobby']);
  }

  /**
   * Gérer l'événement de fermeture de l'onglet ou de la fenêtre
   * @param event L'événement beforeunload
   */
  handleBeforeUnload(event: BeforeUnloadEvent): void {
    // Seulement traiter si le jeu est en cours
    if (this.isGameStarted && this.opponentUsername) {
      console.log('[GamePlayComponent] Fermeture de la fenêtre détectée, déclaration de forfait');

      // Envoyer un message pour déclarer l'adversaire vainqueur
      const quitMessage = {
        user: 'Système',
        text: `${this.currentUser} a quitté la partie. ${this.opponentUsername} est déclaré vainqueur par forfait.`,
        type: 'system',
        gameId: this.gameId,
        timestamp: Date.now(),
        forfeit: true,
        winnerByForfeit: this.opponentUsername
      };

      this.webSocketService.publish('/app/games.play.chat', quitMessage);

      // Créer un objet pour mettre à jour les stats avec le résultat par forfait
      const gameResult = {
        gameId: this.gameId,
        winner: this.opponentUsername,
        loser: this.currentUser,
        forfeit: true,
        reason: 'forfeit'
      };

      // Publier le résultat de la partie
      this.webSocketService.publish('/app/games.result', gameResult);

      // Envoyer un message spécifique pour le forfait
      const forfeitNotification = {
        gameId: this.gameId,
        username: this.currentUser,
        opponentUsername: this.opponentUsername,
        type: 'forfeit',
        timestamp: Date.now()
      };
      this.webSocketService.publish('/app/games.quit', forfeitNotification);

    }
  }
} 