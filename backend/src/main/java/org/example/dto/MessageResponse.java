package org.example.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * @brief Classe de réponse pour les messages simples
 * 
 * Cette classe représente une réponse simple contenant un message texte.
 * Elle est utilisée pour retourner des messages de succès, d'erreur ou d'information.
 */
@Data
@AllArgsConstructor
@NoArgsConstructor
public class MessageResponse {
    
    /**
     * Le message de la réponse
     */
    private String message;
} 