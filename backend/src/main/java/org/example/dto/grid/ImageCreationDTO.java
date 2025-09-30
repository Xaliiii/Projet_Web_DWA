package org.example.dto.grid;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * DTO pour la création d'une image
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ImageCreationDTO {
    private String name;
    private String imageUrl;
    private String category;
    private Integer position;
    private String attributes; // JSON des attributs
} 