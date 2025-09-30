package org.example.dto.game;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * DTO for game password verification
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class GamePasswordVerificationDTO {
    
    private String password;
    
    private Long gameId;
} 