package org.example.dto.auth;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * DTO pour la demande d'inscription
 */
@Data
@AllArgsConstructor
@NoArgsConstructor
public class RegisterDTO {
    
    @NotBlank
    @Size(min = 3, max = 20)
    private String username;
    
    @NotBlank
    @Size(min = 6, max = 40)
    private String password;
    
    @Min(value = 1, message = "L'age minimum est de 1")
    @Max(value = 120, message = "L'age maximum est de 120")
    private Integer age;
    
    private String gender;
} 