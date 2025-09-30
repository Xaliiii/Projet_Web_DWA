package org.example.service.user;

import org.example.dto.status.UserStatusListDTO;
import org.example.model.User;

import java.util.List;
import java.util.Optional;

/**
 * Interface de service pour la gestion des utilisateurs
 */
public interface UserService {
    
    /**
     * Récupère tous les utilisateurs
     * @return la liste de tous les utilisateurs
     */
    List<User> getAllUsers();
    
    /**
     * Récupère un utilisateur par son ID
     * @param id l'ID de l'utilisateur
     * @return l'utilisateur trouvé ou un Optional vide
     */
    Optional<User> getUserById(Long id);
    
    /**
     * Récupère un utilisateur par son ID ou lance une exception si non trouvé
     * @param id l'ID de l'utilisateur
     * @return l'utilisateur trouvé
     * @throws RuntimeException si l'utilisateur n'est pas trouvé
     */
    User getUserByIdOrThrow(Long id);
    
    /**
     * Récupère un utilisateur par son ID
     * @param id l'ID de l'utilisateur
     * @return l'utilisateur trouvé ou null si non trouvé
     */
    User findById(Long id);
    
    /**
     * Récupère un utilisateur par son nom d'utilisateur
     * @param username le nom d'utilisateur
     * @return l'utilisateur trouvé ou un Optional vide
     */
    Optional<User> getUserByUsername(String username);
    
    /**
     * Crée un nouvel utilisateur
     * @param user l'utilisateur à créer
     * @return l'utilisateur créé
     */
    User createUser(User user);
    
    /**
     * Met à jour un utilisateur existant
     * @param id l'ID de l'utilisateur à mettre à jour
     * @param userDetails les nouvelles informations de l'utilisateur
     * @return l'utilisateur mis à jour
     */
    User updateUser(Long id, User userDetails);
    
    /**
     * Vérifie si un nom d'utilisateur existe déjà
     * @param username le nom d'utilisateur à vérifier
     * @return true si le nom d'utilisateur existe, false sinon
     */
    boolean existsByUsername(String username);
    
    /**
     * Sauvegarde un utilisateur existant
     * @param user l'utilisateur à sauvegarder
     * @return l'utilisateur sauvegardé
     */
    User saveUser(User user);
    
    /**
     * Marque un utilisateur comme actuellement actif (en ligne)
     * Cela met à jour le lastActivityTimestamp de l'utilisateur
     * @param username Le nom d'utilisateur à marquer comme actif
     */
    void markUserAsActive(String username);
    
    /**
     * Marque un utilisateur comme inactif (hors ligne)
     * @param username Le nom d'utilisateur à marquer comme inactif
     */
    void markUserAsInactive(String username);
    
    /**
     * Récupère la liste des noms d'utilisateurs actuellement actifs
     * @return Liste des noms d'utilisateurs actuellement actifs
     */
    List<String> getActiveUsernames();
    
    /**
     * Vérifie si un utilisateur spécifique est actuellement actif
     * @param username Le nom d'utilisateur à vérifier
     * @return true si l'utilisateur est actif, false sinon
     */
    boolean isUserActive(String username);
    
    /**
     * Récupère le nombre d'utilisateurs actuellement actifs
     * @return Le nombre d'utilisateurs actifs
     */
    int getActiveUsersCount();
    
    /**
     * Récupère tous les utilisateurs avec leur statut en ligne
     * @return Réponse contenant tous les utilisateurs avec leur statut et statistiques
     */
    UserStatusListDTO getAllUsersWithStatus();
    
    /**
     * Met à jour les statistiques d'un utilisateur après une partie
     * Incrémente games_played pour tous les joueurs et victories pour le gagnant
     * @param username Nom d'utilisateur
     * @param winner True si l'utilisateur a gagné la partie
     * @throws RuntimeException si l'utilisateur n'est pas trouvé
     */
    void updateUserStats(String username, boolean winner);
} 