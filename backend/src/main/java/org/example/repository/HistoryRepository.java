package org.example.repository;

import org.example.model.History;
import org.example.model.Round;
import org.example.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

/**
 * Repository pour accéder aux données d'historique
 */
@Repository
public interface HistoryRepository extends JpaRepository<History, Long> {

    /**
     * Trouve tous les historiques d'un tour
     * @param round le tour associé
     * @return la liste des entrées d'historique
     */
    List<History> findByRound(Round round);
    
    /**
     * Trouve tous les historiques d'un utilisateur
     * @param user l'utilisateur associé
     * @return la liste des entrées d'historique
     */
    List<History> findByUser(User user);
    
    /**
     * Trouve tous les historiques d'un utilisateur pour un tour spécifique
     * @param user l'utilisateur associé
     * @param round le tour associé
     * @return la liste des entrées d'historique
     */
    List<History> findByUserAndRound(User user, Round round);
} 