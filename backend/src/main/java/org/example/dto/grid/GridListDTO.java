package org.example.dto.grid;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.example.model.Grid;

import java.util.List;
import java.util.stream.Collectors;

/**
 * DTO pour la réponse contenant une liste de grilles
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class GridListDTO {
    private boolean success;
    private String message;
    private List<GridDTO> grids;
    private int total;
    
    /**
     * Crée une réponse à partir d'une liste d'entités Grid
     * @param grids Liste des entités Grid
     * @return Réponse formatée avec la liste des grilles
     */
    public static GridListDTO fromEntities(List<Grid> grids) {
        GridListDTO response = new GridListDTO();
        response.setSuccess(true);
        response.setMessage("Grilles recuperees avec succes");
        
        List<GridDTO> gridDTOs = grids.stream()
                .map(GridDTO::fromEntity)
                .collect(Collectors.toList());
        
        response.setGrids(gridDTOs);
        response.setTotal(gridDTOs.size());
        
        return response;
    }
    
    /**
     * Crée une réponse à partir d'une seule entité Grid
     * @param grid L'entité Grid
     * @return Réponse formatée contenant la grille
     */
    public static GridListDTO fromEntity(Grid grid) {
        return fromEntities(List.of(grid));
    }
} 