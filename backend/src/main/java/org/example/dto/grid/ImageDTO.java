package org.example.dto.grid;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * DTO pour représenter une image avec sa position optionnelle dans une grille
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ImageDTO {
    private Long id;
    private String name;
    private String imageUrl;
    private String category;
    private Integer position; // Position optionnelle dans une grille spécifique
    private String attributes; // JSON des attributs
    private Boolean isStaticResource = false;
    
    // Constructeur sans position pour les cas où l'image n'est pas dans une grille
    public ImageDTO(Long id, String name, String imageUrl, String category, String attributes, Boolean isStaticResource) {
        this.id = id;
        this.name = name;
        this.imageUrl = imageUrl;
        this.category = category;
        this.attributes = attributes;
        this.isStaticResource = isStaticResource;
    }
} 