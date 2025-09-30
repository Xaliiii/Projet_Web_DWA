import { Game, GameResponse, GameGrid } from '../models/game.model';

/**
 * Classe utilitaire pour les fonctions de mapping entre les réponses API et les modèles locaux
 */
export class MapperUtils {
  /**
   * Convertit une réponse d'API de jeu en objet Game local
   * @param response Réponse de l'API
   * @returns Objet Game formaté
   */
  static mapResponseToGame(response: any): Game {
    if (!response) return {} as Game;

    // Traitement de la date avec notre nouvelle méthode
    const creationDate = this.parseDate(response.creationDate);

    return {
      id: response.id,
      name: response.name,
      numRounds: response.numRounds || response.num_rounds,
      numTurns: response.numTurns || response.num_turns,
      gridId: response.gridId || response.grid_id,
      gridName: response.gridName || response.grid_name,
      isPrivate: response.isPrivate || response.is_private || false,
      allowSpectators: response.allowSpectators || true,
      creatorUsername: response.creatorUsername || response.creator_username,
      creationDate: creationDate,
      players: response.players || [],
      status: response.status || 'WAITING'
    };
  }

  /**
   * Normalise les propriétés d'une grille de jeu (sans traiter les images)
   */
  static normalizeGrid(grid: any): GameGrid {
    if (!grid) return {} as GameGrid;

    // Normaliser les propriétés de base
    return {
      id: grid.id || 0,
      name: grid.name || 'Grille sans nom',
      description: grid.description || '',
      numElements: grid.numElements || 24,
      category: grid.category || 'custom',
      isCustom: grid.isCustom === undefined ? true : grid.isCustom,
      isImmutable: grid.isImmutable || false,
      creatorUsername: grid.creatorUsername || '',
      images: grid.images || []
    };
  }

  /**
   * Normalise un jeu pour l'affichage
   */
  static normalizeGame(game: any): any {
    if (!game) return null;

    // Traitement de la date avec notre nouvelle méthode
    const creationDate = this.parseDate(game.creationDate);

    return {
      id: game.id,
      name: game.name,
      numRounds: game.numRounds,
      numTurns: game.numTurns,
      gridId: game.gridId,
      gridName: game.gridName,
      isPrivate: game.isPrivate,
      allowSpectators: game.allowSpectators || true,
      creatorUsername: game.creatorUsername,
      creationDate: creationDate,
      players: game.players,
      status: game.status
    };
  }

  /**
   * Parse une date dans différents formats possibles
   * @param dateInput Date brute à parser
   * @returns Date valide ou undefined
   */
  static parseDate(dateInput: any): Date | undefined {
    if (!dateInput) {
      console.log('[MapperUtils] Date d\'entrée null ou undefined');
      return undefined;
    }

    console.log('[MapperUtils] Tentative de parse de date:', dateInput, 'type:', typeof dateInput);
    
    try {
      // Si c'est un objet avec une structure LocalDateTime Java
      if (typeof dateInput === 'object' && !Array.isArray(dateInput) && dateInput !== null) {
        if (dateInput instanceof Date) {
          return dateInput;
        }
        
        // Format LocalDateTime de Java
        if (dateInput.year !== undefined && dateInput.monthValue !== undefined && dateInput.dayOfMonth !== undefined) {
          const year = dateInput.year;
          const month = dateInput.monthValue - 1; // Mois commence à 0 en JS
          const day = dateInput.dayOfMonth;
          const hour = dateInput.hour || 0;
          const minute = dateInput.minute || 0;
          
          const date = new Date(year, month, day, hour, minute);
          console.log('[MapperUtils] Date convertie depuis LocalDateTime Java:', date);
          return date;
        }
      }
      
      // Si c'est un tableau (format Java LocalDateTime serialisé)
      if (Array.isArray(dateInput)) {
        if (dateInput.length >= 3) {
          const year = dateInput[0];
          const month = dateInput[1] - 1; // Soustraire 1 car les mois JS commencent à 0
          const day = dateInput[2];
          const hour = dateInput.length > 3 ? dateInput[3] : 0;
          const minute = dateInput.length > 4 ? dateInput[4] : 0;
          
          const date = new Date(year, month, day, hour, minute);
          console.log('[MapperUtils] Date convertie depuis tableau:', date);
          return date;
        }
      }
      
      // Si c'est une chaîne ou un nombre, essayer de convertir directement
      const date = new Date(dateInput);
      if (!isNaN(date.getTime())) {
        console.log('[MapperUtils] Date convertie directement:', date);
        return date;
      }
      
      console.warn('[MapperUtils] Format de date non reconnu:', dateInput);
      return undefined;
    } catch (error) {
      console.error('[MapperUtils] Erreur de parsing de date:', error, 'Date originale:', dateInput);
      return undefined;
    }
  }
} 