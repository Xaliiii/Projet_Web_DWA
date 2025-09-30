package org.example.dto.stats;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * @brief Données pour la mise à jour des statistiques d'un utilisateur
 * 
 * Cette classe représente les données nécessaires pour mettre à jour les statistiques
 * d'un utilisateur après une partie (victoire/défaite).
 */
@Data
@AllArgsConstructor
@NoArgsConstructor
public class UserStatsRequest {
    /**
     * Nom d'utilisateur
     */
    private String username;
    
    /**
     * Indique si l'utilisateur a gagné la partie
     */
    private boolean winner;
    
    /**
     * Getter pour winner
     * @return true si l'utilisateur a gagné
     */
    public boolean isWinner() {
        return winner;
    }
} 