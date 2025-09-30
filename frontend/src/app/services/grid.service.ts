import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError, of } from 'rxjs';
import { catchError, map, tap, switchMap } from 'rxjs/operators';
import { GridListResponse, GameGrid, Image, ImageListResponse } from '../models/game.model';
import { environment } from '../../environments/environment';
import { NotificationService } from './notification.service';
import { MapperUtils } from '../utils/mapper.utils';
import { ImagePathService } from './image-path.service';
import { AuthService } from './auth.service';

const httpOptions = {
  headers: new HttpHeaders({ 'Content-Type': 'application/json' }),
  withCredentials: true
};

@Injectable({
  providedIn: 'root'
})
export class GridService {
  private apiUrl = `${environment.apiUrl}/grids`;
  private imageApiUrl = `${environment.apiUrl}/images`;

  constructor(
    private http: HttpClient,
    private notificationService: NotificationService,
    private imagePathService: ImagePathService,
    private authService: AuthService
  ) { }

  /**
   * Récupère toutes les grilles disponibles (prédéfinies et personnalisées)
   */
  getAvailableGrids(): Observable<GameGrid[]> {
    // Récupérer l'ID de l'utilisateur connecté
    const currentUser = this.authService.currentUserValue;
    const userId = currentUser ? currentUser.id : null;
    const endpoint = userId ? `${this.apiUrl}?creatorId=${userId}` : this.apiUrl;

    return this.http.get<GridListResponse>(endpoint, httpOptions).pipe(
      map(response => {
        // Vérifier que la réponse contient des grilles
        if (response && response.grids && Array.isArray(response.grids)) {
          // Normaliser chaque grille pour éviter les problèmes de mappage
          return response.grids.map(grid => {
            // Déterminer la catégorie si elle n'est pas spécifiée
            if (!grid.category) {
              grid.category = this.determineGridCategory(grid);
            }

            // Utiliser MapperUtils pour normaliser la structure de la grille
            const normalizedGrid = MapperUtils.normalizeGrid(grid);

            // Normaliser les images si présentes
            if (normalizedGrid.images && Array.isArray(normalizedGrid.images)) {
              normalizedGrid.images = this.imagePathService.normalizeImagePaths(normalizedGrid.images);
            }

            return normalizedGrid;
          });
        }
        return [];
      }),
      catchError(error => {
        this.notificationService.showError('Impossible de récupérer les grilles', 'Erreur');

        // En cas d'erreur, essayer d'initialiser les grilles par défaut
        if (error.status === 500) {
          return this.requestDefaultGridsInitialization();
        }

        return throwError(() => new Error('Échec de la récupération des grilles'));
      })
    );
  }

  /**
   * Récupère une grille par son ID et ses images associées
   */
  getGridById(gridId: number): Observable<GameGrid> {
    return this.http.get<GameGrid>(`${this.apiUrl}/${gridId}`, httpOptions).pipe(
      switchMap(grid => {
        // Récupérer les images de la grille
        return this.getImagesForGrid(gridId).pipe(
          map(images => {
            grid.images = images;
            return grid;
          })
        );
      }),
      catchError(() => {
        this.notificationService.showError('Impossible de récupérer la grille', 'Erreur');
        return throwError(() => new Error('Échec de la récupération de la grille'));
      })
    );
  }

  /**
   * Détermine la catégorie de grille en fonction des caractéristiques
   */
  determineGridCategory(grid: any): string {
    if (!grid) return 'custom';

    // Si la grille a déjà une catégorie définie, la retourner
    if (grid.category && grid.category.length > 0) {
      return grid.category;
    }

    // Convertir en minuscules pour faciliter la recherche
    const name = (grid.name || '').toLowerCase();
    const description = (grid.description || '').toLowerCase();

    // Déterminer la catégorie en fonction du nom ou de la description
    if (name.includes('sport') || description.includes('sportif') || description.includes('sport')) {
      return 'sport';
    } else if (name.includes('esport') || description.includes('jeux video') ||
      description.includes('jeu video') || description.includes('gaming')) {
      return 'esport';
    } else if (name.includes('nintendo') || description.includes('nintendo') ||
      description.includes('mario') || description.includes('zelda')) {
      return 'nintendo';
    }

    // Par défaut, c'est une grille personnalisée
    return 'custom';
  }

  /**
   * Demande au backend d'initialiser les grilles par défaut
   */
  requestDefaultGridsInitialization(): Observable<GameGrid[]> {
    return this.http.post<any>(`${this.apiUrl}/initialize-default`, {}, httpOptions).pipe(
      switchMap(() => this.getAvailableGrids()),
      catchError(() => {
        this.notificationService.showError('Impossible d\'initialiser les grilles', 'Erreur');
        return throwError(() => new Error('Échec de l\'initialisation des grilles'));
      })
    );
  }

  /**
   * Crée une grille personnalisée
   */
  createCustomGrid(gridData: any): Observable<GameGrid> {
    // Préparer les données pour la création de la grille
    const creationData: any = {
      name: gridData.name,
      description: gridData.description,
      category: gridData.category || 'custom',
      numElements: gridData.numElements || 24,
      isCustom: true,
      isImmutable: gridData.isImmutable || false,
      imageIds: [], // Sera rempli ci-dessous
      imageUrls: [], // URLs des images
      imageCategories: [], // catégories des images
      imageNames: [] // noms des images
    };

    // Extraire les IDs des images valides
    if (gridData.images && Array.isArray(gridData.images)) {
      gridData.images.forEach((img: any) => {
        // S'assurer que les chemins d'images sont normalisés
        if (img.imageUrl && img.imageUrl.includes('/images/personnalisees/')) {
          img.imageUrl = this.imagePathService.normalizePath(img.imageUrl);
        }

        // Ajouter l'ID uniquement si présent, sinon null pour garder la synchronisation avec les autres tableaux
        creationData.imageIds.push(img.id || null);

        // Toujours ajouter l'URL, la catégorie et le nom, qu'il y ait un ID ou non
        creationData.imageUrls.push(img.imageUrl || '');
        creationData.imageCategories.push(img.category || 'custom');
        creationData.imageNames.push(img.name || '');
      });
    }

    return this.http.post<GameGrid>(`${this.apiUrl}/create`, creationData, httpOptions).pipe(
      catchError(error => {
        let errorMessage = 'Erreur lors de la création de la grille';

        if (error.status === 401) {
          errorMessage = 'Veuillez vous authentifier pour créer une grille';
        } else if (error.status === 400) {
          errorMessage = 'Données invalides pour la création de la grille';
        } else if (error.error && error.error.message) {
          errorMessage = error.error.message;
        }

        this.notificationService.showError(errorMessage, 'Erreur');
        return throwError(() => new Error(`Échec de la création de la grille: ${errorMessage}`));
      })
    );
  }

  /**
   * Supprime une grille personnalisée (Pas encore implémenté dans le frontend)
   */
  deleteCustomGrid(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`, httpOptions).pipe(
      catchError(() => {
        this.notificationService.showError('Impossible de supprimer la grille', 'Erreur');
        return throwError(() => new Error('Échec de la suppression de la grille'));
      })
    );
  }

  /**
   * Récupère les images pour une grille donnée
   */
  getImagesForGrid(gridId: number): Observable<Image[]> {
    return this.http.get<ImageListResponse>(`${this.imageApiUrl}/grid/${gridId}`, httpOptions).pipe(
      map(response => {
        if (response && response.images) {
          // Normaliser les chemins des images avec le service centralisé
          return response.images.map(img => {
            const normalizedImg = { ...img };
            // Normaliser les chemins des images avec le service centralisé
            if (normalizedImg.imageUrl) {
              normalizedImg.imageUrl = this.imagePathService.normalizePath(normalizedImg.imageUrl);
            }
            return normalizedImg;
          });
        }
        return [];
      }),
      catchError(() => of([]))  // Retourner un tableau vide au lieu de lever une erreur
    );
  }

  /**
   * Récupère les images par catégorie
   */
  getImagesByCategory(category: string): Observable<Image[]> {
    // Récupérer l'ID de l'utilisateur connecté
    const currentUser = this.authService.currentUserValue;
    const userId = currentUser ? currentUser.id : null;

    // Ajuster l'URL en fonction de la catégorie et du créateur
    let url = `${this.imageApiUrl}/category/${category}`;
    if (category === 'personnalisees' && userId) {
      url += `?creatorId=${userId}`;
    }

    return this.http.get<ImageListResponse>(url, httpOptions).pipe(
      map(response => {
        if (response && response.images) {
          // Normaliser les chemins des images avec le service centralisé
          return response.images.map(img => {
            const normalizedImg = { ...img };
            if (normalizedImg.imageUrl) {
              normalizedImg.imageUrl = this.imagePathService.normalizePath(normalizedImg.imageUrl);
            }
            return normalizedImg;
          });
        }
        return [];
      }),
      catchError(() => [])
    );
  }

  /**
   * Télécharge une image pour une grille
   */
  uploadGridImage(file: File, name: string, category: string, position?: number): Observable<Image> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('name', name);
    formData.append('category', category);
    formData.append('createSubfolder', 'true'); // Indique au serveur de créer un sous-dossier pour la catégorie

    if (position !== undefined) {
      formData.append('position', position.toString());
    }

    return this.http.post<Image>(`${this.imageApiUrl}/upload`, formData, {
      withCredentials: true
    }).pipe(
      catchError(error => throwError(() => error))
    );
  }

  /**
   * Récupère toutes les catégories disponibles
   */
  getAllCategories(): Observable<string[]> {
    // Récupérer l'ID de l'utilisateur connecté pour les catégories personnalisées
    const currentUser = this.authService.currentUserValue;
    const userId = currentUser ? currentUser.id : null;
    const endpoint = userId ? `${this.imageApiUrl}/categories?creatorId=${userId}` : `${this.imageApiUrl}/categories`;

    return this.http.get<any>(endpoint, httpOptions).pipe(
      map(response => {
        if (response && response.categories) {
          return response.categories;
        }
        return ['sport', 'esport', 'nintendo', 'personnalisees']; // Catégories par défaut
      }),
      catchError(() => {
        return of(['sport', 'esport', 'nintendo', 'personnalisees']); // Renvoyer les catégories par défaut en cas d'erreur
      })
    );
  }

  /**
   * Crée une nouvelle catégorie
   */
  createCategory(categoryName: string): Observable<any> {
    return this.http.post<any>(`${this.imageApiUrl}/categories`, { name: categoryName }, httpOptions).pipe(
      catchError(error => {
        let errorMessage = 'Impossible de créer la catégorie';

        if (error.status === 409) {
          errorMessage = 'Cette catégorie existe déjà';
        } else if (error.error && error.error.message) {
          errorMessage = error.error.message;
        }

        this.notificationService.showError(errorMessage, 'Erreur');
        return throwError(() => new Error(errorMessage));
      })
    );
  }

  /**
   * Met à jour une grille existante
   */
  updateGrid(gridId: number, gridData: any): Observable<GameGrid> {
    return this.http.put<GameGrid>(`${this.apiUrl}/${gridId}`, gridData).pipe(
      map(response => {
        // Normaliser les chemins d'images si nécessaire
        if (response.images) {
          response.images = response.images.map(img => ({
            ...img,
            imageUrl: this.imagePathService.normalizePath(img.imageUrl)
          }));
        }
        return response;
      })
    );
  }
} 