import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, map, catchError, firstValueFrom, forkJoin, switchMap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { GameGrid, Image, GridType, GridSlot, ImageInfo, ImagePlacementResult, GridTypeConfig } from '../../models/game.model';
import { GRID_CONFIG } from '../../config/grid.config';
import { ImagePathService } from '../image-path.service';
import { GridService } from '../grid.service';

@Injectable({
  providedIn: 'root'
})
export class GridEditorService {
  private apiUrl = `${environment.apiUrl}`;
  private imageApiUrl = `${this.apiUrl}/images`;

  // Configuration des types de grilles
  private gridTypeConfig: Record<GridType, GridTypeConfig> = {
    [GridType.SPORT]: { category: 'sport' },
    [GridType.ESPORT]: { category: 'esport' },
    [GridType.NINTENDO]: { category: 'nintendo' },
    [GridType.CUSTOM]: { category: 'custom' }
  };

  constructor(
    private http: HttpClient,
    private imagePathService: ImagePathService,
    private gridService: GridService
  ) { }

  /**
   * Initialise les emplacements pour la grille personnalisée
   */
  initCustomGridSlots(size: number = GRID_CONFIG.DEFAULT_SIZE): GridSlot[] {
    size = this.validateGridSize(size);
    return Array(size).fill(null).map((_, i) => ({ id: i }));
  }

  /**
   * Valide et normalise la taille de la grille
   */
  validateGridSize(size: number): number {
    if (size < GRID_CONFIG.MIN_SIZE) return GRID_CONFIG.MIN_SIZE;
    if (size > GRID_CONFIG.MAX_SIZE) return GRID_CONFIG.MAX_SIZE;
    return size;
  }

  /**
   * Détermine le type de grille en fonction de la catégorie
   */
  determineGridType(category: string): GridType {
    const lowercaseCategory = category.toLowerCase();

    switch (lowercaseCategory) {
      case 'sport': return GridType.SPORT;
      case 'esport': return GridType.ESPORT;
      case 'nintendo': return GridType.NINTENDO;
      default: return GridType.CUSTOM;
    }
  }

  /**
   * Récupère la configuration pour un type de grille
   */
  getConfigForGridType(gridType: GridType): GridTypeConfig | undefined {
    return gridType !== GridType.CUSTOM ? this.gridTypeConfig[gridType] : undefined;
  }

  /**
   * Récupère les noms des personnages pour une catégorie
   */
  async getCharacterNamesForCategory(category: string): Promise<string[]> {
    // Pour les catégories personnalisees, retourner un tableau vide
    if (category === 'custom' || category === 'personnalisees') {
      return [];
    }

    try {
      const images = await firstValueFrom(this.getImagesForCategory(category));
      return images.map(image => this.formatNameFromFileName(image.path.split('/').pop() || ''));
    } catch (error) {
      return [];
    }
  }

  /**
   * Formate un nom à partir d'un nom de fichier
   */
  private formatNameFromFileName(fileName: string): string {
    // Enlever l'extension
    const nameWithoutExt = fileName.split('.')[0] || '';
    // Remplacer les underscores par des espaces
    return nameWithoutExt.replace(/_/g, ' ');
  }

  /**
   * Récupère les images pour une catégorie
   */
  getImagesForCategory(category: string): Observable<ImageInfo[]> {
    return this.getImagesFromApi(category);
  }

  /**
   * Génère les images pour une grille d'après sa catégorie et configuration
   */
  generateImagesForGrid(category: string, config: GridTypeConfig): Observable<Image[]> {
    return this.getImagesForCategory(config.category).pipe(
      map(images => images.map(img => ({
        id: img.id || 0,
        name: img.name,
        imageUrl: img.path,
        category: config.category
      })))
    );
  }

  /**
   * Place plusieurs images dans les slots à partir d'un slot de départ
   */
  async placeMultipleImagesInSlots(slots: GridSlot[], imagePaths: string[], startSlotId: number): Promise<ImagePlacementResult> {
    // Trouver tous les slots vides disponibles à partir du slot ciblé
    const startSlotIndex = slots.findIndex(slot => slot.id === startSlotId);
    if (startSlotIndex === -1) return { updatedSlots: slots, imagesPlaced: 0 };

    // Obtenir tous les slots vides (d'abord ceux après le point de départ, puis ceux avant si besoin)
    const slotsAfter = slots
      .slice(startSlotIndex)
      .filter(slot => !slot.imagePath)
      .map(slot => slot.id);

    const slotsBefore = slots
      .slice(0, startSlotIndex)
      .filter(slot => !slot.imagePath)
      .map(slot => slot.id);

    const availableSlots = [...slotsAfter, ...slotsBefore].slice(0, imagePaths.length);

    // Placer les images disponibles
    let imagesPlaced = 0;
    let updatedSlots = [...slots];

    for (const [index, imagePath] of imagePaths.entries()) {
      if (index < availableSlots.length && !this.isImageAlreadyUsed(updatedSlots, imagePath)) {
        const slotId = availableSlots[index];
        updatedSlots = await this.assignImageToSlot(updatedSlots, slotId, imagePath);
        imagesPlaced++;
      }
    }

    return { updatedSlots, imagesPlaced };
  }

  /**
   * Place des images dans les premiers emplacements vides disponibles
   */
  async placeImagesInEmptySlots(slots: GridSlot[], imagePaths: string[]): Promise<ImagePlacementResult> {
    // Trouver les emplacements vides
    const emptySlots = slots
      .filter(slot => !slot.imagePath)
      .sort((a, b) => a.id - b.id);

    if (emptySlots.length === 0) {
      return { updatedSlots: slots, imagesPlaced: 0 };
    }

    // Placer les images dans les emplacements vides
    let updatedSlots = [...slots];
    let imagesPlaced = 0;

    for (const [index, imagePath] of imagePaths.slice(0, emptySlots.length).entries()) {
      if (!this.isImageAlreadyUsed(updatedSlots, imagePath)) {
        const slotId = emptySlots[index].id;
        updatedSlots = await this.assignImageToSlot(updatedSlots, slotId, imagePath);
        imagesPlaced++;
      }
    }

    return { updatedSlots, imagesPlaced };
  }

  /**
   * Charge toutes les images disponibles pour les grilles personnalisées
   */
  loadAvailableImages(): Observable<{ images: ImageInfo[], categories: string[] }> {
    return this.gridService.getAllCategories().pipe(
      switchMap(categories => {
        const defaultCategories = categories.filter(cat => ['sport', 'esport', 'nintendo'].includes(cat));
        const imageObservables = defaultCategories.map(cat => this.getImagesForCategory(cat));

        return forkJoin(imageObservables).pipe(
          map(results => {
            const defaultImages = results.flat();
            return {
              images: defaultImages,
              categories: ['all', ...categories] // Ajouter 'all' en première position
            };
          }),
          catchError(() => of({
            images: [],
            categories: ['all', ...categories]
          }))
        );
      }),
      catchError(() => of({
        images: [],
        categories: ['all']
      }))
    );
  }

  /**
   * Récupère les images pour une catégorie spécifique depuis l'API
   */
  getImagesFromApi(category: string): Observable<ImageInfo[]> {
    return this.http.get<any>(`${this.imageApiUrl}/category/${category}`).pipe(
      map(response => {
        const images = response.images || [];

        return images.map((img: any) => ({
          id: img.id,
          path: this.imagePathService.normalizePath(img.imageUrl),
          category: img.category,
          name: img.name,
          isStaticResource: img.isStaticResource
        }));
      })
    );
  }

  /**
   * Filtre les images par catégorie
   */
  filterImagesByCategory(images: ImageInfo[], category: string): ImageInfo[] {
    return category === 'all'
      ? images
      : images.filter(img => img.category === category);
  }

  /**
   * Vérifie si une image est déjà utilisée dans la grille
   */
  isImageAlreadyUsed(slots: GridSlot[], imagePath: string): boolean {
    // Nettoyer les marqueurs spéciaux pour la comparaison
    const cleanPath = imagePath.replace('#uploaded', '');

    // Vérifier si l'image existe déjà dans un slot
    return slots.some(slot => {
      if (!slot.imagePath) return false;

      // Nettoyer le chemin du slot pour la comparaison
      const cleanSlotPath = slot.imagePath.replace('#uploaded', '');

      // Si c'est un chemin d'image personnalisée, comparer les noms de fichiers
      if (cleanPath.includes('/images/personnalisees/') && cleanSlotPath.includes('/images/personnalisees/')) {
        const fileName1 = cleanPath.split('/').pop();
        const fileName2 = cleanSlotPath.split('/').pop();
        return fileName1 === fileName2;
      }

      // Pour les autres images, comparer les chemins normalisés
      const normalizedPath = this.imagePathService.normalizePath(cleanPath);
      const normalizedSlotPath = this.imagePathService.normalizePath(cleanSlotPath);
      return normalizedPath === normalizedSlotPath;
    });
  }

  /**
   * Assigne une image à un slot spécifique
   */
  async assignImageToSlot(slots: GridSlot[], slotId: number, imagePath: string, imageId?: number): Promise<GridSlot[]> {
    const updatedSlots = [...slots];
    const slotIndex = updatedSlots.findIndex(slot => slot.id === slotId);

    if (slotIndex === -1) return updatedSlots;

    // Normaliser le chemin de l'image
    const normalizedPath = this.imagePathService.normalizePath(imagePath);
    const isCustomImage = normalizedPath.includes('/api/images/personnalisees/');

    // Extraire les informations de l'image
    const category = isCustomImage ? 'personnalisees' : this.getCategoryFromPath(normalizedPath);
    const name = this.extractNameFromPath(normalizedPath, category);

    // Mettre à jour le slot
    updatedSlots[slotIndex] = {
      ...updatedSlots[slotIndex],
      imagePath: normalizedPath,
      imageId: imageId,
      category: category,
      name: name,
      isStaticResource: !isCustomImage
    };

    return updatedSlots;
  }

  /**
   * Détermine la catégorie d'une image à partir de son chemin
   */
  private getCategoryFromPath(path: string): string {
    // Catégories standards
    if (path.includes('/sport/')) return 'sport';
    if (path.includes('/esport/')) return 'esport';
    if (path.includes('/nintendo/')) return 'nintendo';

    // Détection des catégories personnalisées
    const categoryMatch = path.match(/\/images\/personnalisees\/([^\/]+)\//);
    if (categoryMatch && categoryMatch[1]) {
      return categoryMatch[1];
    }

    // Pour les images personnalisées
    if (path.includes('/images/personnalisees/')) {
      return 'personnalisees';
    }

    return 'personnalisees';
  }

  /**
   * Extrait le nom du fichier à partir du chemin d'image et de la catégorie
   */
  private extractNameFromPath(imagePath: string, category: string = 'personnalisees'): string {
    if (!imagePath) return '';

    // Extraire le nom du fichier
    const fileName = imagePath.split('/').pop() || '';
    const fileNameWithoutExt = fileName.split('.')[0] || '';

    // Pour les images personnalisées ou si le chemin contient des underscores, utiliser directement le format
    if (category === 'custom' || category === 'personnalisees' || fileNameWithoutExt.includes('_')) {
      return fileNameWithoutExt.replace(/_/g, ' ');
    }

    // Pour les autres cas, simplement retourner le nom du fichier sans extension
    return fileNameWithoutExt;
  }

  /**
   * Retire une image d'un emplacement spécifique
   */
  removeImageFromSlot(slots: GridSlot[], slotIndex: number): GridSlot[] {
    const updatedSlots = [...slots];

    if (updatedSlots[slotIndex]) {
      updatedSlots[slotIndex] = {
        ...updatedSlots[slotIndex],
        imagePath: undefined,
        name: undefined,
        category: undefined,
        imageId: undefined
      };
    }

    return updatedSlots;
  }

  /**
   * Valide que la grille personnalisée a suffisamment d'images
   */
  validateCustomGrid(slots: GridSlot[], minSize: number = GRID_CONFIG.MIN_IMAGES_REQUIRED): boolean {
    const filledSlots = slots.filter(slot => slot.imagePath);
    return filledSlots.length >= minSize;
  }

  /**
   * Prépare les données de la grille pour l'enregistrement
   */
  prepareGridData(slots: GridSlot[], gridName: string, gridDescription: string, isImmutable: boolean): any {
    // Extraire les images valides avec leurs attributs
    const validImages = slots
      .filter(slot => slot.imagePath) // Inclure uniquement les slots avec image
      .map(slot => {
        // Normaliser le chemin d'image pour garantir une URL valide
        const cleanImagePath = slot.imagePath?.replace('#uploaded', '') || '';
        const imageUrl = this.imagePathService.normalizePath(cleanImagePath);

        // Pour les images personnalisees, on garde le chemin /api/images/personnalisees/...
        const isCustomImage = imageUrl.includes('/api/images/personnalisees/');
        const category = isCustomImage ? 'personnalisees' : (slot.category || this.getCategoryFromPath(imageUrl));
        const name = slot.name || this.extractNameFromPath(imageUrl, category);

        return {
          id: slot.imageId, // Utiliser l'ID déjà enregistré
          name: name,
          imageUrl: imageUrl,
          category: category,
          isStaticResource: !isCustomImage
        };
      });

    // Créer l'objet de données de grille
    return {
      name: gridName,
      description: gridDescription || 'Grille personnalisee',
      category: 'personnalisees',
      isCustom: true,
      isImmutable: isImmutable,
      size: slots.length,
      numElements: validImages.length,
      images: validImages
    };
  }

  /**
   * Ajuste le nombre d'emplacements dans la grille personnalisée
   */
  adjustGridSize(slots: GridSlot[], newSize: number): GridSlot[] {
    // Valider la taille
    newSize = this.validateGridSize(newSize);
    if (newSize > 30) newSize = 30; // Maximum 30 personnages (au lieu de 36)

    // Si la nouvelle taille est la même, ne rien faire
    if (newSize === slots.length) {
      return slots;
    }

    // Si on réduit la taille
    if (newSize < slots.length) {
      return slots.slice(0, newSize);
    }

    // Si on augmente la taille
    const additionalSlots = Array(newSize - slots.length)
      .fill(null)
      .map((_, i) => ({ id: slots.length + i }));

    return [...slots, ...additionalSlots];
  }

  /**
   * Détermine la classe CSS à utiliser en fonction de la taille
   */
  getSizeClass(size: number): string {
    if (size <= 12) return 'size-12';
    if (size <= 16) return 'size-16';
    if (size <= 20) return 'size-20';
    if (size <= 24) return 'size-24';
    if (size <= 30) return 'size-30';
    return 'size-36';
  }
} 