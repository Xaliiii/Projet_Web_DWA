package org.example.dto.grid;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.example.model.Grid;
import org.example.model.GridImage;

import java.util.Comparator;
import java.util.List;
import java.util.stream.Collectors;

/**
 * DTO pour représenter une grille
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class GridDTO {
    private Integer id;
    private String name;
    private String description;
    private Integer numElements;
    private String category;
    private Boolean isCustom;
    private Boolean isImmutable;
    private String creatorUsername;
    private List<ImageDTO> images;

    /**
     * Constructeur avec des valeurs par défaut pour les champs optionnels
     */
    public GridDTO(Integer id, String name, String description, Integer numElements, String category) {
        this.id = id;
        this.name = name;
        this.description = description;
        this.numElements = numElements;
        this.category = category;
        this.isCustom = false;
        this.isImmutable = false;
    }
    
    /**
     * Crée un DTO à partir d'une entité Grid
     * @param grid L'entité Grid à convertir
     * @return Un DTO représentant la grille
     */
    public static GridDTO fromEntity(Grid grid) {
        if (grid == null) {
            return null;
        }
        
        GridDTO dto = new GridDTO();
        dto.setId(grid.getId());
        dto.setName(grid.getName());
        dto.setDescription(grid.getDescription());
        dto.setNumElements(grid.getNumElements());
        dto.setCategory(grid.getCategory());
        dto.setIsCustom(grid.getIsCustom());
        dto.setIsImmutable(grid.getIsImmutable());
        
        // Ajout du nom du créateur si présent
        if (grid.getCreator() != null) {
            dto.setCreatorUsername(grid.getCreator().getUsername());
        }
        
        // Convertir les images en tenant compte de leur position dans la grille
        List<ImageDTO> imageDTOs = grid.getGridImages().stream()
            .sorted(Comparator.comparing(GridImage::getPosition))
            .map(gridImage -> new ImageDTO(
                    gridImage.getImage().getId(),
                    gridImage.getImage().getName(),
                    gridImage.getImage().getImageUrl(),
                    gridImage.getImage().getCategory(),
                    gridImage.getPosition(),
                    gridImage.getImage().getAttributes(),
                    gridImage.getImage().getIsStaticResource()
            ))
            .collect(Collectors.toList());
        
        dto.setImages(imageDTOs);
        
        return dto;
    }
} 