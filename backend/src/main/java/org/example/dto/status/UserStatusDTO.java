package org.example.dto.status;

// import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * DTO pour représenter un utilisateur avec son statut de connexion
 */
@Data
@NoArgsConstructor
public class UserStatusDTO {
    private Long id;
    private String username;
    private boolean online;
    private String lastActiveTimestamp; // Timestamp de dernière activité formaté
    private String connectionDuration; // Durée de connexion formatée pour les utilisateurs en ligne
    
    public UserStatusDTO(Long id, String username, boolean online, String lastActiveTimestamp) {
        this.id = id;
        this.username = username;
        this.online = online;
        this.lastActiveTimestamp = lastActiveTimestamp;
        this.connectionDuration = null;
    }
    
    public UserStatusDTO(Long id, String username, boolean online, String lastActiveTimestamp, String connectionDuration) {
        this.id = id;
        this.username = username;
        this.online = online;
        this.lastActiveTimestamp = lastActiveTimestamp;
        this.connectionDuration = connectionDuration;
    }
} 