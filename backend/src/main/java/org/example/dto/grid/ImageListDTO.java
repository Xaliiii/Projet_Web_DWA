package org.example.dto.grid;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * DTO pour représenter une liste d'images
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ImageListDTO {
    private boolean success;
    private String message;
    private List<ImageDTO> images;
    private int total;
} 