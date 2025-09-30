package org.example.repository;

import org.example.model.Round;
import org.example.model.Game;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

/**
 * Repository pour accéder aux données des tours de jeu
 */
@Repository
public interface RoundRepository extends JpaRepository<Round, Long> {

    /**
     * Trouve tous les tours d'une partie
     * @param game la partie associée
     * @return la liste des tours
     */
    List<Round> findByGame(Game game);
    
    /**
     * Trouve tous les tours d'une partie avec un statut spécifique
     * @param game la partie associée
     * @param status le statut recherché
     * @return la liste des tours
     */
    List<Round> findByGameAndStatus(Game game, String status);
    
    /**
     * Compte le nombre de tours dans une partie
     * @param game la partie associée
     * @return le nombre de tours
     */
    Long countByGame(Game game);
} 