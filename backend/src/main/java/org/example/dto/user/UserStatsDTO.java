package org.example.dto.user;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * DTO pour les statistiques d'un utilisateur
 */
@Data
@AllArgsConstructor
@NoArgsConstructor
public class UserStatsDTO {
    private Long id;
    private Integer age;
    private String gender;
    private Integer gamesPlayed;
    private Integer victories;
    private Integer totalScore;
} 