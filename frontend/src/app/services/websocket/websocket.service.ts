import { Injectable, OnDestroy } from '@angular/core';
import { Client, StompSubscription } from '@stomp/stompjs';
import { BehaviorSubject, Observable, timer } from 'rxjs';
import SockJS from 'sockjs-client';
import { environment } from '../../../environments/environment';

// Polyfill explicite pour global dans le contexte de ce module
// @ts-ignore
if (typeof global === 'undefined') {
  // @ts-ignore
  window.global = window;
}

/**
 * Service principal pour gérer les connexions WebSocket
 * Ce service sert de base pour toutes les communications WebSocket de l'application
 */
@Injectable({
  providedIn: 'root'
})
export class WebSocketService implements OnDestroy {
  private client!: Client;
  private connectionStatus = new BehaviorSubject<boolean>(false);
  private connectionError = new BehaviorSubject<string>('');
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 3000; // 3 secondes initiales
  private pendingSubscriptions: { topic: string; callback: (data: any) => void }[] = [];

  constructor() {
    this.initializeWebSocketClient();
  }

  /**
   * Initialise le client WebSocket principal
   */
  private initializeWebSocketClient(): void {
    try {
      const sockJsUrl = `${environment.apiUrl.replace('/api', '')}/ws`;
      console.log('[WebSocketService] Initialisation de SockJS avec URL:', sockJsUrl);

      // Options SockJS pour assurer la transmission des cookies
      const sockJsOptions = {
        transports: ['websocket', 'xhr-streaming', 'xhr-polling'],
        timeout: 30000, // Timeout plus long
        withCredentials: true // S'assurer que les cookies sont envoyés
      };

      this.client = new Client({
        webSocketFactory: () => new SockJS(sockJsUrl, null, sockJsOptions),
        debug: (str) => {
          if (!environment.production) {
            console.log('[STOMP] ' + str);
          }
        },
        reconnectDelay: 5000,
        heartbeatIncoming: 4000,
        heartbeatOutgoing: 4000,
        connectHeaders: {
          // Ajouter un header pour le debug côté serveur
          'x-client-id': 'web-client-' + new Date().getTime()
        }
      });

      this.client.onConnect = (frame) => {
        console.log('[WebSocketService] WebSocket connecté!', frame);
        // Afficher des informations sur la connexion
        console.log('[WebSocketService] Version STOMP:', frame.headers['version']);
        console.log('[WebSocketService] Headers de connexion:', frame.headers);

        this.connectionStatus.next(true);
        this.connectionError.next('');
        this.reconnectAttempts = 0;

        // Rétablir les souscriptions en attente
        this.restorePendingSubscriptions();
      };

      this.client.onDisconnect = () => {
        console.log('[WebSocketService] WebSocket déconnecté');
        this.connectionStatus.next(false);

        // Tenter une reconnexion automatique
        this.attemptReconnect();
      };

      this.client.onStompError = (frame) => {
        const errorMessage = frame.headers['message'] || 'Erreur STOMP inconnue';
        console.error('[WebSocketService] Erreur STOMP:', errorMessage);
        console.error('[WebSocketService] Détails:', frame.body);
        this.connectionError.next(errorMessage);
      };

      this.client.activate();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Erreur inconnue';
      console.error('[WebSocketService] Erreur lors de l\'initialisation du client WebSocket:', error);
      this.connectionError.next(errorMessage);

      // Tenter une reconnexion après un délai
      this.attemptReconnect();
    }
  }

  /**
   * Tente de se reconnecter au serveur WebSocket
   */
  private attemptReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('[WebSocketService] Nombre maximal de tentatives de reconnexion atteint');
      this.connectionError.next('Connexion perdue. Veuillez rafraîchir la page.');
      return;
    }

    this.reconnectAttempts++;
    const delay = this.reconnectDelay * Math.pow(1.5, this.reconnectAttempts - 1); // Délai exponentiel

    console.log(`[WebSocketService] Tentative de reconnexion #${this.reconnectAttempts} dans ${delay}ms`);

    timer(delay).subscribe(() => {
      console.log(`[WebSocketService] Reconnexion en cours...`);

      // Si le client existe déjà, le désactiver proprement
      if (this.client) {
        try {
          this.client.deactivate();
        } catch (error) {
          console.error('[WebSocketService] Erreur lors de la désactivation du client:', error);
        }
      }

      // Réinitialiser le client
      this.initializeWebSocketClient();
    });
  }

  /**
   * Restaure les souscriptions en attente après une reconnexion réussie
   */
  private restorePendingSubscriptions(): void {
    if (this.pendingSubscriptions.length > 0) {
      console.log(`[WebSocketService] Restauration de ${this.pendingSubscriptions.length} souscriptions en attente`);

      // Copier la liste pour éviter les modifications pendant l'itération
      const subscriptions = [...this.pendingSubscriptions];
      this.pendingSubscriptions = [];

      // Réabonner à chaque topic
      subscriptions.forEach(({ topic, callback }) => {
        console.log(`[WebSocketService] Restauration de la souscription à ${topic}`);
        this.subscribe(topic, callback);
      });
    }
  }

  /**
   * S'abonne à un topic
   * @param topic Le topic auquel s'abonner
   * @param callback La fonction à appeler quand un message est reçu
   * @returns La souscription créée
   */
  subscribe(topic: string, callback: (data: any) => void): StompSubscription | null {
    if (!this.isConnected()) {
      console.warn(`[WebSocketService] Impossible de s'abonner à ${topic}: non connecté`);

      // Enregistrer cette souscription pour la restaurer après reconnexion
      this.pendingSubscriptions.push({ topic, callback });

      return null;
    }

    console.log(`[WebSocketService] Souscription au topic: ${topic}`);

    try {
      const subscription = this.client.subscribe(topic, (message) => {
        console.log(`[WebSocketService] Message reçu sur le topic: ${topic}`);
        callback(message.body);
      });
      return subscription;
    } catch (error) {
      console.error('[WebSocketService] Erreur lors de la souscription au topic:', error);
      return null;
    }
  }

  isConnected(): boolean {
    return this.connectionStatus.value;
  }

  getConnectionError(): Observable<string> {
    return this.connectionError.asObservable();
  }

  ngOnDestroy(): void {
    if (this.client) {
      this.client.deactivate();
    }
  }

  /**
   * Retourne un Observable qui surveille l'état de la connexion WebSocket
   * @returns Observable<boolean> - true si connecté, false sinon
   */
  connectionStatus$(): Observable<boolean> {
    return this.connectionStatus.asObservable();
  }

  /**
   * Force une reconnexion manuelle au WebSocket
   */
  forceReconnect(): void {
    console.log('[WebSocketService] Forçage de la reconnexion WebSocket');

    // Réinitialiser les tentatives de reconnexion pour un nouveau départ
    this.reconnectAttempts = 0;

    // Si le client existe déjà, le désactiver proprement
    if (this.client) {
      try {
        this.client.deactivate();
      } catch (error) {
        console.error('[WebSocketService] Erreur lors de la désactivation du client:', error);
      }
    }

    // Attendre un court instant avant de réinitialiser le client
    setTimeout(() => {
      this.initializeWebSocketClient();
    }, 500);
  }

  /**
   * Publie un message sur un topic spécifique
   * @param destination Le topic de destination
   * @param body Le corps du message (optionnel)
   * @param headers Les en-têtes du message (optionnel)
   */
  publish(destination: string, body?: string | object, headers?: Record<string, string>): void {
    if (!this.isConnected()) {
      console.error(`[WebSocketService] Impossible de publier sur ${destination}: non connecté`);
      return;
    }

    try {
      console.log(`[WebSocketService] Publication sur ${destination}`);

      // Si body est un objet, le convertir en JSON
      const messageBody = typeof body === 'object' ? JSON.stringify(body) : body;
      
      // Ajouter un log détaillé pour debug
      console.log(`[WebSocketService] Contenu envoyé sur ${destination}:`, 
                  typeof messageBody === 'string' ? messageBody : JSON.stringify(messageBody));

      // Envoyer le message
      this.client.publish({
        destination,
        body: messageBody,
        headers
      });

      console.log(`[WebSocketService] Message publié avec succès sur ${destination}`);
    } catch (error) {
      console.error(`[WebSocketService] Erreur lors de la publication sur ${destination}:`, error);
    }
  }
}