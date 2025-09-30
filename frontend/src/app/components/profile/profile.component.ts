import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { UserStatsResponse, UpdateProfileRequest, ChangePasswordRequest } from '../../models/auth.model';
import { NotificationService } from '../../services/notification.service';
import { ChangePasswordComponent } from './components/change-password/change-password.component';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterModule,
    ChangePasswordComponent
  ],
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.css']
})
export class ProfileComponent implements OnInit {
  // Données du profil
  userStats: UserStatsResponse | null = null;
  username: string = '';
  isOwnProfile: boolean = true;

  // Formulaire de mise à jour
  updateForm: FormGroup;
  isSubmitting: boolean = false;
  showPassword: boolean = false;
  isEditMode: boolean = false;

  // Pour les erreurs
  error: string = '';

  // Pour le changement de mot de passe
  showChangePasswordForm: boolean = false;
  passwordChangeLoading: boolean = false;
  passwordChangeError: string = '';

  constructor(
    private authService: AuthService,
    private route: ActivatedRoute,
    private router: Router,
    private fb: FormBuilder,
    private notificationService: NotificationService
  ) {
    this.updateForm = this.fb.group({
      age: [null, [Validators.min(7), Validators.max(120)]],
      gender: ['']
    });
  }

  ngOnInit(): void {
    console.log('Initialisation du composant profil');

    // Vérifier si nous consultons un profil spécifique
    this.route.params.subscribe(params => {
      const username = params['username'];
      console.log('Paramètre username:', username || 'Non défini (profil personnel)');

      if (username) {
        // Vérifier si c'est le profil de l'utilisateur connecté
        this.authService.currentUser.subscribe(user => {
          if (user && user.username === username) {
            // Si c'est le profil de l'utilisateur connecté, rediriger vers /profile
            console.log('Redirection vers /profile car c\'est l\'utilisateur connecté');
            this.router.navigate(['/profile']);
          } else {
            // Profil d'un autre utilisateur spécifique
            this.username = username;
            this.loadUserProfile(username);
          }
        });
      } else {
        // Son propre profil (route /profile)
        this.loadOwnProfile();
      }
    });

    // Vérifier si nous venons de la page change-password
    this.route.queryParams.subscribe(params => {
      if (params['changePassword'] === 'true') {
        this.showChangePasswordForm = true;
      }
    });
  }

  loadOwnProfile(): void {
    console.log('Chargement du profil personnel');
    this.isOwnProfile = true;
    this.authService.currentUser.subscribe(user => {
      if (user) {
        this.username = user.username;
        console.log('Utilisateur connecté:', user.username);

        this.authService.getUserStats().subscribe({
          next: (stats) => {
            console.log('Statistiques chargées:', stats);
            this.userStats = stats;
            this.updateForm.patchValue({
              age: stats.age,
              gender: stats.gender
            });
          },
          error: (err) => {
            console.error('Erreur de chargement des statistiques:', err);
            this.error = "Erreur lors du chargement des statistiques.";
          }
        });
      } else {
        console.warn('Aucun utilisateur connecté, redirection vers auth');
        this.router.navigate(['/auth']);
      }
    });
  }

  loadUserProfile(username: string): void {
    console.log('Chargement du profil utilisateur:', username);

    // Vérifier si c'est notre propre profil
    this.authService.currentUser.subscribe(user => {
      if (user) {
        this.isOwnProfile = user.username === username;
        console.log('Est-ce mon propre profil?', this.isOwnProfile);
      }

      // Charger les statistiques de l'utilisateur
      this.authService.getUserStatsByUsername(username).subscribe({
        next: (stats) => {
          console.log('Statistiques utilisateur chargées:', stats);
          this.userStats = stats;
          if (this.isOwnProfile) {
            this.updateForm.patchValue({
              age: stats.age,
              gender: stats.gender
            });
          }
        },
        error: (err) => {
          console.error('Erreur de chargement du profil utilisateur:', err);
          this.error = "Utilisateur non trouvé ou erreur lors du chargement.";
        }
      });
    });
  }

  toggleEditMode(): void {
    this.isEditMode = !this.isEditMode;
    if (!this.isEditMode) {
      // Réinitialiser le formulaire aux valeurs actuelles
      this.updateForm.patchValue({
        age: this.userStats?.age,
        gender: this.userStats?.gender
      });
    }
  }

  toggleChangePasswordForm(): void {
    this.showChangePasswordForm = !this.showChangePasswordForm;
    this.passwordChangeError = '';
  }

  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }

  /**
   * Soumettre le formulaire de mise à jour
   */
  onSubmit(): void {
    if (this.updateForm.invalid) {
      console.warn('Formulaire invalide, annulation de la soumission');
      return;
    }

    this.isSubmitting = true;
    this.error = '';

    const updateRequest: UpdateProfileRequest = {
      age: this.updateForm.value.age,
      gender: this.updateForm.value.gender
      // Ne pas inclure le champ password du tout, car il est géré séparément
    };

    console.log('Soumission du formulaire de mise à jour:', updateRequest);

    this.authService.updateProfile(updateRequest).subscribe({
      next: () => {
        console.log('Mise à jour du profil réussie');
        this.isSubmitting = false;
        this.isEditMode = false;

        // Recharger les statistiques pour voir les changements
        this.authService.getUserStats().subscribe(stats => {
          this.userStats = stats;
          console.log('Statistiques rafraîchies après mise à jour:', stats);
        });
      },
      error: error => {
        console.error('Erreur lors de la mise à jour du profil:', error);

        if (error.error && error.error.message) {
          this.error = error.error.message;
        } else if (error.status === 401) {
          this.error = 'Vous devez être connecté pour modifier votre profil';
        } else {
          this.error = 'Une erreur s\'est produite lors de la mise à jour du profil';
        }

        this.isSubmitting = false;
      }
    });
  }

  /**
   * Gère la soumission du formulaire de changement de mot de passe
   */
  handlePasswordChange(request: ChangePasswordRequest): void {
    this.passwordChangeLoading = true;
    this.passwordChangeError = '';

    this.authService.changePassword(request).subscribe({
      next: () => {
        this.passwordChangeLoading = false;
        this.showChangePasswordForm = false;
        this.notificationService.showSuccess('Votre mot de passe a été modifié avec succès', 'Mot de passe mis à jour');
      },
      error: error => {
        this.passwordChangeError = error.error.message || 'Une erreur est survenue';
        this.passwordChangeLoading = false;
      }
    });
  }

  /**
   * Gère l'annulation du formulaire de changement de mot de passe
   */
  handlePasswordChangeCancel(): void {
    this.showChangePasswordForm = false;
    this.passwordChangeError = '';
  }
} 