package org.example.dto.status;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * DTO pour la réponse contenant la liste des utilisateurs avec leur statut
 */
@Data
@AllArgsConstructor
@NoArgsConstructor
public class UserStatusListDTO {
    private List<UserStatusDTO> users;
    private int totalCount;
    private int onlineCount;
} 