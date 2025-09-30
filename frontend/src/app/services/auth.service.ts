import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpErrorResponse } from '@angular/common/http';
import { Observable, BehaviorSubject, throwError, of, map } from 'rxjs';
import { tap, catchError, switchMap, finalize } from 'rxjs/operators';
import { JwtResponse, LoginRequest, SignupRequest, MessageResponse, UserStatsResponse, UpdateProfileRequest, ChangePasswordRequest } from '../models/auth.model';
import { User, UserStats } from '../models/user.model';
import { environment } from '../../environments/environment';
import { NotificationService } from './notification.service';

const AUTH_API = `${environment.apiUrl}/auth/`;
const PROFILE_API = `${environment.apiUrl}/profile/`;
const httpOptions = {
  headers: new HttpHeaders({ 'Content-Type': 'application/json' }),
  withCredentials: true
};

/**
 * Service pour gérer l'authentification des utilisateurs
 */
@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private currentUserSubject: BehaviorSubject<User | null>;
  public currentUser: Observable<User | null>;

  // Propriété pour suivre l'état de chargement de l'authentification initiale
  public authStateLoaded = false;

  constructor(
    private http: HttpClient,
    private notificationService: NotificationService
  ) {
    this.currentUserSubject = new BehaviorSubject<User | null>(null);
    this.currentUser = this.currentUserSubject.asObservable();

    // Tenter de récupérer le profil utilisateur au démarrage
    this.refreshUserState();
  }

  /**
   * Récupère l'utilisateur actuellement connecté
   */
  public get currentUserValue(): User | null {
    return this.currentUserSubject.value;
  }

  /**
   * Enregistre un nouvel utilisateur
   * @param request les informations d'inscription
   */
  register(request: SignupRequest): Observable<any> {
    return this.http.post(
      AUTH_API + 'register',
      request,
      httpOptions
    ).pipe(
      tap(response => {
        this.notificationService.showSuccess('Votre compte a été créé avec succès ! Vous pouvez maintenant vous connecter.', 'Bienvenue !');
      }),
      catchError(error => {
        console.error('Échec d\'inscription:', error);
        let errorMessage = 'Une erreur est survenue lors de l\'inscription';

        if (error.error && error.error.message) {
          if (error.error.message.includes('Ce nom d\'utilisateur est déjà pris') || 
              error.error.message.includes('This username is already taken')) {
            errorMessage = 'Ce nom d\'utilisateur est déjà pris. Veuillez en choisir un autre.';
          } else {
            errorMessage = error.error.message;
          }
        }

        this.notificationService.showError(errorMessage, 'Inscription impossible');
        return this.handleError(error);
      })
    );
  }

  /**
   * Connecte un utilisateur
   * @param request les identifiants de connexion
   */
  login(request: LoginRequest): Observable<any> {
    return this.http.post<MessageResponse>(
      AUTH_API + 'login',
      request,
      httpOptions
    ).pipe(
      switchMap(response => {
        // Après une connexion réussie, récupérer le profil utilisateur
        return this.getUserProfile().pipe(
          tap(userProfile => {
            // La notification de bienvenue est gérée dans getUserProfile
          }),
          catchError(error => {
            return of(response);
          })
        );
      }),
      catchError(error => {
        console.error('Échec de connexion:', error);
        let errorMessage = 'Identifiants incorrects';

        if (error.error && error.error.message) {
          if (error.error.message.includes('Identifiants incorrects') || 
              error.error.message.includes('Bad credentials')) {
            errorMessage = 'Nom d\'utilisateur ou mot de passe incorrect';
          } else if (error.error.message.includes('Utilisateur non trouvé') || 
                    error.error.message.includes('User not found')) {
            errorMessage = 'Cet utilisateur n\'existe pas';
          } else {
            errorMessage = error.error.message;
          }
        }

        this.notificationService.showError(errorMessage, 'Connexion impossible');
        return this.handleError(error);
      })
    );
  }

  /**
   * Vérifie si un cookie JWT existe
   * @returns boolean indiquant si le cookie existe
   */
  private hasJwtCookie(): boolean {
    // Rechercher le cookie JWT (quiestce-authentication-token)
    const cookies = document.cookie.split(';');

    for (let i = 0; i < cookies.length; i++) {
      const cookie = cookies[i].trim();
      // Le nom du cookie est défini dans le backend comme "quiestce-authentication-token"
      if (cookie.startsWith('quiestce-authentication-token=')) {
        const cookieExists = cookie.length > 'quiestce-authentication-token='.length;
        return cookieExists;
      }
    }
    return false;
  }

  /**
   * Récupère le profil de l'utilisateur authentifié
   * @param showNotification Indique si une notification doit être affichée lors du chargement du profil
   */
  getUserProfile(showNotification: boolean = true): Observable<JwtResponse> {
    // Indicateur pour savoir s'il s'agit d'une authentification initiale ou d'une restauration de session
    const isInitialAuth = !this.currentUserValue;
    // Détection si c'est un rafraîchissement de page
    const isPageRefresh = (window.performance &&
      (window.performance.getEntriesByType('navigation')[0] as any)?.type === 'reload') ||
      (document.referrer && document.referrer.includes(window.location.host));


    return this.http.get<JwtResponse>(PROFILE_API + 'basic', httpOptions).pipe(
      tap(response => {
        // Créer un objet utilisateur avec seulement les informations essentielles
        const user: User = {
          id: response.id,
          username: response.username
        };
        this.currentUserSubject.next(user);

        // Logique de notification modifiée pour éviter les doubles notifications
        // Ne pas afficher de notification lors d'un rafraîchissement de page
        if (isInitialAuth && showNotification && !isPageRefresh) {
          this.notificationService.showSuccess(`Bienvenue ${user.username} !`, 'Connexion réussie');
        } else if (showNotification && !isInitialAuth && !isPageRefresh) {
          // Notification différente pour le rafraîchissement de session
          // MAIS pas lors d'un rafraîchissement de page (géré ailleurs)
          this.notificationService.showInfo(`Page actualisée avec succès`, 'Actualisation');
        }
      }),
      catchError(error => {
        console.error('Erreur lors de la récupération du profil:', error);
        // Ne pas afficher d'erreur à l'utilisateur lors d'une tentative automatique de récupération de profil
        // (ex. pendant le démarrage de l'application)
        return throwError(() => error);
      })
    );
  }

  /**
   * Récupère les statistiques détaillées de l'utilisateur
   */
  getUserStats(): Observable<UserStatsResponse> {
    return this.http.get<UserStatsResponse>(`${PROFILE_API}stats`, httpOptions).pipe(
      tap(response => {
      }),
      catchError(error => {
        console.error('Erreur lors de la récupération des statistiques:', error);
        this.notificationService.showError('Impossible de récupérer vos statistiques', 'Erreur');
        return this.handleError(error);
      })
    );
  }

  /**
   * Met à jour le profil de l'utilisateur
   */
  updateProfile(updateRequest: UpdateProfileRequest): Observable<MessageResponse> {
    return this.http.put<MessageResponse>(`${PROFILE_API}update`, updateRequest, httpOptions).pipe(
      tap(response => {
        this.notificationService.showSuccess('Profil mis à jour avec succès', 'Succès');
        // Si nous avons mis à jour des informations importantes, actualisez l'état de l'utilisateur
        this.getUserProfile().subscribe();
      }),
      catchError(error => {
        console.error('Erreur lors de la mise à jour du profil:', error);
        let errorMessage = 'Erreur lors de la mise à jour du profil';

        if (error.error && error.error.message) {
          errorMessage = error.error.message;
        } else if (error.status === 401) {
          errorMessage = 'Vous devez être connecté pour effectuer cette action';
        } else if (error.status === 400) {
          errorMessage = 'Données de profil invalides';
        }

        this.notificationService.showError(errorMessage, 'Erreur');
        return this.handleError(error);
      })
    );
  }

  /**
   * Récupère les statistiques d'un utilisateur spécifique
   */
  getUserStatsByUsername(username: string): Observable<UserStatsResponse> {
    return this.http.get<UserStatsResponse>(`${PROFILE_API}user/${username}/stats`, httpOptions).pipe(
      tap(response => {
      }),
      catchError(error => {
        console.error('Erreur lors de la récupération des statistiques pour', username, ':', error);
        this.notificationService.showError(`Impossible de récupérer les statistiques de ${username}`, 'Erreur');
        return this.handleError(error);
      })
    );
  }

  /**
   * Déconnecte l'utilisateur actuel
   */
  logout(): Observable<any> {
    const username = this.currentUserValue?.username;
    this.currentUserSubject.next(null);

    return this.http.post(AUTH_API + 'logout', {}, httpOptions).pipe(
      tap(() => {
        if (username) {
          this.notificationService.showInfo(`Au revoir, ${username} !`, 'Déconnexion réussie');
        }
      }),
      catchError(error => {
        console.error('Erreur lors de la déconnexion:', error);
        return this.handleError(error);
      })
    );
  }

  /**
   * Vérifie si l'utilisateur est connecté
   */
  isLoggedIn(): boolean {
    const loggedIn = !!this.currentUserValue;
    return loggedIn;
  }

  /**
   * Extrait le message d'erreur de la réponse d'erreur
   * @param error l'erreur HTTP
   */
  private getErrorMessage(error: HttpErrorResponse): string {
    if (error.error instanceof ErrorEvent) {
      return error.error.message;
    } else {
      return error.error?.message || `Erreur serveur: ${error.status}`;
    }
  }

  /**
   * Gère les erreurs HTTP
   * @param error l'erreur HTTP
   */
  private handleError(error: HttpErrorResponse) {
    let errorMessage = '';
    if (error.error instanceof ErrorEvent) {
      // Erreur côté client
      errorMessage = `Erreur: ${error.error.message}`;
    } else {
      // Erreur côté serveur
      console.error(
        `Code d'erreur ${error.status}, ` +
        `Message: ${error.error?.message || JSON.stringify(error.error)}`
      );
      errorMessage = error.error?.message || `Erreur serveur: ${error.status}`;
    }
    return throwError(() => ({ error: { message: errorMessage } }));
  }

  /**
   * Initialise l'état d'authentification à partir des cookies
   */
  initAuthState(): Observable<boolean> {
    this.authStateLoaded = false;

    // À ce stade, nous savons déjà qu'un cookie JWT existe (vérifié dans refreshUserState)
    // Tenter de récupérer le profil utilisateur
    return this.http.get<JwtResponse>(PROFILE_API + 'basic', httpOptions).pipe(
      tap(response => {
        // Créer un objet utilisateur avec seulement les informations essentielles
        const user: User = {
          id: response.id,
          username: response.username
        };
        this.currentUserSubject.next(user);
      }),
      map(() => {
        this.authStateLoaded = true;
        return true;
      }),
      catchError(error => {
        console.error('Erreur lors de l\'initialisation de l\'état d\'authentification:', error);
        this.currentUserSubject.next(null);
        this.authStateLoaded = true;
        return of(false);
      })
    );
  }

  /**
   * Rafraîchit l'état de l'utilisateur
   */
  refreshUserState(): void {
    // Vérifier d'abord s'il y a un cookie JWT
    if (!this.hasJwtCookie()) {
      // Pas de cookie JWT, marquer l'état comme chargé et non authentifié silencieusement
      this.currentUserSubject.next(null);
      this.authStateLoaded = true;

      return;
    }

    // Si un cookie JWT est présent, initialiser l'état d'authentification
    this.initAuthState().subscribe(isAuthenticated => {
    });
  }

  /**
   * Change le mot de passe de l'utilisateur
   * @param request La requête de changement de mot de passe
   */
  changePassword(request: ChangePasswordRequest): Observable<MessageResponse> {
    return this.http.put<MessageResponse>(`${PROFILE_API}change-password`, request, httpOptions).pipe(
      tap(response => {
        this.notificationService.showSuccess('Mot de passe modifié avec succès', 'Succès');
      }),
      catchError(error => {
        console.error('Erreur lors du changement de mot de passe:', error);
        this.notificationService.showError(this.getErrorMessage(error), 'Erreur');
        return this.handleError(error);
      })
    );
  }
} 