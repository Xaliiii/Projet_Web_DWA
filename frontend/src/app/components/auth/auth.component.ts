import { Component, OnInit, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../services/auth.service';
import { NotificationService } from '../../services/notification.service';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule
  ],
  templateUrl: './auth.component.html',
  styleUrls: ['./auth.component.css']
})
export class AuthComponent implements OnInit, OnDestroy {
  loginForm: FormGroup;
  registerForm: FormGroup;
  isLoginMode = true;
  isSubmitted = false;
  errorMessage = '';
  successMessage = '';
  isLoading = false;
  private checkAuthInterval: any = null;
  showPassword = false;

  constructor(
    private formBuilder: FormBuilder,
    private authService: AuthService,
    private router: Router,
    private notificationService: NotificationService
  ) {
    this.loginForm = this.formBuilder.group({
      username: ['', [Validators.required, Validators.minLength(3)]],
      password: ['', [Validators.required, Validators.minLength(6)]]
    });

    this.registerForm = this.formBuilder.group({
      username: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(20)]],
      password: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(40)]],
      age: [null, [Validators.min(7), Validators.max(120)]],
      gender: ['']
    });
  }

  ngOnInit(): void {
    this.checkAuthState();
  }

  ngOnDestroy(): void {
    if (this.checkAuthInterval) {
      clearInterval(this.checkAuthInterval);
      this.checkAuthInterval = null;
    }
  }

  private checkAuthState(): void {
    if (!this.authService.authStateLoaded) {
      this.checkAuthInterval = setInterval(() => {
        if (this.authService.authStateLoaded) {
          clearInterval(this.checkAuthInterval);
          this.checkAuthInterval = null;

          if (this.authService.isLoggedIn()) {
            console.log('Utilisateur déjà connecté, redirection vers dashboard');
            this.router.navigate(['/dashboard']);
          }
        }
      }, 100);
    } else {
      if (this.authService.isLoggedIn()) {
        console.log('Utilisateur déjà connecté, redirection vers dashboard');
        this.router.navigate(['/dashboard']);
      }
    }
  }

  get loginControls() { return this.loginForm.controls; }
  get registerControls() { return this.registerForm.controls; }

  toggleMode() {
    this.isLoginMode = !this.isLoginMode;
    this.isSubmitted = false;
    this.errorMessage = '';
    this.successMessage = '';
  }

  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }

  onSubmit(): void {
    this.isSubmitted = true;
    this.errorMessage = '';
    this.successMessage = '';

    const currentForm = this.isLoginMode ? this.loginForm : this.registerForm;

    if (currentForm.invalid) {
      if (this.isLoginMode) {
        if (this.loginControls['username'].errors) {
          this.notificationService.showWarning('Veuillez saisir un pseudo valide', 'Champ invalide');
        }
        if (this.loginControls['password'].errors) {
          this.notificationService.showWarning('Veuillez saisir un mot de passe valide', 'Champ invalide');
        }
      } else {
        if (this.registerControls['username'].errors) {
          this.notificationService.showWarning('Veuillez saisir un pseudo valide', 'Champ invalide');
        }
        if (this.registerControls['password'].errors) {
          this.notificationService.showWarning('Veuillez saisir un mot de passe valide', 'Champ invalide');
        }
      }
      return;
    }

    this.isLoading = true;

    if (this.isLoginMode) {
      this.authService.login({
        username: this.loginControls['username'].value,
        password: this.loginControls['password'].value
      }).subscribe({
        next: (response) => {
          this.router.navigate(['/dashboard']);
        },
        error: err => {
          let errorMessage = '';
          if (err.error && err.error.message) {
            // Traduire les messages d'erreur en français
            if (err.error.message.includes('Ce nom d\'utilisateur est déjà pris') || 
                err.error.message.includes('This username is already taken')) {
              errorMessage = 'Ce nom d\'utilisateur est déjà pris. Veuillez en choisir un autre.';
            } else if (err.error.message.includes('Identifiants incorrects') ||
                       err.error.message.includes('Bad credentials')) {
              errorMessage = 'Nom d\'utilisateur ou mot de passe incorrect';
            } else if (err.error.message.includes('Utilisateur non trouvé') ||
                       err.error.message.includes('User not found')) {
              errorMessage = 'Cet utilisateur n\'existe pas';
            } else {
              errorMessage = err.error.message;
            }
          } else {
            errorMessage = 'Une erreur est survenue lors de la connexion';
          }
          
          this.errorMessage = errorMessage;
          this.notificationService.showError(this.errorMessage, 'Erreur de connexion');
          this.isLoading = false;
        },
        complete: () => {
          this.isLoading = false;
        }
      });
    } else {
      this.authService.register({
        username: this.registerControls['username'].value,
        password: this.registerControls['password'].value,
        age: this.registerControls['age'].value,
        gender: this.registerControls['gender'].value
      }).subscribe({
        next: () => {
          this.successMessage = 'Inscription réussie ! Vous pouvez maintenant vous connecter.';
          // Pré-remplir le formulaire de connexion avec les identifiants saisis
          this.loginForm.patchValue({
            username: this.registerControls['username'].value,
            password: this.registerControls['password'].value
          });

          this.isLoginMode = true;
          this.registerForm.reset();
          this.isLoading = false;
        },
        error: err => {
          let errorMessage = '';
          if (err.error && err.error.message) {
            // Traduire les messages d'erreur en français
            if (err.error.message.includes('Ce nom d\'utilisateur est déjà pris') || 
                err.error.message.includes('This username is already taken')) {
              errorMessage = 'Ce nom d\'utilisateur est déjà pris. Veuillez en choisir un autre.';
            } else if (err.error.message.includes('Identifiants incorrects') ||
                       err.error.message.includes('Bad credentials')) {
              errorMessage = 'Nom d\'utilisateur ou mot de passe incorrect';
            } else if (err.error.message.includes('Utilisateur non trouvé') ||
                       err.error.message.includes('User not found')) {
              errorMessage = 'Cet utilisateur n\'existe pas';
            } else {
              errorMessage = err.error.message;
            }
          } else {
            errorMessage = 'Une erreur est survenue lors de l\'inscription';
          }
          
          this.errorMessage = errorMessage;
          this.isLoading = false;
        }
      });
    }
  }

  /**
   * Redirige vers la page des règles du jeu
   */
  showRules(): void {
    this.router.navigate(['/rules']);
  }
} 