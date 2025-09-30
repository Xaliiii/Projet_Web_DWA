import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GameGrid, Image } from '../../../../../models/game.model';
import { ImagePathService } from '../../../../../services/image-path.service';

@Component({
  selector: 'app-game-grid',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './game-grid.component.html',
  styleUrls: ['./game-grid.component.css']
})
export class GameGridComponent {
  @Input() grid: GameGrid | undefined;
  @Input() isDisabled: boolean = false;
  @Input() isGameStarted: boolean = false;
  @Input() isGuessingMode: boolean = false;
  @Output() characterSelected = new EventEmitter<Image>();
  @Output() characterGuessed = new EventEmitter<Image>();

  private selectedImage: Image | undefined;
  private guessedImages: Set<number> = new Set();

  constructor(private imagePathService: ImagePathService) { }

  /**
   * Gère le clic sur une image de la grille
   */
  onImageClick(image: Image): void {
    if (this.isDisabled) return;

    if (this.isGuessingMode) {
      // Mode devinette
      this.characterGuessed.emit(image);
      return;
    }

    if (!this.isGameStarted) {
      // Mode sélection de personnage (avant le démarrage du jeu)
      // Désélectionner l'image précédente si elle existe
      if (this.selectedImage) {
        this.selectedImage.selected = false;
      }

      // Si on clique sur l'image déjà sélectionnée, la désélectionner
      if (this.selectedImage === image) {
        this.selectedImage = undefined;
        this.characterSelected.emit(undefined);
      } else {
        // Sélectionner la nouvelle image
        this.selectedImage = image;
        image.selected = true;
        this.characterSelected.emit(image);
      }
    } else {
      // Mode jeu (après le démarrage)
      // Marquer l'image comme "devinée" (grisée)
      this.toggleImageGuessed(image);
    }
  }

  /**
   * Active/désactive le statut "deviné" (grisé) d'une image
   */
  toggleImageGuessed(image: Image): void {
    if (this.guessedImages.has(image.id)) {
      // Si l'image est déjà devinée, la retirer
      this.guessedImages.delete(image.id);
      image.guessed = false;
    } else {
      // Sinon, la marquer comme devinée
      this.guessedImages.add(image.id);
      image.guessed = true;
    }
  }

  /**
   * Vérifie si une image est marquée comme "devinée"
   */
  isImageGuessed(image: Image): boolean {
    return image.guessed === true;
  }

  /**
   * Gère les erreurs de chargement d'images
   */
  handleImageError(event: any): void {
    this.imagePathService.handleImageError(event);
  }
} 