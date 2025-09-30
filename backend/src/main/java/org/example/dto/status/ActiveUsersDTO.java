package org.example.dto.status;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * DTO pour la réponse contenant la liste des utilisateurs connectés
 */
@Data
@AllArgsConstructor
@NoArgsConstructor
public class ActiveUsersDTO {
    private List<String> activeUsers;
    private int count;
} 