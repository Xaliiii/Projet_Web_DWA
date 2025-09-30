import { Injectable, Renderer2, RendererFactory2 } from '@angular/core';
import { CdkDragDrop, CdkDragStart, CdkDragEnd } from '@angular/cdk/drag-drop';
import { GridSlot } from '../../models/game.model';

@Injectable({
  providedIn: 'root'
})
export class DragDropService {
  private renderer: Renderer2;
  private draggedImagePath: string = '';
  private isMultipleDrag: boolean = false;
  private selectedImages: string[] = [];

  constructor(rendererFactory: RendererFactory2) {
    this.renderer = rendererFactory.createRenderer(null, null);
  }

  /**
   * Commence le drag d'une image
   */
  onDragStart(event: CdkDragStart, imagePath: string): void {
    this.draggedImagePath = imagePath;
    this.isMultipleDrag = false;
    this.renderer.addClass(event.source.element.nativeElement, 'dragging');
  }

  /**
   * Commence le drag pour plusieurs images sélectionnées
   */
  onMultipleDragStart(event: CdkDragStart, selectedImages: string[]): void {
    this.isMultipleDrag = true;
    this.selectedImages = [...selectedImages];
    this.renderer.addClass(event.source.element.nativeElement, 'dragging');
  }

  /**
   * Gère le drop d'un élément
   */
  onDrop(event: CdkDragDrop<any>): void {
    this.cleanupDragEffects();
  }

  /**
   * Termine l'opération de drag
   */
  onDragEnd(event: CdkDragEnd): void {
    this.renderer.removeClass(event.source.element.nativeElement, 'dragging');
    this.cleanupDragEffects();
  }

  /**
   * Nettoie tous les effets visuels de drag and drop
   */
  cleanupDragEffects(): void {
    document.querySelectorAll('.dragging').forEach(el => {
      this.renderer.removeClass(el, 'dragging');
    });

    document.querySelectorAll('.drop-ready, .multi-drop-target').forEach(el => {
      this.renderer.removeClass(el, 'drop-ready');
      this.renderer.removeClass(el, 'multi-drop-target');
    });

    this.draggedImagePath = '';
    this.isMultipleDrag = false;
    this.selectedImages = [];
  }

  /**
   * Applique un effet visuel à l'élément cible lors du dépôt réussi
   */
  applyDropSuccessEffect(element: HTMLElement): void {
    this.renderer.addClass(element, 'drop-success');
    setTimeout(() => {
      this.renderer.removeClass(element, 'drop-success');
    }, 500);
  }

  /**
   * Applique un effet d'animation pour la suppression d'une image
   */
  applyRemoveAnimation(element: HTMLElement): Promise<void> {
    return new Promise(resolve => {
      this.renderer.addClass(element, 'image-removing');
      setTimeout(() => {
        this.renderer.removeClass(element, 'image-removing');
        resolve();
      }, 300);
    });
  }

  /**
   * Récupère le chemin de l'image en cours de glissement
   */
  getDraggedImagePath(): string {
    return this.draggedImagePath;
  }

  /**
   * Récupère les images sélectionnées pour un drag multiple
   */
  getSelectedImages(): string[] {
    return this.selectedImages;
  }

  /**
   * Vérifie si c'est un drag multiple
   */
  isMultipleDragging(): boolean {
    return this.isMultipleDrag;
  }

  /**
   * Surligne les emplacements disponibles pour un drop multiple
   */
  highlightMultiDropSlots(startSlotId: number, slots: GridSlot[]): void {
    // Nettoyer d'abord toutes les surbrillances
    this.cleanupHighlights();

    if (!this.isMultipleDrag || this.selectedImages.length === 0) {
      return;
    }

    const count = this.selectedImages.length;
    const emptySlots = slots.filter(slot => !slot.imagePath);
    if (emptySlots.length === 0) return;

    // Trouver l'index du slot de départ
    const startSlotIndex = slots.findIndex(slot => slot.id === startSlotId);
    if (startSlotIndex === -1) return;

    // Déterminer les slots à surligner
    const slotsToHighlight: GridSlot[] = [];

    // D'abord prendre les slots après le point de départ
    const afterSlots = slots.slice(startSlotIndex)
      .filter(slot => !slot.imagePath)
      .slice(0, count);
    slotsToHighlight.push(...afterSlots);

    // S'il ne reste pas assez de slots, prendre ceux avant le point de départ
    if (afterSlots.length < count) {
      const beforeSlots = slots.slice(0, startSlotIndex)
        .filter(slot => !slot.imagePath)
        .slice(0, count - afterSlots.length);
      slotsToHighlight.push(...beforeSlots);
    }

    // Appliquer la surbrillance aux slots
    slotsToHighlight.forEach(slot => {
      const element = document.getElementById(`grid-slot-${slot.id}`);
      if (element) {
        this.renderer.addClass(element, 'multi-drop-target');
      }
    });
  }

  /**
   * Supprime tous les surlignages des slots
   */
  cleanupHighlights(): void {
    document.querySelectorAll('.multi-drop-target').forEach(slot => {
      this.renderer.removeClass(slot, 'multi-drop-target');
    });
  }
} 