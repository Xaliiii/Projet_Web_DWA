package org.example.dto.grid;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * DTO pour la création d'une grille personnalisée
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class GridCreationDTO {
    private String name;
    private String description;
    private String category = "custom"; // La catégorie par défaut est "custom"
    private Integer numElements = 24; // Nombre d'éléments par défaut: 24
    private Boolean isCustom = true;
    private Boolean isImmutable = false;
    private List<Long> imageIds; // IDs des images à inclure dans la grille
    private List<String> imageUrls; // URLs des images à inclure dans la grille
    private List<String> imageCategories; // Catégories des images
    private List<String> imageNames; // Noms des images
} 