/**
 * Configuration du routage de l'application
 * Définit toutes les routes disponibles dans l'application
 */
import { Routes } from '@angular/router';
import { DashboardComponent } from './components/dashboard/dashboard.component';
import { AuthGuard } from './core/auth.guard';
import { GamePlayComponent } from './components/game/components/game-play/game-play.component';

/**
 * Configuration du tableau des routes
 * Contient toutes les définitions de routes de l'application
 */
export const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  { path: 'auth', loadComponent: () => import('./components/auth/auth.component').then(m => m.AuthComponent) },
  { path: 'login', redirectTo: 'auth', pathMatch: 'full' },
  { path: 'register', redirectTo: 'auth', pathMatch: 'full' },
  { path: 'dashboard', component: DashboardComponent, canActivate: [AuthGuard] },
  {
    path: 'rules',
    loadComponent: () => import('./components/rules/rules.component').then(m => m.RulesComponent)
  },
  {
    path: 'game-creation',
    loadComponent: () => import('./components/game/components/game-creation/game-creation.component').then(m => m.GameCreationComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'grid-management',
    loadComponent: () => import('./components/grid/components/grid-management/grid-management.component').then(m => m.GridManagementComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'profile',
    loadComponent: () => import('./components/profile/profile.component').then(m => m.ProfileComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'profile/:username',
    loadComponent: () => import('./components/profile/profile.component').then(m => m.ProfileComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'change-password',
    redirectTo: 'profile?changePassword=true',
    pathMatch: 'full'
  },
  {
    path: 'game-waiting/:id',
    loadComponent: () => import('./components/game/components/game-waiting/game-waiting.component').then(m => m.GameWaitingComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'play/:id',
    component: GamePlayComponent,
    canActivate: [AuthGuard]
  },
  { path: '**', redirectTo: 'dashboard' }
];
