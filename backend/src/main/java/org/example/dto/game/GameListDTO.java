package org.example.dto.game;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.example.model.Game;

import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

/**
 * DTO pour la réponse contenant une liste de parties
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class GameListDTO {
    private boolean success;
    private String message;
    private List<GameDTO> games;
    private int total;

    /**
     * Constructeur avec un message de succès par défaut
     */
    public GameListDTO(List<GameDTO> games, int total) {
        this.success = true;
        this.message = "Liste des parties récupérée avec succès";
        this.games = games;
        this.total = total;
    }
} 