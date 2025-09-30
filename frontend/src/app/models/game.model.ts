/**
 * Énumération des types de grilles disponibles
 */
export enum GridType {
  SPORT = 'sport',
  ESPORT = 'esport',
  NINTENDO = 'nintendo',
  CUSTOM = 'custom'
}

/**
 * Interface représentant une image dans le jeu
 */
export interface Image {
  id: number;
  name: string;
  path?: string;
  imageUrl: string;
  category: string;
  position?: number;
  attributes?: string; // JSON des attributs
  isStaticResource?: boolean; // Indique si l'image est une ressource statique (par défaut) ou téléchargée
  selected?: boolean;
  guessed?: boolean;
}

/**
 * Interface représentant une grille de jeu disponible
 */
export interface GameGrid {
  id: number;
  name: string;
  description: string;
  numElements: number; // Nombre d'éléments dans la grille
  category: string;
  isCustom: boolean;  // Maintenant obligatoire, pas optionnel
  isImmutable?: boolean;
  creatorUsername?: string;
  images?: Image[];
}

/**
 * Modèle pour la création d'une partie
 */
export interface GameCreation {
  name: string;
  rounds: number;
  turns: number;
  gridId: number;
  isPrivate: boolean;
  gamePassword?: string;
  allowSpectators: boolean;
}

/**
 * Modèle pour une partie
 */
export interface Game {
  id?: number;
  name: string;
  numRounds: number;
  numTurns: number;
  gridId: number;
  gridName?: string;
  isPrivate: boolean;
  allowSpectators: boolean;
  creatorUsername?: string;
  creationDate?: any; // Accepte tous les formats de date
  players?: string[];
  status?: 'WAITING' | 'IN_PROGRESS' | 'FINISHED';
  grid?: GameGrid;
}

/**
 * Réponse de l'API pour une opération sur une partie
 */
export interface GameResponse {
  id: number;
  name: string;
  numRounds: number;
  numTurns: number;
  gridId: number;
  gridName: string;
  isPrivate: boolean;
  allowSpectators: boolean;
  creatorUsername: string;
  creationDate: any; // Accepte tous les formats de date
  players: string[];
  status: 'WAITING' | 'IN_PROGRESS' | 'FINISHED';

  // Propriétés supplémentaires pour l'affichage dans la salle d'attente
  title?: string; // Titre alternatif pour l'affichage
  description?: string; // Description du jeu
  createdAt?: any; // Date de création au format compatible avec le pipe date
}

/**
 * Réponse de l'API pour une liste de parties
 */
export interface GamesListResponse {
  success: boolean;
  message: string;
  games: GameResponse[];
  total: number;
}

/**
 * Réponse de l'API pour une liste de grilles
 */
export interface GridListResponse {
  success: boolean;
  message: string;
  grids: GameGrid[];
}

/**
 * Réponse de l'API pour une liste d'images
 */
export interface ImageListResponse {
  success: boolean;
  message: string;
  images: Image[];
  total: number;
}

/**
 * Interface représentant un emplacement dans une grille personnalisée
 */
export interface GridSlot {
  id: number;
  imagePath?: string;
  name?: string;
  category?: string;
  imageId?: number;
  isStaticResource?: boolean;
}

/**
 * Interface pour les informations d'une image
 */
export interface ImageInfo {
  id?: number;
  path: string;
  category: string;
  name: string;
  isStaticResource?: boolean;
}

/**
 * Interface pour les résultats de placement d'images
 */
export interface ImagePlacementResult {
  updatedSlots: GridSlot[];
  imagesPlaced: number;
}

/**
 * Configuration pour un type de grille
 */
export interface GridTypeConfig {
  category: string;
}

export interface ChatMessage {
  type: 'message' | 'question' | 'answer' | 'system' | 'guess' | 'guess_response';
  user: string;
  text: string;
  answer?: 'yes' | 'no';
  isCorrect?: boolean;
}

/**
 * Modèle pour la vérification du mot de passe d'une partie
 */
export interface GamePasswordVerification {
  gameId: number;
  password: string;
}

/**
 * Réponse de l'API pour la vérification du mot de passe
 */
export interface GamePasswordVerificationResponse {
  valid: boolean;
} 