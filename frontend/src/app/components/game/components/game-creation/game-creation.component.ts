import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { GameService } from '../../../../services/game.service';
import { GridService } from '../../../../services/grid.service';
import { AuthService } from '../../../../services/auth.service';
import { NotificationService } from '../../../../services/notification.service';
import { GameGrid, GameCreation } from '../../../../models/game.model';

@Component({
  selector: 'app-game-creation',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterModule],
  templateUrl: './game-creation.component.html',
  styleUrls: ['./game-creation.component.css']
})
export class GameCreationComponent implements OnInit {
  gameForm: FormGroup;
  availableGrids: GameGrid[] = [];
  selectedGrid: GameGrid | null = null;
  isSubmitting = false;
  errorMessage = '';

  constructor(
    private fb: FormBuilder,
    private gameService: GameService,
    private gridService: GridService,
    private authService: AuthService,
    private notificationService: NotificationService,
    private router: Router
  ) {
    this.gameForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(50)]],
      rounds: [3, [Validators.required, Validators.min(1), Validators.max(10)]],
      turns: [10, [Validators.required, Validators.min(5), Validators.max(30)]],
      gridId: [null, Validators.required],
      isPrivate: [false],
      gamePassword: [''],
      allowSpectators: [true]
    });
  }

  ngOnInit(): void {
    this.loadAvailableGrids();

    // Écouter les changements de gridId pour mettre à jour selectedGrid
    this.gameForm.get('gridId')?.valueChanges.subscribe(gridId => {
      this.selectedGrid = this.availableGrids.find(grid => grid.id === gridId) || null;
    });
  }

  /**
   * Charge les grilles de jeu disponibles
   */
  loadAvailableGrids(): void {
    console.log('GameCreationComponent: Chargement des grilles de jeu...');

    this.gridService.getAvailableGrids().subscribe({
      next: (grids) => {
        console.log('GameCreationComponent: Grilles reçues:', grids);
        console.log(`GameCreationComponent: Nombre de grilles reçues: ${grids.length}`);

        this.availableGrids = grids;

        // Vérifier que nous avons bien des grilles
        if (this.availableGrids.length === 0) {
          console.warn('GameCreationComponent: Aucune grille disponible');
          this.errorMessage = 'Aucune grille de jeu disponible. Veuillez réessayer.';
          return;
        }

        // Log des détails des grilles
        this.availableGrids.forEach(grid => {
          console.log(`GameCreationComponent: Grille ${grid.id} - ${grid.name} (catégorie: ${grid.category}, isCustom: ${grid.isCustom})`);
        });

        // Initialiser la valeur par défaut du formulaire
        if (this.availableGrids.length > 0 && !this.gameForm.get('gridId')?.value) {
          this.gameForm.patchValue({ gridId: this.availableGrids[0].id });
          console.log(`GameCreationComponent: Valeur par défaut du formulaire définie sur la grille ${this.availableGrids[0].id}`);
        }
      },
      error: (err) => {
        console.error('GameCreationComponent: Erreur lors du chargement des grilles:', err);
        this.errorMessage = 'Impossible de charger les grilles de jeu. Veuillez réessayer.';
      }
    });
  }

  /**
   * Ouvre le gestionnaire de grilles pour créer une nouvelle grille
   */
  openGridManager(): void {
    this.router.navigate(['/grid-management']).then(() => {
      window.scrollTo(0, 0);
    });
  }

  /**
   * Redirige vers la modification d'une grille existante
   */
  editGrid(grid: GameGrid): void {
    // Stocker les informations de la grille dans le localStorage pour les récupérer dans le composant de gestion
    localStorage.setItem('editingGrid', JSON.stringify(grid));

    this.router.navigate(['/grid-management'], {
      queryParams: { mode: 'create', prefill: 'true' }
    }).then(() => {
      window.scrollTo(0, 0);
    });
  }

  // Méthode utilitaire commune pour préparer et valider les données du formulaire
  private prepareGameData(): { gameData: GameCreation, gridId: number } | null {
    if (this.gameForm.invalid) {
      this.gameForm.markAllAsTouched();
      return null;
    }

    // Vérifier si l'utilisateur est connecté
    if (!this.authService.isLoggedIn()) {
      this.notificationService.showWarning('Vous devez être connecté pour créer une partie', 'Accès restreint');
      this.router.navigate(['/auth']);
      return null;
    }

    const formValue = this.gameForm.value;

    // S'assurer que l'ID de la grille est un nombre
    let gridId: number;
    if (typeof formValue.gridId === 'string') {
      gridId = parseInt(formValue.gridId, 10);
      if (isNaN(gridId)) {
        this.notificationService.showError('ID de grille invalide', 'Erreur');
        return null;
      }
    } else if (typeof formValue.gridId === 'number') {
      gridId = formValue.gridId;
    } else {
      this.notificationService.showError('ID de grille non défini', 'Erreur');
      return null;
    }

    // Vérifier que la grille existe
    const selectedGrid = this.availableGrids.find(grid => grid.id === gridId);
    if (!selectedGrid) {
      console.error(`La grille avec l'ID ${gridId} n'a pas été trouvée dans les grilles disponibles.`);
      this.notificationService.showError(`Erreur: Grille ${gridId} introuvable`, 'Erreur');
      return null;
    }

    const gameData: GameCreation = {
      name: formValue.name,
      rounds: Number(formValue.rounds),
      turns: Number(formValue.turns),
      gridId: gridId,
      isPrivate: Boolean(formValue.isPrivate),
      gamePassword: formValue.isPrivate ? formValue.gamePassword : undefined,
      allowSpectators: Boolean(formValue.allowSpectators)
    };

    return { gameData, gridId };
  }

  /**
   * Crée une nouvelle partie
   */
  createGame(): void {
    const gameFormData = this.prepareGameData();
    if (!gameFormData) return;

    this.isSubmitting = true;
    this.errorMessage = '';

    this.gameService.createGame(gameFormData.gameData).subscribe({
      next: (createdGame) => {
        this.notificationService.showSuccess('Partie créée avec succès!', 'Succès');

        // Forcer une mise à jour de la liste des parties publiques via WebSocket
        this.gameService.getPublicGamesRealtime().subscribe();

        // Rediriger vers la nouvelle partie
        if (createdGame && createdGame.id) {
          this.router.navigate(['/game', createdGame.id.toString()]);
        } else {
          // Fallback si l'ID n'est pas disponible, rediriger vers le dashboard
          this.router.navigate(['/dashboard']);
        }
      },
      error: (err) => {
        console.error('Erreur lors de la création de la partie:', err);
        this.errorMessage = err.message || 'Erreur lors de la création de la partie. Veuillez réessayer.';
        this.isSubmitting = false;
      }
    });
  }

  /**
   * Retourne au tableau de bord
   */
  goBack(): void {
    this.router.navigate(['/dashboard']);
  }

  /**
   * Convertit la catégorie de grille en nom lisible
   */
  getGridCategoryName(category: string | undefined): string {
    if (!category) return 'Inconnu';

    switch (category) {
      case 'sport':
        return 'Sport';
      case 'esport':
        return 'Esport';
      case 'nintendo':
        return 'Nintendo';
      case 'custom':
        return 'Personnalisée';
      default:
        return category.charAt(0).toUpperCase() + category.slice(1);
    }
  }

  initForm(): void {
    this.gameForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(3)]],
      rounds: [3, [Validators.required, Validators.min(1), Validators.max(10)]],
      turns: [3, [Validators.required, Validators.min(1), Validators.max(10)]],
      gridId: [null, Validators.required],
      isPrivate: [false],
      gamePassword: [''],
      allowSpectators: [true] // Par défaut, les spectateurs sont autorisés
    });

    // Réinitialiser le mot de passe quand isPrivate change
    this.gameForm.get('isPrivate')?.valueChanges.subscribe(isPrivate => {
      const passwordControl = this.gameForm.get('gamePassword');
      if (!isPrivate) {
        passwordControl?.setValue('');
      }
    });
  }

  onSubmit(): void {
    if (this.gameForm.valid) {
      const formValue = this.gameForm.value;
      const gameData = {
        name: formValue.name,
        rounds: formValue.rounds,
        turns: formValue.turns,
        gridId: formValue.gridId,
        isPrivate: formValue.isPrivate,
        gamePassword: formValue.gamePassword,
        allowSpectators: formValue.allowSpectators
      };

      this.gameService.createGame(gameData).subscribe({
        next: (response) => {
          this.notificationService.success('Partie créée avec succès !');
          this.router.navigate(['/dashboard']);
        },
        error: (error) => {
          this.notificationService.error('Erreur lors de la création de la partie');
          console.error('Erreur création partie:', error);
        }
      });
    }
  }
}
