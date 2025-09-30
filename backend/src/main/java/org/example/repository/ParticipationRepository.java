package org.example.repository;

import org.example.model.Participation;
import org.example.model.Game;
import org.example.model.User;
import org.example.model.enums.ParticipationRole;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Repository pour accéder aux données des participations
 */
@Repository
public interface ParticipationRepository extends JpaRepository<Participation, Long> {

    /**
     * Trouve toutes les participations d'un utilisateur
     * @param user l'utilisateur associé
     * @return la liste des participations
     */
    List<Participation> findByUser(User user);
    
    /**
     * Trouve toutes les participations à une partie
     * @param game la partie associée
     * @return la liste des participations
     */
    List<Participation> findByGame(Game game);
    
    /**
     * Trouve la participation d'un utilisateur à une partie spécifique
     * @param user l'utilisateur associé
     * @param game la partie associée
     * @return la participation ou un Optional vide
     */
    Optional<Participation> findByUserAndGame(User user, Game game);
    
    /**
     * Trouve toutes les participations avec un rôle spécifique dans une partie
     * @param game la partie associée
     * @param role le rôle recherché
     * @return la liste des participations
     */
    List<Participation> findByGameAndRole(Game game, ParticipationRole role);
} 