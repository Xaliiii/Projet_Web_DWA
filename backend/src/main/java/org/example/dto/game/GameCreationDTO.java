package org.example.dto.game;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * DTO pour la requête de création d'une partie
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class GameCreationDTO {
    
    @NotBlank(message = "Le nom de la partie est obligatoire")
    @Size(min = 3, max = 50, message = "Le nom doit contenir entre 3 et 50 caractères")
    private String name;
    
    @NotNull(message = "Le nombre de rounds est obligatoire")
    @Min(value = 1, message = "Le nombre de rounds doit être d'au moins 1")
    private Integer rounds;
    
    @NotNull(message = "Le nombre de tours est obligatoire")
    @Min(value = 5, message = "Le nombre de tours doit être d'au moins 5")
    private Integer turns;
    
    @NotNull(message = "L'identifiant de la grille est obligatoire")
    private Integer gridId;
    
    private Boolean isPrivate = false;
    
    private String gamePassword;
} 