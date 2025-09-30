/**
 * @brief Modèle pour la requête de connexion
 */
export interface LoginRequest {
  username: string;
  password: string;
}

/**
 * @brief Modèle pour la requête d'inscription
 */
export interface SignupRequest {
  username: string;
  password: string;
  age?: number;
  gender?: string;
}

/**
 * @brief Modèle pour la réponse JWT après authentification
 */
export interface JwtResponse {
  id: number;
  username: string;
}

/**
 * @brief Modèle pour la réponse des statistiques utilisateur
 */
export interface UserStatsResponse {
  id: number;
  age?: number;
  gender?: string;
  gamesPlayed?: number;
  victories?: number;
  totalScore?: number;
}

/**
 * @brief Modèle pour la mise à jour du profil utilisateur
 */
export interface UpdateProfileRequest {
  password?: string;
  age?: number;
  gender?: string;
}

/**
 * @brief Modèle pour les réponses contenant un simple message
 */
export interface MessageResponse {
  message: string;
}

/**
 * @brief Interface pour la requête de changement de mot de passe
 */
export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
} 