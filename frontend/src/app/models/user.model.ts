/**
 * @brief Modèle représentant un utilisateur complet
 */
export interface User {
  id: number;
  username: string;
  online?: boolean;
  lastActiveTimestamp?: string;
  connectionDuration?: string;
  stats?: UserStats;
}

/**
 * @brief Modèle représentant les statistiques d'un utilisateur
 */
export interface UserStats {
  age?: number;
  gender?: string;
  gamesPlayed?: number;
  victories?: number;
  totalScore?: number;
}

/**
 * @brief Réponse pour la liste des utilisateurs avec leur statut
 */
export interface UsersListResponse {
  users: User[];
  totalCount: number;
  onlineCount: number;
}

/**
 * @brief Réponse pour la liste des utilisateurs actifs
 */
export interface ActiveUsersResponse {
  activeUsers: string[];
  count: number;
}

/**
 * @brief Réponse pour la liste des utilisateurs avec leur statut détaillé
 */
export interface UserStatusListResponse {
  users: User[];
  totalCount: number;
  onlineCount: number;
} 