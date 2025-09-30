import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { GameCreationComponent } from './components/game-creation/game-creation.component';
import { GamePlayComponent } from './components/game-play/game-play.component';
import { GameWaitingComponent } from './components/game-waiting/game-waiting.component';

/**
 * Composant principal du jeu qui gère les différents états
 * (création, attente, jeu)
 */
@Component({
  selector: 'app-game',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    GameCreationComponent,
    GamePlayComponent,
    GameWaitingComponent
  ],
  templateUrl: './game.component.html',
  styleUrls: ['./game.component.css']
})
export class GameComponent implements OnInit {
  // Options de navigation
  showNavigation = true;

  constructor(private router: Router) { }

  ngOnInit(): void {
    // Vérifier l'URL courante pour savoir si on affiche la navigation
    const currentUrl = this.router.url;
    // Ne pas afficher la navigation si on est dans une partie en cours
    this.showNavigation = !currentUrl.includes('/play/');
  }

  /**
   * Retourne à la page d'accueil (dashboard)
   */
  goToDashboard(): void {
    this.router.navigate(['/dashboard']);
  }

  /**
   * Gère l'événement de création de partie
   * @param gameData Données de la partie créée
   */
  onGameCreated(gameData: any): void {
    if (gameData && gameData.id) {
      // Rediriger vers la salle d'attente de la partie
      this.router.navigate(['/game-waiting', gameData.id]);
    }
  }
} 