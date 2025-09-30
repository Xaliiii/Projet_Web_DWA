package org.example.repository;

import org.example.model.Game;
import org.example.model.User;
import org.example.model.enums.GameStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Repository pour accéder aux données des parties
 */
@Repository
public interface GameRepository extends JpaRepository<Game, Long> {

    /**
     * Trouve toutes les parties créées par un utilisateur
     * @param creator l'utilisateur créateur
     * @return la liste des parties créées par l'utilisateur
     */
    List<Game> findByCreator(User creator);
    
    /**
     * Trouve toutes les parties avec un statut spécifique
     * @param status le statut recherché
     * @return la liste des parties ayant ce statut
     */
    List<Game> findByStatus(GameStatus status);
    
    /**
     * Trouve toutes les parties publiques en attente
     * @return la liste des parties publiques en attente
     */
    @Query("SELECT g FROM Game g WHERE g.status = org.example.model.enums.GameStatus.WAITING AND g.isPrivate = false")
    List<Game> findPublicWaitingGames();
    
    /**
     * Trouve toutes les parties en attente (privées et publiques)
     * @return la liste de toutes les parties en attente
     */
    @Query("SELECT DISTINCT g FROM Game g LEFT JOIN FETCH g.participations p LEFT JOIN FETCH p.user WHERE g.status = org.example.model.enums.GameStatus.WAITING")
    List<Game> findAllWaitingGames();

    /**
     * Trouve une partie par son ID avec ses participations et les utilisateurs associés chargés
     * @param id L'ID de la partie
     * @return La partie avec ses participations et utilisateurs chargés
     */
    @Query("SELECT DISTINCT g FROM Game g LEFT JOIN FETCH g.participations p LEFT JOIN FETCH p.user WHERE g.id = :id")
    Optional<Game> findGameByIdWithParticipations(Long id);

    /**
     * Récupère les noms d'utilisateurs participants à une partie spécifique
     * @param gameId L'ID de la partie
     * @return Liste des noms d'utilisateurs
     */
    @Query("SELECT DISTINCT u.username FROM User u JOIN u.participations p WHERE p.game.id = :gameId")
    List<String> findUsernamesForGame(Long gameId);

    /**
     * Récupère le nom d'utilisateur du créateur d'une partie
     * @param gameId L'ID de la partie
     * @return Le nom d'utilisateur du créateur ou null si la partie n'a pas de créateur
     */
    @Query("SELECT u.username FROM User u JOIN Game g ON g.creator.id = u.id WHERE g.id = :gameId")
    String findCreatorUsernameForGame(Long gameId);
} 