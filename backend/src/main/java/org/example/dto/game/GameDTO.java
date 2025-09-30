package org.example.dto.game;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.example.model.Game;
import org.example.model.enums.GameStatus;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

/**
 * DTO pour la réponse contenant les détails d'une partie
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class GameDTO {
    private Long id;
    private String name;
    private Integer numRounds;
    private Integer numTurns;
    private Integer gridId;
    private String gridName;
    private Boolean isPrivate;
    private String creatorUsername;
    private LocalDateTime creationDate;
    private List<String> players;
    private GameStatus status;
    
    /**
     * Convertit une entité Game en DTO GameResponse
     * @param game L'entité à convertir
     * @param usernames Liste des noms d'utilisateurs (optionnel)
     * @return Le DTO correspondant
     */
    public static GameDTO fromEntity(Game game, List<String> usernames) {
        GameDTO response = new GameDTO();
        response.setId(game.getId());
        response.setName(game.getName());
        response.setNumRounds(game.getNumRounds());
        response.setNumTurns(game.getNumTurns());
        
        if (game.getGrid() != null) {
            response.setGridId(game.getGrid().getId().intValue());
            response.setGridName(game.getGrid().getName());
        }
        
        response.setIsPrivate(game.getIsPrivate());
        
        if (game.getCreator() != null) {
            response.setCreatorUsername(game.getCreator().getUsername());
        }
        
        response.setCreationDate(game.getCreationDate());
        
        // Utiliser la liste fournie des noms d'utilisateurs si disponible
        if (usernames != null) {
            response.setPlayers(usernames);
        } else if (game.getParticipations() != null) {
            // Fallback à l'ancienne méthode si nécessaire
            response.setPlayers(game.getParticipations().stream()
                    .map(participation -> participation.getUser().getUsername())
                    .collect(Collectors.toList()));
        }
        
        response.setStatus(game.getStatus());
        
        return response;
    }

    /**
     * Convertit une entité Game en DTO GameResponse (compatibilité)
     * @param game L'entité à convertir
     * @return Le DTO correspondant
     */
    public static GameDTO fromEntity(Game game) {
        return fromEntity(game, null);
    }
} 