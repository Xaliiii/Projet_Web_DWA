package org.example.dto.auth;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * DTO pour la réponse contenant les informations de l'utilisateur authentifié
 */
@Data
@AllArgsConstructor
@NoArgsConstructor
public class JwtDTO {
    private Long id;
    private String username;
} 