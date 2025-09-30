package org.example.dto.game;

import java.util.List;

import org.example.dto.user.UserDTO;

import lombok.Data;

/**
 * DTO pour les réponses WebSocket concernant les salles d'attente
 */
@Data
public class WaitingRoomResponse {
    private String gameId;
    private List<UserDTO> users;
    private UserDTO user;
    private boolean success;
    private String message;
    private long timestamp;

    public WaitingRoomResponse() {
        // Constructeur par défaut
    }

    public String getGameId() {
        return gameId;
    }

    public void setGameId(String gameId) {
        this.gameId = gameId;
    }

    public boolean isSuccess() {
        return success;
    }

    public void setSuccess(boolean success) {
        this.success = success;
    }

    public UserDTO getUser() {
        return user;
    }

    public void setUser(UserDTO user) {
        this.user = user;
    }

    public List<UserDTO> getUsers() {
        return users;
    }

    public void setUsers(List<UserDTO> users) {
        this.users = users;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }
    
    public long getTimestamp() {
        return timestamp;
    }
    
    public void setTimestamp(long timestamp) {
        this.timestamp = timestamp;
    }

    @Override
    public String toString() {
        return "WaitingRoomResponse{" +
                "gameId='" + gameId + '\'' +
                ", users=" + (users != null ? users.size() : "null") +
                ", user=" + (user != null ? user.getUsername() : "null") +
                ", success=" + success +
                ", message='" + message + '\'' +
                ", timestamp=" + timestamp +
                '}';
    }
} 