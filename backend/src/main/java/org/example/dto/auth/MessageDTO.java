package org.example.dto.auth;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * DTO pour les messages de réponse simples
 */
@Data
@AllArgsConstructor
@NoArgsConstructor
public class MessageDTO {
    private String message;
} 