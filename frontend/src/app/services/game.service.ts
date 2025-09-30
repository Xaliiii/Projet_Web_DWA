import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError, of } from 'rxjs';
import { catchError, tap, map } from 'rxjs/operators';
import { GameCreation, Game, GameGrid, GameResponse, GamesListResponse, GamePasswordVerification, GamePasswordVerificationResponse } from '../models/game.model';
import { environment } from '../../environments/environment';
import { NotificationService } from './notification.service';
import { GridService } from './grid.service';
import { WebSocketGameService } from './websocket/websocket-game.service';
import { MapperUtils } from '../utils/mapper.utils';
import { ImagePathService } from './image-path.service';

/**
 * Options HTTP pour les requêtes
 */
const httpOptions = {
  headers: new HttpHeaders({ 'Content-Type': 'application/json' }),
  withCredentials: true
};

@Injectable({
  providedIn: 'root'
})
export class GameService {
  private apiUrl = `${environment.apiUrl}/games`;

  constructor(
    private http: HttpClient,
    private notificationService: NotificationService,
    private gridService: GridService,
    private webSocketGameService: WebSocketGameService,
    private imagePathService: ImagePathService
  ) { }

  /**
   * Crée une nouvelle partie
   * @param gameData Les données de la partie à créer
   * @returns L'objet de la partie créée
   */
  createGame(gameData: GameCreation): Observable<Game> {
    // Création d'une copie pour éviter de modifier l'objet original
    const gameDataCopy = { ...gameData };

    // S'assurer que gridId est bien un nombre (parfois c'est une chaîne à cause des form values)
    if (typeof gameDataCopy.gridId === 'string') {
      gameDataCopy.gridId = parseInt(gameDataCopy.gridId, 10);
    }

    // Conversion explicite en nombre pour le backend qui attend un Long
    gameDataCopy.gridId = Number(gameDataCopy.gridId);
    // Appel au backend
    return this.http.post<GameResponse>(`${this.apiUrl}/create`, gameDataCopy, httpOptions)
      .pipe(
        tap(response => {
          this.notificationService.showSuccess('Partie créée avec succès', 'Succès');
          // Demander une mise à jour de la liste des parties via WebSocket
          this.webSocketGameService.requestGamesList();
        }),
        map(response => MapperUtils.mapResponseToGame(response)),
        catchError(this.handleCreateGameError.bind(this))
      );
  }

  /**
   * Récupère les parties publiques disponibles
   * @returns Liste des parties publiques
   */
  getPublicGames(): Observable<Game[]> {
    return this.http.get<GamesListResponse>(`${this.apiUrl}/public`, httpOptions)
      .pipe(
        map(response => {
          if (response && response.games) {
            return response.games.map(game => MapperUtils.mapResponseToGame(game));
          }
          return [];
        }),
        catchError(this.handleError.bind(this))
      );
  }

  /**
   * Récupère toutes les parties en attente (publiques et privées)
   * @returns Liste de toutes les parties en attente
   */
  getAllWaitingGames(): Observable<Game[]> {
    return this.http.get<GamesListResponse>(`${this.apiUrl}/waiting`, httpOptions)
      .pipe(
        map(response => {
          if (response && response.games) {
            return response.games.map(game => MapperUtils.mapResponseToGame(game));
          }
          return [];
        }),
        catchError(this.handleError.bind(this))
      );
  }

  /**
   * Récupère les parties publiques en temps réel via WebSocket
   * @returns Observable des parties publiques
   */
  getPublicGamesRealtime(): Observable<Game[]> {
    // Utiliser uniquement la méthode HTTP classique qui fonctionne mieux
    return this.getAllWaitingGames().pipe(
      tap(games => {
        console.log(`[GameService] ${games.length} parties récupérées via HTTP`);
      })
    );
    
    /* La méthode WebSocket est désactivée à cause de l'erreur LazyInitializationException
    return this.webSocketGameService.gamesList$().pipe(
      map(response => {
        if (response && response.games && response.games.length > 0) {
          console.log(`[GameService] ${response.games.length} parties reçues via WebSocket`);
          return response.games.map(game => MapperUtils.mapResponseToGame(game));
        }
        
        // Si aucune donnée n'est reçue via WebSocket, retourner un tableau vide
        // Le composant parent fera un appel HTTP séparé
        console.log(`[GameService] Aucune partie reçue via WebSocket`);
        return [];
      }),
      catchError(error => {
        console.error('[GameService] Erreur dans getPublicGamesRealtime:', error);
        // En cas d'erreur, on retourne un tableau vide et on laisse le composant
        // parent faire un appel HTTP classique
        return of([]);
      })
    );
    */
  }

  /**
   * S'abonne aux mises à jour d'une partie spécifique en temps réel
   * @param gameId ID de la partie
   * @returns Observable de la partie
   */
  getGameUpdatesRealtime(gameId: number): Observable<Game | null> {
    return this.webSocketGameService.subscribeToGameDetail(gameId).pipe(
      map(game => game ? MapperUtils.mapResponseToGame(game) : null)
    );
  }

  /**
   * Se désabonne des mises à jour d'une partie
   * @param gameId ID de la partie
   */
  unsubscribeFromGameUpdates(gameId: number): void {
    this.webSocketGameService.unsubscribeFromGameDetail(gameId);
  }

  /**
   * Récupère les parties de l'utilisateur connecté
   * @returns Liste des parties de l'utilisateur
   */
  getUserGames(): Observable<Game[]> {
    return this.http.get<GamesListResponse>(`${this.apiUrl}/user`, httpOptions)
      .pipe(
        map(response => {
          if (response && response.games) {
            return response.games.map(game => MapperUtils.mapResponseToGame(game));
          }
          return [];
        }),
        catchError(this.handleError.bind(this))
      );
  }

  /**
   * Rejoint une partie existante
   * @param gameId L'ID de la partie à rejoindre
   * @returns Un observable avec la réponse du serveur
   */
  joinGame(gameId: number): Observable<Game> {

    return this.http.post<GameResponse>(
      `${this.apiUrl}/${gameId}/join`,
      {},
      httpOptions
    ).pipe(
      tap(response => {
        this.notificationService.showSuccess('Vous avez rejoint la partie', 'Succès');

        // Demander une mise à jour des listes de parties via WebSocket
        this.webSocketGameService.requestGamesList();

        // Notifier via WebSocket que l'utilisateur a rejoint la partie
        if (response && response.id) {
          this.webSocketGameService.joinGame(response.id, response.id);
        }
      }),
      map(response => MapperUtils.mapResponseToGame(response)),
      catchError(this.handleJoinGameError.bind(this))
    );
  }

  /**
   * Gère les erreurs spécifiques à la création de partie
   */
  private handleCreateGameError(error: HttpErrorResponse) {
    let errorMessage = 'Impossible de créer la partie';

    if (error.error && error.error.message) {
      errorMessage = `Erreur: ${error.error.message}`;
    } else if (error.status === 401) {
      errorMessage = 'Vous devez être connecté pour créer une partie';
    }

    this.notificationService.showError(errorMessage, 'Erreur');
    return throwError(() => new Error(errorMessage));
  }

  /**
   * Gère les erreurs spécifiques à l'action de rejoindre une partie
   */
  private handleJoinGameError(error: HttpErrorResponse) {
    let errorMessage = 'Impossible de rejoindre la partie';
    if (error.error && error.error.message) {
      errorMessage = error.error.message;
    }

    this.notificationService.showError(errorMessage, 'Erreur');
    return throwError(() => new Error(errorMessage));
  }

  /**
   * Gère les erreurs HTTP génériques
   */
  private handleError(error: HttpErrorResponse) {
    let errorMessage = 'Une erreur est survenue';
    if (error.error && error.error.message) {
      errorMessage = error.error.message;
    } else if (error.status === 0) {
      errorMessage = 'Impossible de se connecter au serveur';
    } else if (error.status === 401) {
      errorMessage = 'Vous devez être connecté pour accéder à cette ressource';
    } else if (error.status === 403) {
      errorMessage = 'Vous n\'avez pas les permissions nécessaires';
    } else if (error.status === 404) {
      errorMessage = 'Ressource non trouvée';
    }

    this.notificationService.showError(errorMessage, 'Erreur');
    return throwError(() => new Error(errorMessage));
  }

  /**
   * Récupère une partie spécifique par son ID
   * @param gameId L'ID de la partie à récupérer
   * @returns La partie avec l'ID spécifié
   */
  getGameById(gameId: string): Observable<GameResponse> {
    console.log(`Récupération des détails de la partie avec ID: ${gameId}`);

    return this.http.get<GameResponse>(
      `${this.apiUrl}/${gameId}`,
      httpOptions
    ).pipe(
      tap(response => {
        console.log('Détails de la partie récupérés:', response);
      }),
      catchError(this.handleError.bind(this))
    );
  }

  /**
   * Démarre une partie en attente
   * @param gameId L'ID de la partie à démarrer
   * @returns Un observable avec la réponse du serveur
   */
  startGame(gameId: string): Observable<GameResponse> {
    console.log(`Démarrage de la partie avec ID: ${gameId}`);

    return this.http.post<GameResponse>(
      `${this.apiUrl}/${gameId}/start`,
      {},
      httpOptions
    ).pipe(
      tap(response => {
        console.log('Réponse après avoir démarré la partie:', response);
        this.notificationService.showSuccess('La partie a démarré', 'Succès');

        // Notifier via WebSocket que la partie a démarré
        if (response && response.id) {
          this.webSocketGameService.startGame(response.id);
        }
      }),
      catchError(this.handleGameActionError.bind(this, 'Impossible de démarrer la partie'))
    );
  }

  /**
   * Gère les erreurs spécifiques aux actions sur une partie
   */
  private handleGameActionError(defaultMessage: string, error: HttpErrorResponse) {
    console.error(`Erreur: ${defaultMessage}`, error);

    let errorMessage = defaultMessage;
    if (error.error && error.error.message) {
      errorMessage = error.error.message;
    }

    this.notificationService.showError(errorMessage, 'Erreur');
    return throwError(() => new Error(errorMessage));
  }

  /**
   * Vérifie si le mot de passe fourni pour une partie est correct
   * @param gameId ID de la partie
   * @param password Mot de passe fourni
   * @returns Observable avec le résultat de la vérification
   */
  verifyGamePassword(gameId: number, password: string): Observable<{valid: boolean, message?: string}> {
    console.log(`[GameService] Vérification du mot de passe pour la partie ${gameId}`);
    
    // Utiliser l'URL de l'API depuis l'environnement
    const verifyUrl = `${environment.apiUrl}/games/${gameId}/verify-password`;
    
    console.log(`[GameService] URL utilisée: ${verifyUrl}`);
    
    // Définir des en-têtes explicites
    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    });
    
    // La requête avec withCredentials: false pour éviter l'envoi des cookies d'authentification
    return this.http.post<{valid: boolean, message?: string}>(
      verifyUrl,
      { password },
      { 
        headers: headers,
        withCredentials: false 
      }
    ).pipe(
      catchError(error => {
        console.error(`[GameService] Erreur lors de la vérification du mot de passe pour la partie ${gameId}:`, error);
        
        if (error.status === 404) {
          return of({ valid: false, message: 'Partie introuvable' });
        } else if (error.status === 401) {
          console.error('[GameService] Erreur d\'authentification 401. Détails:', error);
          return of({ valid: false, message: 'Erreur d\'authentification. Veuillez vous reconnecter.' });
        }
        
        // Pour toute autre erreur
        return of({ 
          valid: false, 
          message: error.error?.message || `Erreur ${error.status || 'de connexion'}: ${error.statusText || 'Impossible de contacter le serveur'}` 
        });
      }),
      tap(response => {
        console.log(`[GameService] Réponse de vérification du mot de passe pour la partie ${gameId}:`, response);
      })
    );
  }

  /**
   * Récupère les informations publiques d'une partie sans authentification
   * @param gameId ID de la partie
   * @returns Observable avec les informations publiques de la partie
   */
  getGamePublicInfo(gameId: string | number): Observable<any> {
    console.log(`[GameService] Récupération des informations publiques pour la partie ${gameId}`);
    
    // Utiliser l'URL de l'API depuis l'environnement
    const publicInfoUrl = `${environment.apiUrl}/games/${gameId}/public-info`;
    
    console.log(`[GameService] URL utilisée: ${publicInfoUrl}`);
    
    // Définir des en-têtes explicites
    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    });
    
    // La requête avec withCredentials: false pour éviter l'envoi des cookies d'authentification
    return this.http.get<any>(
      publicInfoUrl,
      { 
        headers: headers,
        withCredentials: false 
      }
    ).pipe(
      catchError(error => {
        console.error(`[GameService] Erreur lors de la récupération des informations publiques pour la partie ${gameId}:`, error);
        return throwError(() => new Error(`Impossible de récupérer les informations de la partie: ${error.message || error.statusText}`));
      }),
      tap(response => {
        console.log(`[GameService] Informations publiques reçues pour la partie ${gameId}:`, response);
      }),
      map(response => {
        // Créer un objet GameResponse complet avec des valeurs par défaut
        const gameResponse: GameResponse = {
          id: response.id,
          name: response.name,
          numRounds: response.numRounds || 3,
          numTurns: response.numTurns || 10,
          gridId: response.gridId || 0,
          gridName: response.gridName || 'Grille par défaut',
          isPrivate: response.isPrivate || false,
          allowSpectators: response.allowSpectators || true,
          creatorUsername: response.creatorUsername || 'Inconnu',
          creationDate: this.parseDate(response.creationDate),
          players: response.players || [],
          status: response.status || 'WAITING'
        };
        return gameResponse;
      })
    );
  }
  
  /**
   * Parse et convertit une date dans différents formats en objet Date
   * @param date La date à analyser (peut être un tableau, une chaîne, un nombre, etc.)
   * @returns Une Date valide ou la date actuelle si la conversion échoue
   */
  private parseDate(date: any): Date {
    if (!date) {
      return new Date(); // Date par défaut
    }
    
    try {
      // Si c'est un tableau (format Java LocalDateTime)
      if (Array.isArray(date)) {
        if (date.length >= 3) {
          const year = date[0];
          const month = date[1] - 1; // Soustraire 1 car les mois JS commencent à 0
          const day = date[2];
          const hour = date.length > 3 ? date[3] : 0;
          const minute = date.length > 4 ? date[4] : 0;
          const second = date.length > 5 ? date[5] : 0;
          
          return new Date(year, month, day, hour, minute, second);
        }
      } 
      // Si c'est déjà un objet Date
      else if (date instanceof Date) {
        return date;
      }
      // Si c'est une chaîne de caractères
      else if (typeof date === 'string') {
        return new Date(date);
      }
      // Si c'est un timestamp (nombre)
      else if (typeof date === 'number') {
        return new Date(date);
      }
    } catch (error) {
      console.error('[GameService] Erreur lors de la conversion de la date:', error);
    }
    
    // En cas d'erreur, retourner la date actuelle
    return new Date();
  }
} 