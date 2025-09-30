package org.example.dto.game;

import org.example.dto.user.UserDTO;
import java.util.List;

/**
 * DTO pour la réponse lors de la gestion de la salle d'attente d'un jeu.
 */
public class GameWaitingRoomResponse {
    private Long gameId;
    private List<UserDTO> users;
    private boolean success;
    private long timestamp;
    private String message; // Message d'erreur ou d'information

    public GameWaitingRoomResponse() {}

    public GameWaitingRoomResponse(Long gameId, List<UserDTO> users, boolean success, long timestamp) {
        this.gameId = gameId;
        this.users = users;
        this.success = success;
        this.timestamp = timestamp;
        this.message = null;
    }

    public GameWaitingRoomResponse(Long gameId, List<UserDTO> users, boolean success, long timestamp, String message) {
        this.gameId = gameId;
        this.users = users;
        this.success = success;
        this.timestamp = timestamp;
        this.message = message;
    }

    public Long getGameId() {
        return gameId;
    }

    public void setGameId(Long gameId) {
        this.gameId = gameId;
    }

    public List<UserDTO> getUsers() {
        return users;
    }

    public void setUsers(List<UserDTO> users) {
        this.users = users;
    }

    public boolean isSuccess() {
        return success;
    }

    public void setSuccess(boolean success) {
        this.success = success;
    }

    public long getTimestamp() {
        return timestamp;
    }

    public void setTimestamp(long timestamp) {
        this.timestamp = timestamp;
    }
    
    public String getMessage() {
        return message;
    }
    
    public void setMessage(String message) {
        this.message = message;
    }
} 