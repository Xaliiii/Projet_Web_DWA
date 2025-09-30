// A terme ce fichier devra etre factorisé en plusieurs composants ! (si nous avons le temps)

import { Component, OnInit, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RouterModule, Router, ActivatedRoute } from '@angular/router';
import { GameGrid, GridType, Image, GridSlot, ImageInfo } from '../../../../models/game.model';
import { GridService } from '../../../../services/grid.service';
import { NotificationService } from '../../../../services/notification.service';
import { GridEditorService } from '../../../../services/grid-editor/grid-editor.service';
import { GRID_CONFIG } from '../../../../config/grid.config';
import { DragDropService } from '../../../../services/grid-editor/drag-drop.service';
import { ImageUploadComponent } from '../image-upload/image-upload.component';
import { ImagePathService } from '../../../../services/image-path.service';
import { forkJoin, firstValueFrom } from 'rxjs';
import { CdkDragDrop, CdkDragStart, DragDropModule } from '@angular/cdk/drag-drop';

@Component({
  selector: 'app-grid-management',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterModule,
    ImageUploadComponent,
    DragDropModule
  ],
  templateUrl: './grid-management.component.html',
  styleUrls: ['./grid-management.component.css']
})
export class GridManagementComponent implements OnInit {
  @ViewChild('gridNameInput') gridNameInput!: ElementRef;
  @ViewChild('gridDescInput') gridDescInput!: ElementRef;

  // Propriétés pour la gestion des grilles
  availableGrids: GameGrid[] = [];
  filteredGrids: GameGrid[] = [];
  activeGridTab = 'default';
  selectedGrid: GameGrid | null = null;
  showCreateGridForm: boolean = false;

  // Propriétés pour la création de grilles
  customGridSlots: GridSlot[] = [];
  availableImages: ImageInfo[] = [];
  imageCategories: string[] = [];
  selectedCategory: string = 'all';
  selectedImages: string[] = [];

  // Propriétés pour l'état de chargement
  isLoading = true;
  errorMessage = '';
  showImageUpload = false;

  selectedImage: any = null; // Pour le modal de zoom

  isEditMode = false;
  originalGridState: GameGrid | null = null;

  constructor(
    private gridService: GridService,
    private notificationService: NotificationService,
    private router: Router,
    private route: ActivatedRoute,
    public editorService: GridEditorService,
    private dragDropService: DragDropService,
    public imagePathService: ImagePathService
  ) { }

  ngOnInit(): void {
    // Récupérer les paramètres de l'URL
    this.route.queryParams.subscribe(params => {
      const mode = params['mode'];
      const prefill = params['prefill'] === 'true';

      // Si on est en mode création avec pré-remplissage
      if (mode === 'create' && prefill) {
        const editingGridData = localStorage.getItem('editingGrid');
        if (editingGridData) {
          try {
            const gridToEdit = JSON.parse(editingGridData);

            // Activer le formulaire de création
            this.showCreateGridForm = true;

            // Initialiser les slots avec les images de la grille
            if (gridToEdit.images && Array.isArray(gridToEdit.images)) {
              this.initCustomGridSlots(gridToEdit.numElements || GRID_CONFIG.DEFAULT_SIZE);
              gridToEdit.images.forEach((image: Image, index: number) => {
                if (this.customGridSlots[index]) {
                  this.customGridSlots[index].imageId = image.id;
                  this.customGridSlots[index].imagePath = image.imageUrl;
                }
              });
            }

            // Préremplir les champs du formulaire
            setTimeout(() => {
              if (this.gridNameInput) {
                this.gridNameInput.nativeElement.value = gridToEdit.name + ' (copie)';
              }
              if (this.gridDescInput) {
                this.gridDescInput.nativeElement.value = gridToEdit.description || '';
              }
            }, 100);

            // Nettoyer le localStorage
            localStorage.removeItem('editingGrid');
          } catch (error) {
            console.error('Erreur lors du chargement de la grille à pré-remplir:', error);
            localStorage.removeItem('editingGrid');
          }
        }
      }

      this.loadAvailableGrids();
      this.loadAvailableImages();
      this.selectedCategory = 'all';

      // Initialiser la grille avec la taille par défaut si on n'a pas de pré-remplissage
      if (!this.showCreateGridForm) {
        setTimeout(() => {
          const gridSizeInput = document.getElementById('gridSize') as HTMLInputElement;
          const size = gridSizeInput ? parseInt(gridSizeInput.value, 10) : GRID_CONFIG.DEFAULT_SIZE;
          this.initCustomGridSlots(size);
        }, 100);
      }
    });
  }

  /**
   * Initialise les emplacements pour la grille personnalisée
   */
  initCustomGridSlots(size: number = GRID_CONFIG.DEFAULT_SIZE, showNotification: boolean = false): void {
    // Garder la taille actuelle si le paramètre size n'est pas fourni explicitement
    if (arguments.length === 0) {
      const gridSizeInput = document.getElementById('gridSize') as HTMLInputElement;
      size = gridSizeInput ? parseInt(gridSizeInput.value, 10) : this.customGridSlots.length || GRID_CONFIG.DEFAULT_SIZE;
    }

    // Appliquer les limites
    size = Math.max(12, Math.min(30, size));

    this.customGridSlots = this.editorService.initCustomGridSlots(size);
    setTimeout(() => this.updateGridClass(), 10);

    if (showNotification) {
      this.notificationService.showInfo('Grille réinitialisée', 'Succès');
    }
  }

  /**
   * Charge les grilles de jeu disponibles
   */
  loadAvailableGrids(): void {
    this.isLoading = true;
    this.gridService.getAvailableGrids().subscribe({
      next: (grids) => {
        // S'assurer que grids est bien un tableau
        if (!Array.isArray(grids)) {
          this.availableGrids = [];
          this.errorMessage = 'Format de données incorrect. Veuillez réessayer.';
          this.isLoading = false;
          return;
        }

        this.availableGrids = grids
          .map(grid => {
            if (!grid || typeof grid !== 'object') return null;

            // Initialiser les images pour les grilles prédéfinies
            if (!grid.isCustom && (!grid.images || !Array.isArray(grid.images))) {
              this.loadImagesForGrid(grid);
            }
            return grid;
          })
          .filter(Boolean) as GameGrid[];

        this.filteredGrids = this.availableGrids;
        this.isLoading = false;
      },
      error: () => {
        this.errorMessage = 'Impossible de charger les grilles de jeu. Veuillez réessayer.';
        this.isLoading = false;
        this.availableGrids = [];
      }
    });
  }

  /**
   * Charge les images pour une grille
   */
  loadImagesForGrid(grid: GameGrid): void {
    if (!grid.id) return;

    this.gridService.getImagesForGrid(grid.id).subscribe({
      next: (images) => {
        if (images && images.length > 0) {
          // Normaliser les chemins des images
          grid.images = this.normalizeGridImages(images);
          // Mettre à jour la grille dans la liste
          const index = this.availableGrids.findIndex(g => g.id === grid.id);
          if (index !== -1) {
            this.availableGrids[index] = grid;
          }
        } else {
          grid.images = [];
        }
      },
      error: () => {
        // Pour les grilles prédéfinies, charger des images par défaut
        if (!grid.isCustom && grid.category) {
          this.generateGridImages(grid);
        } else {
          grid.images = [];
        }
      }
    });
  }

  /**
   * Génère les images pour une grille
   */
  generateGridImages(grid: GameGrid): void {
    if (!grid.category) return;

    const gridType = this.editorService.determineGridType(grid.category);
    const config = this.editorService.getConfigForGridType(gridType);

    if (!config) return;

    // Utilisation du service pour obtenir les images
    this.editorService.generateImagesForGrid(grid.category, config).subscribe({
      next: (generatedImages) => {
        // Normaliser les chemins des images générées
        if (generatedImages && Array.isArray(generatedImages) && generatedImages.length > 0) {
          // Assigner les images normalisées à la grille
          grid.images = this.normalizeGridImages(generatedImages);
        } else {
          grid.images = [];
        }
      },
      error: () => {
        grid.images = [];
      }
    });
  }

  /**
   * Charge toutes les images disponibles pour les grilles personnalisées
   */
  loadAvailableImages(): void {
    // Réinitialiser la liste d'images
    this.availableImages = [];

    // Récupérer toutes les catégories disponibles
    this.gridService.getAllCategories().subscribe({
      next: (allCategories) => {
        // S'assurer que 'all' est en première position et supprimer les doublons
        this.imageCategories = ['all', ...allCategories.filter(c => c !== 'all')];

        // Chargement des images par défaut via GridEditorService
        const loadImages = (category: string) => {
          return this.editorService.getImagesForCategory(category);
        };

        // Charger les images pour chaque catégorie standard
        const defaultCategories = allCategories.filter(cat => ['sport', 'esport', 'nintendo'].includes(cat));
        const imageObservables = defaultCategories.map(cat => loadImages(cat));

        // Combiner tous les résultats
        forkJoin(imageObservables).subscribe({
          next: (results) => {
            // Fusionner tous les résultats
            this.availableImages = results.flat();

            // Charger les images uploadées pour chaque catégorie personnalisée
            const customCategories = allCategories.filter(cat =>
              !['sport', 'esport', 'nintendo'].includes(cat.toLowerCase())
            );

            // Tableau pour suivre les chemins d'images déjà chargées et éviter les doublons
            const loadedImagePaths = new Set();

            // Pour chaque catégorie personnalisée, charger ses images
            const customImagesObservables = customCategories.map(category =>
              this.gridService.getImagesByCategory(category)
            );

            forkJoin(customImagesObservables).subscribe({
              next: (customResults) => {
                const customImages = customResults.flat().map(img => ({
                  id: img.id,
                  path: this.imagePathService.normalizePath(img.imageUrl),
                  category: img.category || 'personnalisees',
                  name: img.name || `Image ${img.id}`,
                  isStaticResource: img.isStaticResource || false
                })).filter(img => {
                  const fileName = img.path.split('/').pop();
                  const uniqueKey = img.id ? `${fileName}_${img.id}` : fileName;

                  if (loadedImagePaths.has(uniqueKey)) {
                    return false;
                  }

                  loadedImagePaths.add(uniqueKey);
                  return true;
                });

                this.availableImages = [...this.availableImages, ...customImages];
              },
              error: () => {
                // Erreur 
              }
            });
          },
          error: () => {
            // Erreur 
          }
        });
      },
      error: () => {
        this.notificationService.showError('Impossible de charger les catégories', 'Erreur');
        this.imageCategories = ['all'];
      }
    });
  }

  /**
   * Filtre les grilles en fonction de l'onglet actif
   */
  filterGrids(): void {
    this.filteredGrids = this.availableGrids;
  }

  /**
   * Change l'onglet actif et filtre les grilles
   */
  setActiveGridTab(tab: string): void {
    this.activeGridTab = tab;
    this.filterGrids();
    this.selectedGrid = null;
  }

  /**
   * Sélectionne une grille pour l'édition ou la visualisation
   */
  selectGrid(grid: GameGrid): void {
    // Si on sélectionne la même grille, ne rien faire
    if (this.selectedGrid?.id === grid.id) return;

    // Si on est en mode création, sortir de ce mode
    if (this.showCreateGridForm) {
      this.showCreateGridForm = false;
    }

    this.applyFadeTransition(() => {
      this.selectedGrid = grid;

      // Charger les images selon le type de grille
      if (!grid.isCustom) {
        this.generateGridImages(grid);
      } else {
        // Pour les grilles personnalisées, toujours recharger les images pour être sûr d'avoir les données à jour
        this.loadImagesForGrid(grid);
      }
    });
  }

  /**
   * Applique une transition de fondu sur l'élément de grille
   */
  private applyFadeTransition(callback: () => void): void {
    const gridContainer = document.querySelector('.grid-display-container');
    if (gridContainer) {
      // Cacher momentanément pendant le changement
      (gridContainer as HTMLElement).style.opacity = '0';

      // Exécuter le callback après un court délai
      setTimeout(() => {
        callback();

        // Réafficher après le changement
        setTimeout(() => {
          (gridContainer as HTMLElement).style.opacity = '1';
        }, 50);
      }, 200);
    } else {
      callback();
    }
  }

  /**
   * Filtre les images par catégorie
   */
  filterImagesByCategory(category: string): void {
    this.selectedCategory = category;
  }

  /**
   * Renvoie les images filtrées par catégorie
   */
  getFilteredImages(): ImageInfo[] {
    return this.editorService.filterImagesByCategory(this.availableImages, this.selectedCategory);
  }

  // ===== Méthodes de Drag and Drop =====

  /**
   * Gère le drop d'une image
   */
  async onImageDrop(event: CdkDragDrop<Image[]> | any, slotId?: number): Promise<void> {
    // Drop dans la grille en mode édition
    if (event.previousIndex !== undefined && event.currentIndex !== undefined) {
      if (!this.isEditMode || !this.selectedGrid || this.selectedGrid.isImmutable) return;

      // Mettre à jour les positions
      const images = [...(this.selectedGrid.images || [])];
      const [removed] = images.splice(event.previousIndex, 1);
      images.splice(event.currentIndex, 0, removed);

      // Mettre à jour les positions dans les objets Image
      images.forEach((image, index) => {
        image.position = index + 1;
      });

      this.selectedGrid.images = images;
      return;
    }

    // Drop dans un slot pendant la création
    if (slotId === undefined) return;

    event.preventDefault();
    const imagePath = this.dragDropService.getDraggedImagePath();

    if (!imagePath) return;

    // Assigner l'image au slot directement
    this.customGridSlots = await this.editorService.assignImageToSlot(
      this.customGridSlots,
      slotId,
      imagePath
    );

    // Réinitialiser l'état de drag
    this.dragDropService.cleanupDragEffects();
  }

  /**
   * Gère le drag & drop pour une ou plusieurs images
   */
  onImageDragStart(event: any, imagePath: string): void {
    // Adapter l'événement natif pour notre service
    const isMultiSelection = this.selectedImages.length > 0 && this.selectedImages.includes(imagePath);

    if (isMultiSelection) {
      // Drag & drop de plusieurs images
      this.dragDropService.onMultipleDragStart({
        source: { element: { nativeElement: event.target } },
        event: event
      } as CdkDragStart, this.selectedImages);
    } else {
      // Image unique - désélectionner sauf si touche modificatrice
      if (!event.ctrlKey && !event.shiftKey) {
        this.clearImageSelection();
      }
      this.dragDropService.onDragStart({
        source: { element: { nativeElement: event.target } },
        event: event
      } as CdkDragStart, imagePath);
    }
  }

  /**
   * Gère le survol d'un emplacement
   */
  async onDragOver(event: DragEvent, slotId: number): Promise<void> {
    if (!event) return;

    event.preventDefault();

    // Highlight pour multiple drop
    const isMultiDrag = this.selectedImages.length > 0 && this.dragDropService.isMultipleDragging();
    if (isMultiDrag) {
      this.dragDropService.highlightMultiDropSlots(slotId, this.customGridSlots);
    }
  }

  /**
   * Enlève l'effet de survol lors de la sortie de la zone de drop
   */
  onDragLeave(event: DragEvent): void {
    if (!event) return;

    event.preventDefault();

    const target = event.currentTarget as HTMLElement;
    if (target) {
      target.classList.remove('drop-ready');
      target.classList.remove('multi-drop-target');
    }
  }

  /**
   * Retire une image d'un emplacement
   */
  async removeImageFromSlot(slotIndex: number): Promise<void> {
    const slotElement = document.getElementById(`grid-slot-${slotIndex}`);
    if (!slotElement) return;

    // Animation de suppression
    await this.dragDropService.applyRemoveAnimation(slotElement);

    // Modification des données selon le mode (édition ou création)
    if (this.selectedGrid?.images && this.selectedGrid.images.length > slotIndex) {
      this.selectedGrid.images.splice(slotIndex, 1);
    } else {
      this.customGridSlots = this.editorService.removeImageFromSlot(this.customGridSlots, slotIndex);
    }
  }

  /**
   * Valide que la grille personnalisée a suffisamment d'images
   */
  validateCustomGrid(): boolean {
    const gridSizeInput = document.getElementById('gridSize') as HTMLInputElement;
    const minSize = gridSizeInput ? parseInt(gridSizeInput.value, 10) : GRID_CONFIG.MIN_IMAGES_REQUIRED;
    const isValid = this.editorService.validateCustomGrid(this.customGridSlots, minSize);

    if (!isValid) {
      this.notificationService.showWarning(
        `Votre grille doit contenir au moins ${minSize} personnages.`,
        'Grille incomplète'
      );
    }

    return isValid;
  }

  /**
   * Sauvegarde une grille personnalisée
   */
  saveCustomGrid(gridName: string, gridDescription: string): void {
    // Validations
    if (!gridName.trim()) {
      this.notificationService.showWarning('Le nom de la grille est obligatoire.', 'Champ requis');
      return;
    }

    if (!this.validateCustomGrid()) {
      return;
    }

    try {
      // Préparation des données
      const isImmutable = (document.getElementById('gridImmutable') as HTMLInputElement)?.checked || false;
      const gridData = this.editorService.prepareGridData(
        this.customGridSlots,
        gridName,
        gridDescription,
        isImmutable
      );

      if (!gridData.images || gridData.images.length < GRID_CONFIG.MIN_IMAGES_REQUIRED) {
        this.notificationService.showWarning(
          `La grille doit contenir au moins ${GRID_CONFIG.MIN_IMAGES_REQUIRED} images valides.`,
          'Validation'
        );
        return;
      }

      // Récupérer la grille en cours d'édition du localStorage
      const editingGridData = localStorage.getItem('editingGrid');
      const isEditing = editingGridData && this.isEditMode;

      this.isLoading = true;

      if (isEditing) {
        // Mode modification : mettre à jour la grille existante
        const editingGrid = JSON.parse(editingGridData);
        this.gridService.updateGrid(editingGrid.id, {
          ...gridData,
          id: editingGrid.id
        }).subscribe({
          next: (updatedGrid) => {
            this.handleGridUpdateSuccess(updatedGrid);
            localStorage.removeItem('editingGrid');
          },
          error: (err) => this.handleGridError(err)
        });
      } else {
        // Mode création : créer une nouvelle grille
        this.gridService.createCustomGrid(gridData).subscribe({
          next: (createdGrid) => this.handleGridCreationSuccess(createdGrid),
          error: (err) => this.handleGridError(err)
        });
      }
    } catch (error) {
      this.notificationService.showError('Erreur lors de la préparation des données de la grille.', 'Exception');
      this.isLoading = false;
    }
  }

  /**
   * Gère le succès de la mise à jour d'une grille
   */
  private handleGridUpdateSuccess(updatedGrid: GameGrid): void {
    this.notificationService.showSuccess('La grille a été mise à jour avec succès.', 'Succès');
    this.isLoading = false;
    this.showCreateGridForm = false;
    this.isEditMode = false;

    // Mettre à jour la liste des grilles
    const index = this.availableGrids.findIndex(g => g.id === updatedGrid.id);
    if (index !== -1) {
      // S'assurer que les images sont correctement normalisées
      if (updatedGrid.images) {
        updatedGrid.images = this.normalizeGridImages(updatedGrid.images);
      }
      this.availableGrids[index] = updatedGrid;
      this.filterGrids();
    }

    // Recharger complètement la grille pour s'assurer d'avoir toutes les données à jour
    this.gridService.getGridById(updatedGrid.id).subscribe({
      next: (refreshedGrid) => {
        // Mettre à jour la grille dans la liste
        const refreshedIndex = this.availableGrids.findIndex(g => g.id === refreshedGrid.id);
        if (refreshedIndex !== -1) {
          this.availableGrids[refreshedIndex] = refreshedGrid;
          this.filterGrids();
        }
        // Sélectionner la grille mise à jour
        this.selectGrid(refreshedGrid);
      },
      error: () => {
        // En cas d'erreur, utiliser la version que nous avons déjà
        this.selectGrid(updatedGrid);
      }
    });
  }

  /**
   * Gère les erreurs lors de la création/modification de grille
   */
  private handleGridError(err: any): void {
    let errorMessage = 'Impossible de sauvegarder la grille. ';

    if (err.status === 401) errorMessage += 'Problème d\'authentification.';
    else if (err.status === 400) errorMessage += 'Données invalides.';
    else if (err.message) errorMessage += err.message;

    this.notificationService.showError(errorMessage, 'Erreur');
    this.isLoading = false;
  }

  /**
   * Gère le succès de la création de grille
   */
  private handleGridCreationSuccess(createdGrid: GameGrid): void {
    // S'assurer que la grille a bien des images
    if (!createdGrid.images || createdGrid.images.length === 0) {
      this.gridService.getImagesForGrid(createdGrid.id).subscribe({
        next: (images) => {
          if (images && images.length > 0) {
            createdGrid.images = this.normalizeGridImages(images);
          }
          this.finishGridCreation(createdGrid);
        },
        error: () => {
          this.finishGridCreation(createdGrid);
        }
      });
    } else {
      // Normaliser les images existantes
      createdGrid.images = this.normalizeGridImages(createdGrid.images);
      this.finishGridCreation(createdGrid);
    }
  }

  /**
   * Normalise les chemins d'images pour l'affichage
   */
  private normalizeGridImages(images: Image[]): Image[] {
    if (!images || !Array.isArray(images)) {
      return [];
    }

    // Utiliser le service centralisé pour normaliser les chemins
    return this.imagePathService.normalizeImagePaths(images);
  }

  /**
   * Finalise le processus de création de grille
   */
  private finishGridCreation(createdGrid: GameGrid): void {
    this.isLoading = false;
    this.availableGrids.push(createdGrid);
    this.showCreateGridForm = false;
    this.selectGrid(createdGrid);
    this.notificationService.showSuccess('Grille créée avec succès!', 'Succès');
  }

  /**
   * Navigation
   */
  goBack(): void {
    window.history.back();
  }

  goToDashboard(): void {
    this.router.navigate(['/dashboard']);
  }

  /**
   * Gestion de la taille de grille
   */
  adjustGridSize(size: number): void {
    // Normalisation de la taille
    size = Math.max(12, Math.min(30, isNaN(size) ? GRID_CONFIG.DEFAULT_SIZE : size));

    this.customGridSlots = this.editorService.adjustGridSize(this.customGridSlots, size);
    this.updateGridSizeInput(size);
    this.updateGridClass();
  }

  /**
   * Met à jour l'input de taille de grille
   */
  private updateGridSizeInput(size: number): void {
    const sizeInput = document.getElementById('gridSize') as HTMLInputElement;
    if (sizeInput && +sizeInput.value !== size) {
      sizeInput.value = size.toString();
    }
  }

  /**
   * Gère le changement manuel de taille
   */
  onGridSizeInputChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    let size = parseInt(input.value, 10);

    // Permettre la saisie libre
    if (input.value === '') return;

    // Validation uniquement sur les événements de confirmation
    if (event.type === 'change' || event.type === 'blur' ||
      (event.type === 'keydown' && (event as KeyboardEvent).key === 'Enter')) {

      if (isNaN(size) || size < 12) {
        this.notificationService.showWarning('Le nombre minimum de personnages est de 12', 'Validation');
        size = 12;
      } else if (size > 30) {
        this.notificationService.showWarning('Le nombre maximum de personnages est de 30', 'Validation');
        size = 30;
      }

      input.value = size.toString();
      this.adjustGridSize(size);
    }
  }

  /**
   * Met à jour la classe CSS pour la taille de grille
   */
  updateGridClass(): void {
    const size = this.customGridSlots.length;
    const gridArea = document.querySelector('.grid-drop-area');
    if (!gridArea) return;

    // Supprimer les anciennes classes
    gridArea.classList.forEach(className => {
      if (className.startsWith('size-')) {
        gridArea.classList.remove(className);
      }
    });

    // Ajouter la classe correspondante
    gridArea.classList.add(this.editorService.getSizeClass(size));
  }

  /**
   * Gestion de la sélection d'images
   */
  isImageSelected(imagePath: string): boolean {
    return this.selectedImages.includes(imagePath);
  }

  toggleImageSelection(imagePath: string, event: MouseEvent): void {
    event.stopPropagation();
    event.preventDefault();

    const index = this.selectedImages.indexOf(imagePath);

    if (index === -1) {
      // Ajouter à la sélection
      if (event.ctrlKey || event.shiftKey) {
        this.selectedImages = [...this.selectedImages, imagePath];
      } else {
        this.selectedImages = [imagePath];
      }
    } else {
      // Retirer de la sélection
      this.selectedImages = this.selectedImages.filter(path => path !== imagePath);
    }
  }

  clearImageSelection(): void {
    this.selectedImages = [];
  }

  /**
   * Place les images sélectionnées dans les emplacements vides
   */
  async placeSelectedImages(): Promise<void> {
    if (this.selectedImages.length === 0) {
      this.notificationService.showWarning('Aucune image sélectionnée.', 'Information');
      return;
    }

    // Utiliser le service pour placer les images
    const result = await this.editorService.placeImagesInEmptySlots(
      this.customGridSlots,
      this.selectedImages
    );

    // Mise à jour et notification
    this.customGridSlots = result.updatedSlots;

    if (result.imagesPlaced > 0) {
      this.notificationService.showSuccess(`${result.imagesPlaced} image(s) placée(s) dans la grille.`, 'Succès');
      this.clearImageSelection();
    } else {
      this.notificationService.showWarning('Toutes les images sélectionnées sont déjà utilisées.', 'Information');
    }
  }

  /**
   * Gère l'ajout d'une image téléchargée
   */
  onImageUploaded(uploadedImage: Image): void {
    const newImage: ImageInfo = {
      id: uploadedImage.id,
      path: uploadedImage.imageUrl,
      category: uploadedImage.category || 'personnalisees',
      name: uploadedImage.name,
      isStaticResource: uploadedImage.isStaticResource || false
    };

    // Ajouter la catégorie si elle n'existe pas déjà
    if (!this.imageCategories.includes(newImage.category)) {
      this.imageCategories = [...this.imageCategories, newImage.category];
    }

    // Ajouter l'image à la liste temporairement
    this.availableImages = [...this.availableImages, newImage];

    // S'assurer que la catégorie est correctement sélectionnée
    if (this.selectedCategory !== newImage.category && this.selectedCategory !== 'all') {
      this.selectedCategory = newImage.category;
    }

    // Notification
    this.notificationService.showInfo(
      `L'image ${uploadedImage.name} est maintenant disponible dans la catégorie ${newImage.category}.`,
      'Image ajoutée'
    );

    // Rafraîchir la liste des images depuis l'API
    setTimeout(() => this.loadAvailableImages(), 200);
  }

  /**
   * Gestion du mode upload d'images
   */
  toggleImageUpload(): void {
    this.showImageUpload = !this.showImageUpload;

    // Sélectionner automatiquement la catégorie "personnalisees" lors de l'ouverture du formulaire d'upload
    if (this.showImageUpload) {
      this.selectedCategory = 'personnalisees';
    } else {
      // Revenir à "all" (toutes) quand on ferme le formulaire d'upload
      this.selectedCategory = 'all';
      setTimeout(() => this.loadAvailableImages(), 100);
    }

    this.clearImageSelection();
  }

  /**
   * Gère l'ajout d'une nouvelle catégorie
   */
  onCategoryAdded(category: string): void {
    // Vérifier si la catégorie existe déjà
    if (!this.imageCategories.includes(category)) {
      // Ajouter la catégorie à la liste
      this.imageCategories = [...this.imageCategories, category];

      // Rafraîchir la liste complète des catégories depuis l'API
      this.loadAvailableImages();
    }
  }

  // Méthode pour ouvrir le modal avec l'image sélectionnée
  openImageModal(image: any): void {
    this.selectedImage = image;
  }

  // Méthode pour fermer le modal
  closeImageModal(): void {
    this.selectedImage = null;
  }

  /**
   * Active/désactive le mode édition
   */
  toggleEditMode(): void {
    if (!this.selectedGrid || this.selectedGrid.isImmutable) return;

    this.isEditMode = !this.isEditMode;
    if (this.isEditMode) {
      // Sauvegarder l'état original de la grille
      this.originalGridState = JSON.parse(JSON.stringify(this.selectedGrid));
    }
  }

  /**
   * Sauvegarde les modifications de la grille
   */
  async saveGridChanges(): Promise<void> {
    if (!this.selectedGrid || !this.selectedGrid.images) return;

    try {
      const updatedGrid = await firstValueFrom(
        this.gridService.updateGrid(this.selectedGrid.id, {
          ...this.selectedGrid,
          images: this.selectedGrid.images.map((img, index) => ({
            ...img,
            position: index + 1
          }))
        })
      );

      this.notificationService.showSuccess('Modifications enregistrées avec succès');
      this.isEditMode = false;
      this.originalGridState = null;

      // Mettre à jour la liste des grilles
      const gridIndex = this.availableGrids.findIndex(g => g.id === updatedGrid.id);
      if (gridIndex !== -1) {
        this.availableGrids[gridIndex] = updatedGrid;
        this.filterGrids();
      }
    } catch (error) {
      this.notificationService.showError('Erreur lors de l\'enregistrement des modifications');
      console.error('Erreur mise à jour grille:', error);
    }
  }

  /**
   * Annule les modifications et restaure l'état original
   */
  cancelEditing(): void {
    if (this.originalGridState && this.selectedGrid) {
      this.selectedGrid = JSON.parse(JSON.stringify(this.originalGridState));
      this.originalGridState = null;
    }
    this.isEditMode = false;
  }

  /**
   * Ouvre le gestionnaire de grilles en mode création
   */
  openGridManager(): void {
    this.showCreateGridForm = true;
    // Réinitialiser la grille avec la taille par défaut
    this.initCustomGridSlots(GRID_CONFIG.DEFAULT_SIZE);
    // Réinitialiser les champs du formulaire
    setTimeout(() => {
      if (this.gridNameInput) {
        this.gridNameInput.nativeElement.value = '';
      }
      if (this.gridDescInput) {
        this.gridDescInput.nativeElement.value = '';
      }
      const gridSizeInput = document.getElementById('gridSize') as HTMLInputElement;
      if (gridSizeInput) {
        gridSizeInput.value = GRID_CONFIG.DEFAULT_SIZE.toString();
      }
    }, 100);
  }

  /**
   * Redirige vers la modification d'une grille existante
   */
  editGrid(grid: GameGrid): void {
    if (!grid) return;

    // Stocker les informations de la grille dans le localStorage
    localStorage.setItem('editingGrid', JSON.stringify(grid));

    // Activer le formulaire de création
    this.showCreateGridForm = true;
    this.isEditMode = true;

    // Initialiser les slots avec les images de la grille
    const gridSize = grid.numElements || (grid.images ? grid.images.length : GRID_CONFIG.DEFAULT_SIZE);
    this.initCustomGridSlots(gridSize);

    // Préremplir les champs du formulaire
    setTimeout(() => {
      if (this.gridNameInput) {
        this.gridNameInput.nativeElement.value = grid.name;
      }
      if (this.gridDescInput) {
        this.gridDescInput.nativeElement.value = grid.description || '';
      }
      const gridSizeInput = document.getElementById('gridSize') as HTMLInputElement;
      if (gridSizeInput) {
        gridSizeInput.value = gridSize.toString();
      }
    }, 100);

    // Initialiser les slots avec les images existantes
    if (grid.images && Array.isArray(grid.images)) {
      grid.images.forEach((image: Image, index: number) => {
        if (this.customGridSlots[index]) {
          this.customGridSlots[index].imageId = image.id;
          this.customGridSlots[index].imagePath = image.imageUrl;
          this.customGridSlots[index].category = image.category;
          this.customGridSlots[index].name = image.name;
        }
      });
    }
  }
}
