/**
 * Composant racine de l'application
 * Composant principal servant de coque à l'application
 */
import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/**
 * Classe du composant racine
 * Ce composant est le point d'entrée principal pour l'interface utilisateur de l'application
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent {
  /**
   * Titre de l'application
   */
  title = 'frontend';
}
