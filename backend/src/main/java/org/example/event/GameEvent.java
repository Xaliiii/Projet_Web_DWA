package org.example.event;

import lombok.Getter;
import org.example.model.Game;

/**
 * Événements liés aux parties de jeu
 * Utilisation du pattern événement pour éviter les dépendances circulaires
 */
public class GameEvent {

    /**
     * Événement déclenché lors de la création d'une partie
     */
    @Getter
    public static class GameCreatedEvent {
        private final Game game;

        public GameCreatedEvent(Game game) {
            this.game = game;
        }
    }

    /**
     * Événement déclenché lors de la mise à jour du statut d'une partie
     */
    @Getter
    public static class GameStatusUpdatedEvent {
        private final Game game;

        public GameStatusUpdatedEvent(Game game) {
            this.game = game;
        }
    }
    
    /**
     * Événement déclenché lors du démarrage d'une partie
     */
    @Getter
    public static class GameStartedEvent {
        private final Game game;

        public GameStartedEvent(Game game) {
            this.game = game;
        }
    }
} 