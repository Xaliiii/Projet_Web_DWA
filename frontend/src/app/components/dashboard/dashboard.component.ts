import { Component, OnInit, OnDestroy, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule, NavigationStart, NavigationEnd, Event as RouterEvent, ActivatedRoute } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { User, ActiveUsersResponse, UsersListResponse } from '../../models/user.model';
import { NotificationService } from '../../services/notification.service';
import { Subscription, interval } from 'rxjs';
import { UserService } from '../../services/user.service';
import { GameService } from '../../services/game.service';
import { FormsModule } from '@angular/forms';
import { filter } from 'rxjs/operators';
import { ItemsListComponent } from '../dashboard/components/items-list/items-list.component';
import { Game } from '../../models/game.model';
import { ToastrService } from 'ngx-toastr';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, ItemsListComponent],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent implements OnInit, OnDestroy, AfterViewInit {
  currentUser: User | null = null;
  loading = true;
  error = '';

  // Gestion des utilisateurs connectés
  activeUsers: ActiveUsersResponse = { activeUsers: [], count: 0 };
  loadingActiveUsers = true;
  activeUsersError = '';
  private activeUsersSubscription: Subscription | null = null;
  private activeUsersInterval: Subscription | null = null;

  // Gestion de tous les utilisateurs avec leur statut
  usersWithStatus: UsersListResponse = { users: [], totalCount: 0, onlineCount: 0 };
  loadingUsersWithStatus = true; // Initial loading seulement
  usersWithStatusError = '';
  private usersWithStatusSubscription: Subscription | null = null;

  // Gestion des parties publiques
  publicGames: Game[] = [];
  loadingPublicGames = true;
  publicGamesError = '';
  private publicGamesSubscription: Subscription | null = null;

  // Pour suivre les mises à jour
  private lastUpdateTimestamp: number = 0;

  private authSubscription: Subscription | null = null;
  private checkAuthInterval: any = null;

  refreshIconRotating = false;

  // Nouvelles propriétés pour la recherche et la pagination
  searchTerm = '';
  isUsersListCollapsed = true;
  usersPerPage = 5;
  currentPage = 1;
  maxVisiblePages = 5;

  // Pour suivre si le composant est actif/visible
  private isComponentActive = true;
  private routerSubscription: Subscription | null = null;

  constructor(
    private authService: AuthService,
    private userService: UserService,
    private gameService: GameService,
    private router: Router,
    private notificationService: NotificationService,
    private route: ActivatedRoute,
    private toastr: ToastrService
  ) { }

  ngOnInit(): void {
    // Vérifier s'il y a des paramètres d'erreur dans l'URL
    this.checkUrlParams();

    // Récupérer l'état du collapse toggle depuis localStorage
    const savedState = localStorage.getItem('isUsersListCollapsed');
    if (savedState !== null) {
      this.isUsersListCollapsed = savedState === 'true';
    }

    // S'abonner aux changements de route pour détecter quand l'utilisateur quitte ou revient sur la page
    this.routerSubscription = this.router.events
      .pipe(filter((event): event is RouterEvent => event instanceof NavigationStart || event instanceof NavigationEnd))
      .subscribe(event => {
        if (event instanceof NavigationStart) {
          // Si l'utilisateur quitte le dashboard, on désactive les actualisations
          if (!event.url.includes('/dashboard')) {
            this.isComponentActive = false;
            this.stopPeriodicRefresh();
          }
        } else if (event instanceof NavigationEnd) {
          // Si l'utilisateur revient sur le dashboard, on réactive les actualisations
          if (event.url.includes('/dashboard')) {
            this.isComponentActive = true;
            this.startPeriodicRefresh();
          }
        }
      });

    // S'abonner aux changements d'utilisateur
    this.authSubscription = this.authService.currentUser.subscribe({
      next: (user) => {
        this.currentUser = user;
        this.loading = false;

        // Si l'utilisateur est déconnecté et que l'état d'authentification est chargé,
        // rediriger vers la page de connexion
        if (!user && this.authService.authStateLoaded) {
          this.router.navigate(['/auth']);
        } else if (user) {
          // Si l'utilisateur est connecté, charger les utilisateurs avec leur statut
          this.loadUsersWithStatus();

          // Charger les parties publiques
          this.loadPublicGames();

          // Démarrer l'actualisation périodique uniquement si le composant est actif
          if (this.isComponentActive) {
            this.startPeriodicRefresh();
          }
        }
      },
      error: (err) => {
        this.error = 'Erreur lors du chargement des données utilisateur';
        this.loading = false;
        console.error('Erreur:', err);
      }
    });

    // Configurer une vérification périodique pour s'assurer que l'authentification est initialisée
    this.checkAuthInterval = setInterval(() => {
      if (this.authService.authStateLoaded && !this.authService.isLoggedIn()) {
        clearInterval(this.checkAuthInterval);
        this.router.navigate(['/auth']);
      } else if (this.authService.authStateLoaded && this.authService.isLoggedIn()) {
        clearInterval(this.checkAuthInterval);
      }
    }, 500); // Vérification toutes les 500ms
  }

  ngOnDestroy(): void {
    // Nettoyer les abonnements et les intervalles
    if (this.authSubscription) {
      this.authSubscription.unsubscribe();
    }
    if (this.checkAuthInterval) {
      clearInterval(this.checkAuthInterval);
    }
    if (this.activeUsersSubscription) {
      this.activeUsersSubscription.unsubscribe();
    }
    if (this.activeUsersInterval) {
      this.activeUsersInterval.unsubscribe();
    }
    if (this.usersWithStatusSubscription) {
      this.usersWithStatusSubscription.unsubscribe();
    }
    if (this.publicGamesSubscription) {
      this.publicGamesSubscription.unsubscribe();
    }
    if (this.routerSubscription) {
      this.routerSubscription.unsubscribe();
    }
  }

  loadActiveUsers(): void {
    this.loadingActiveUsers = true;
    this.activeUsersError = '';

    this.activeUsersSubscription = this.userService.getActiveUsers().subscribe({
      next: (response) => {
        this.activeUsers = response;
        this.loadingActiveUsers = false;
      },
      error: (err) => {
        console.error('Erreur lors du chargement des utilisateurs connectés:', err);
        this.activeUsersError = 'Impossible de charger les utilisateurs connectés';
        this.loadingActiveUsers = false;
      }
    });
  }

  /**
   * Charge la liste des parties publiques disponibles
   */
  loadPublicGames(): void {
    this.loadingPublicGames = true;
    this.publicGamesError = '';

    // Utiliser directement l'API HTTP sans passer par les WebSockets
    this.gameService.getAllWaitingGames().subscribe({
      next: (games) => {
        console.log(`[Dashboard] ${games.length} parties reçues via HTTP`);
        // Convertir les dates au format correct si nécessaire
        this.publicGames = games;
        this.loadingPublicGames = false;
      },
      error: (err) => {
        console.error('[Dashboard] Erreur lors du chargement des parties via HTTP:', err);
        this.publicGamesError = 'Impossible de charger les parties';
        this.loadingPublicGames = false;
      }
    });
  }

  /**
   * Rafraîchit manuellement la liste des parties publiques
   */
  refreshPublicGamesManually(): void {
    this.refreshIconRotating = true;

    // Rafraîchir la liste des parties publiques
    this.loadPublicGames();

    // Afficher une notification de rafraîchissement
    this.notificationService.showInfo("Liste des parties publiques mise à jour", "Parties");

    // Arrêter l'animation de rotation après 500ms
    setTimeout(() => {
      this.refreshIconRotating = false;
    }, 500);
  }

  /**
   * Charge la liste des utilisateurs avec leur statut
   * @param showLoading Indique s'il faut afficher l'indicateur de chargement
   * @param showNotification Indique s'il faut afficher une notification de rafraîchissement
   */
  loadUsersWithStatus(showLoading: boolean = true, showNotification: boolean = false): void {
    // Éviter les mises à jour trop fréquentes
    const now = Date.now();
    if (now - this.lastUpdateTimestamp < 2000) { // Min 2 secondes entre mises à jour
      return;
    }
    this.lastUpdateTimestamp = now;

    if (showLoading) {
      this.loadingUsersWithStatus = true;
    }
    this.usersWithStatusError = '';

    // Rafraîchir aussi le profil utilisateur si nécessaire
    if (showNotification) {
      this.authService.getUserProfile(true).subscribe({
        error: (err) => console.error('Erreur lors du rafraîchissement du profil:', err)
      });
    }

    this.usersWithStatusSubscription = this.userService.getAllUsersWithStatus().subscribe({
      next: (response) => {
        // Comparer avec les données actuelles pour éviter les mises à jour inutiles
        if (this.hasStatusChanged(this.usersWithStatus.users, response.users)) {
          // Trier les utilisateurs (en ligne d'abord)
          response.users = this.sortUsers(response.users);
          this.usersWithStatus = response;
        }
        this.loadingUsersWithStatus = false;
        this.currentPage = 1; // Réinitialiser à la page 1 après un chargement
      },
      error: (err) => {
        console.error('Erreur lors du chargement des utilisateurs avec statut:', err);
        this.usersWithStatusError = 'Impossible de charger les utilisateurs';
        this.loadingUsersWithStatus = false;
      }
    });
  }

  /**
   * Vérifie si l'état des utilisateurs a changé
   */
  private hasStatusChanged(oldUsers: User[], newUsers: User[]): boolean {
    if (oldUsers.length !== newUsers.length) {
      return true;
    }

    const statusMap = new Map<string, boolean>();
    oldUsers.forEach(user => {
      statusMap.set(user.username, user.online || false);
    });

    // Vérifier si un utilisateur a changé de statut
    return newUsers.some(user => {
      const oldStatus = statusMap.get(user.username);
      return oldStatus === undefined || oldStatus !== user.online;
    });
  }

  /**
   * Trie les utilisateurs par statut (en ligne d'abord) puis par nom
   */
  private sortUsers(users: User[]): User[] {
    return [...users].sort((a, b) => {
      // D'abord par statut (en ligne en premier)
      if ((a.online || false) !== (b.online || false)) {
        return (a.online || false) ? -1 : 1;
      }
      // Ensuite par nom d'utilisateur
      return a.username.localeCompare(b.username);
    });
  }

  /**
   * Rafraîchit manuellement la liste des utilisateurs
   */
  refreshUsersManually(): void {
    this.refreshIconRotating = true;

    // Rafraîchir la liste des utilisateurs
    this.loadUsersWithStatus(false, true);

    // Afficher une notification spécifique pour la mise à jour de la liste des utilisateurs
    this.notificationService.showInfo("Liste des utilisateurs mise à jour", "Utilisateurs");

    // Arrêter l'animation de rotation après 500ms
    setTimeout(() => {
      this.refreshIconRotating = false;
    }, 500);
  }

  /**
   * Déconnexion de l'utilisateur
   */
  logout(): void {
    const username = this.currentUser ? this.currentUser.username : '';

    this.authService.logout().subscribe({
      next: () => {
        // Le service d'authentification affiche déjà une notification, pas besoin d'en afficher une ici
        this.router.navigate(['/auth']);
      },
      error: (err) => {
        console.error('Erreur de déconnexion:', err);
        this.notificationService.showError('Erreur lors de la déconnexion', 'Erreur');
        this.router.navigate(['/auth']);
      }
    });
  }

  ngAfterViewInit() {
    // Appliquer les index pour l'animation après le rendu initial
    setTimeout(() => this.applyAnimationIndexes(), 100);

    // S'assurer que la page commence en haut
    window.scrollTo(0, 0);
  }

  /**
   * Applique les index pour l'animation des éléments de la liste
   */
  private applyAnimationIndexes() {
    const userItems = document.querySelectorAll('.users-list li') as NodeListOf<HTMLElement>;
    userItems.forEach((item, index) => {
      item.style.setProperty('--index', index.toString());
    });
  }

  /**
   * Démarre l'actualisation périodique de la liste des utilisateurs
   */
  private startPeriodicRefresh(): void {

    // Supprimer l'interval précédent s'il existe
    if (this.activeUsersInterval) {
      this.activeUsersInterval.unsubscribe();
    }

    // Actualiser la liste des utilisateurs toutes les 30 secondes
    this.activeUsersInterval = interval(30000).subscribe(() => {
      if (this.isComponentActive) {
        this.loadUsersWithStatus(false, false);
      }
    });

    // Effectuer une actualisation immédiate des utilisateurs
    if (this.isComponentActive) {
      this.loadUsersWithStatus(true, false);

      // Actualiser la liste des parties publiques
      this.loadPublicGames();
    }
  }

  /**
   * Arrête l'actualisation périodique de la liste des utilisateurs
   */
  private stopPeriodicRefresh(): void {
    if (this.activeUsersInterval) {
      this.activeUsersInterval.unsubscribe();
      this.activeUsersInterval = null;
    }
  }

  /**
   * Redirige vers la page des règles du jeu
   */
  showRules(): void {
    this.router.navigate(['/rules']);
  }

  /**
   * Vérifie les paramètres de l'URL pour afficher des messages d'erreur
   */
  checkUrlParams(): void {
    this.route.queryParams.subscribe(params => {
      if (params['error'] === 'room_full') {
        const message = params['message'] || 'La salle d\'attente est pleine (maximum 2 joueurs)';
        this.toastr.info(message, 'Information');
        
        // Nettoyer les paramètres de l'URL
        this.router.navigate([], {
          relativeTo: this.route,
          queryParams: {},
          replaceUrl: true
        });
      }
    });
  }
} 