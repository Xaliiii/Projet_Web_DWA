package org.example.dto.game;

/**
 * DTO for joining a waiting room request
 */
public class JoinWaitingRoomRequest {
    private String gameId;
    private String userId;
    private String username;

    public JoinWaitingRoomRequest() {
        // Default constructor
    }

    public String getGameId() {
        return gameId;
    }

    public void setGameId(String gameId) {
        this.gameId = gameId;
    }

    public String getUserId() {
        return userId;
    }

    public void setUserId(String userId) {
        this.userId = userId;
    }

    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    @Override
    public String toString() {
        return "JoinWaitingRoomRequest{" +
                "gameId='" + gameId + '\'' +
                ", userId='" + userId + '\'' +
                ", username='" + username + '\'' +
                '}';
    }
} 