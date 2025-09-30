package org.example.service.game;

import org.example.dto.game.GameCreationDTO;
import org.example.model.Game;
import org.example.model.User;

import java.util.List;
import java.util.Optional;

/**
 * Interface de service pour la gestion des parties
 */
public interface GameService {
    
    /**
     * Crée une nouvelle partie
     * @param gameCreationRequest DTO avec les informations de la partie à créer
     * @param creator Utilisateur créateur de la partie
     * @return La partie créée
     */
    Game createGame(GameCreationDTO gameCreationRequest, User creator);
    
    /**
     * Récupère une partie par son ID
     * @param id L'ID de la partie
     * @return La partie trouvée ou un Optional vide
     */
    Optional<Game> getGameById(Long id);
    
    /**
     * Récupère les parties créées par un utilisateur
     * @param creator L'utilisateur créateur
     * @return Liste des parties créées par l'utilisateur
     */
    List<Game> getGamesByCreator(User creator);
    
    /**
     * Récupère toutes les parties publiques en attente de joueurs
     * @return Liste des parties publiques en attente
     */
    List<Game> getPublicWaitingGames();
    
    /**
     * Récupère toutes les parties en attente (publiques et privées)
     * @return Liste de toutes les parties en attente
     */
    List<Game> getAllWaitingGames();
    
    /**
     * Met à jour le statut d'une partie
     * @param gameId L'ID de la partie
     * @param newStatus Le nouveau statut
     * @return La partie mise à jour
     */
    Game updateGameStatus(Long gameId, String newStatus);
    
    /**
     * Met à jour le statut d'une partie avec vérification d'autorisation
     * @param gameId L'ID de la partie
     * @param newStatus Le nouveau statut
     * @param userId L'ID de l'utilisateur effectuant la mise à jour
     * @return La partie mise à jour
     * @throws RuntimeException si l'utilisateur n'est pas autorisé ou si la partie n'existe pas
     */
    Game updateGameStatusWithAuth(Long gameId, String newStatus, Long userId);
    
    /**
     * Démarre une partie
     * 
     * @param gameId ID de la partie
     * @return true si la partie a été démarrée avec succès, false sinon
     */
    boolean startGame(Long gameId);
    
    /**
     * Vérifie si le mot de passe fourni correspond au mot de passe de la partie
     * @param gameId L'ID de la partie
     * @param password Le mot de passe à vérifier
     * @return True si le mot de passe est correct, False sinon
     */
    boolean verifyGamePassword(Long gameId, String password);
    
    /**
     * Récupère une partie par son ID et lance une exception si elle n'existe pas
     * @param gameId L'ID de la partie
     * @return La partie trouvée
     * @throws RuntimeException si la partie n'existe pas
     */
    Game getGameByIdOrThrow(Long gameId);
} 