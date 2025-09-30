package org.example.dto.user;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * DTO pour la mise à jour du profil utilisateur
 */
@Data
@AllArgsConstructor
@NoArgsConstructor
public class UpdateProfileDTO {
    @Size(min = 6, max = 40, message = "Le mot de passe doit contenir entre 6 et 40 caractères", groups = PasswordUpdate.class)
    private String password;
    
    @Min(value = 7, message = "L'âge minimum est de 7 ans")
    @Max(value = 120, message = "L'âge maximum est de 120 ans")
    private Integer age;
    
    private String gender;
    
    /**
     * Groupe de validation pour le mot de passe
     * Permet de rendre la validation conditionnelle
     */
    public interface PasswordUpdate {}
} 