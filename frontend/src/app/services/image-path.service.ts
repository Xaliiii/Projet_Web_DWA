import { Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import { Image } from '../models/game.model';

/**
 * Service centralisé pour la gestion des chemins d'images
 */
@Injectable({
  providedIn: 'root'
})
export class ImagePathService {
  private apiUrl = environment.apiUrl;
  private customImagesUrl = `${this.apiUrl}/images/personnalisees`;
  private defaultImagesUrl = `${this.apiUrl}/images/default`;

  constructor() { }

  /**
   * Normalise le chemin d'une image pour utiliser le format standard ${environment.apiUrl}/images/...
   */
  normalizePath(path: string): string {
    if (!path) return '';

    // Si c'est déjà une URL complète externe, la retourner telle quelle
    if (path.startsWith('http://') || path.startsWith('https://')) {
      return path;
    }

    // Si l'URL est déjà au format complet avec apiUrl, la retourner telle quelle
    if (path.startsWith(this.apiUrl)) {
      return path;
    }

    // Si le chemin commence par /api/images, remplacer /api par apiUrl
    if (path.startsWith('/api/images')) {
      return path.replace('/api', this.apiUrl);
    }

    // Si le chemin commence par /images, ajouter apiUrl
    if (path.startsWith('/images/')) {
      return `${this.apiUrl}${path}`;
    }

    // Si le chemin commence juste par images/, ajouter apiUrl et le slash
    if (path.startsWith('images/')) {
      return `${this.apiUrl}/${path}`;
    }

    return path;
  }

  /**
   * Détermine si une image est une ressource par défaut ou personnalisée
   */
  isStaticResource(image: Image | { imageUrl: string, category?: string, isStaticResource?: boolean }): boolean {
    // Si l'information est explicitement fournie dans l'objet, l'utiliser
    if ('isStaticResource' in image && image.isStaticResource !== undefined) {
      return image.isStaticResource;
    }

    const imageUrl = image.imageUrl || '';
    const category = image.category?.toLowerCase() || '';

    // Les images dans /images/personnalisees/ sont des images personnalisées
    if (imageUrl.includes('/images/personnalisees/')) {
      return false;
    }

    // Les images dans /images/default/ ou des catégories standards sont des ressources par défaut
    return imageUrl.includes('/images/default/') || ['sport', 'esport', 'nintendo'].includes(category);
  }

  /**
   * Normalise les chemins d'images pour une liste d'images
   */
  normalizeImagePaths(images: Image[]): Image[] {
    if (!images) return [];

    return images.map(img => ({
      ...img,
      imageUrl: this.normalizePath(img.imageUrl)
    }));
  }

  /**
   * Gère les erreurs de chargement d'images
   */
  handleImageError(event: any, category?: string): void {
    const img = event.target;
    img.classList.add('image-error');

    // Ajouter un badge d'erreur si pas déjà présent
    if (!img.parentElement?.querySelector('.error-badge')) {
      const badge = document.createElement('div');
      badge.className = 'error-badge';
      badge.title = 'Erreur de chargement';
      img.parentElement?.appendChild(badge);
    }
  }
} 