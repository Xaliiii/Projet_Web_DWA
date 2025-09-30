package org.example.dto.game;

import com.fasterxml.jackson.annotation.JsonProperty;

/**
 * DTO pour les requêtes liées aux salles d'attente
 */
public class WaitingRoomRequest {
    private String gameId;
    private Long userId;
    private String username;
    private String action;
    
    @JsonProperty("_sync")
    private Boolean sync; // Champ pour les requêtes de synchronisation

    public WaitingRoomRequest() {
        // Constructeur par défaut
    }

    public String getGameId() {
        return gameId;
    }

    public void setGameId(String gameId) {
        this.gameId = gameId;
    }

    public Long getUserId() {
        return userId;
    }

    public void setUserId(Long userId) {
        this.userId = userId;
    }

    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public String getAction() {
        return action;
    }

    public void setAction(String action) {
        this.action = action;
    }
    
    public Boolean getSync() {
        return sync;
    }
    
    public void setSync(Boolean sync) {
        this.sync = sync;
    }

    @Override
    public String toString() {
        return "WaitingRoomRequest{" +
                "gameId='" + gameId + '\'' +
                ", userId=" + userId +
                ", username='" + username + '\'' +
                ", action='" + action + '\'' +
                ", sync=" + sync +
                '}';
    }
} 