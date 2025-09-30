import { StompSubscription } from '@stomp/stompjs';

/**
 * Interface de base pour tous les services WebSocket
 */
export interface WebSocket {
  /**
   * Topics gérés par ce service
   */
  readonly TOPICS: { [key: string]: string };

  /**
   * Initialise les souscriptions WebSocket
   */
  initializeSubscriptions(): void;

  /**
   * Nettoie les souscriptions
   */
  cleanupSubscriptions(): void;
} 