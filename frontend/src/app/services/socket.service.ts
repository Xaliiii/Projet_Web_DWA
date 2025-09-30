import { Injectable } from '@angular/core';
import { WebSocketService } from './websocket/websocket.service';
import { Observable, of } from 'rxjs';
import { AuthService } from './auth.service';
import { StompSubscription } from '@stomp/stompjs';

@Injectable({
  providedIn: 'root'
})
export class SocketService {
  constructor(
    private webSocketService: WebSocketService,
    private authService: AuthService
  ) {}

  /**
   * Émettre un événement au serveur
   * @param event Nom de l'événement
   * @param data Données à envoyer
   */
  emit(event: string, data: any): void {
    const currentUser = this.authService.currentUserValue;
    const userId = currentUser?.id;
    const username = currentUser?.username;
    
    console.log(`[SocketService] Émission de l'événement '${event}' avec utilisateur:`, username);
    
    if (!userId || !username) {
      console.error('[SocketService] Utilisateur non connecté, impossible d\'émettre:', event);
      return;
    }
    
    // Nouvelle approche : transformer l'événement en action pour le point d'entrée unique
    let action = '';
    
    switch (event) {
      case 'joinWaitingRoom':
        action = 'join';
        break;
      case 'leaveWaitingRoom':
        action = 'leave';
        break;
      case 'startGame':
        action = 'start';
        break;
      case 'getUsersInWaitingRoom':
        action = 'getUsers';
        break;
      case 'debugWaitingRooms':
        action = 'debug';
        break;
      default:
        console.warn('[SocketService] Événement non reconnu:', event);
        return;
    }
    
    // Ajouter l'ID et le nom d'utilisateur aux données si non présents
    const payloadData = {
      ...data,
      action: action,  // Ajouter l'action au payload
      userId: data.userId || userId,
      username: data.username || username
    };
    
    // S'assurer que gameId est bien une chaîne
    if (payloadData.gameId !== undefined) {
      payloadData.gameId = payloadData.gameId.toString();
    }
    
    // S'assurer que userId est bien un nombre
    if (payloadData.userId !== undefined) {
      payloadData.userId = Number(payloadData.userId);
    }
    
    console.log(`[SocketService] Données de la payload:`, payloadData);
    
    // Utiliser un seul point d'entrée pour toutes les actions
    const destination = '/app/games.waiting.action';
    
    console.log(`[SocketService] Envoi vers la destination: ${destination}`);
    
    // Vérifier la connexion au serveur WebSocket
    if (!this.webSocketService.isConnected()) {
      console.error('[SocketService] Impossible d\'envoyer le message, WebSocket non connecté');
      return;
    }
    
    // Envoyer les données au serveur
    try {
      this.webSocketService.publish(destination, JSON.stringify(payloadData));
      console.log(`[SocketService] Message envoyé avec succès à ${destination}`);
    } catch (err) {
      console.error('[SocketService] Erreur lors de l\'envoi du message:', err);
    }
  }

  /**
   * Écouter un événement du serveur
   * @param event Nom de l'événement
   * @param gameId ID optionnel de la partie pour les événements spécifiques à une partie
   * @returns Observable avec les données de l'événement
   */
  listen(event: string, gameId?: string): Observable<any> {
    console.log(`[SocketService] Écoute de l'événement '${event}'${gameId ? ' pour la partie ' + gameId : ''}`);
    
    // Vérifier la connexion au serveur WebSocket
    if (!this.webSocketService.isConnected()) {
      console.error(`[SocketService] Impossible d'écouter l'événement '${event}', WebSocket non connecté`);
      return of({ success: false, message: "WebSocket non connecté" });
    }
    
    // Déterminer le sujet à écouter en fonction de l'événement
    let topics: string[] = [];
    
    switch (event) {
      case 'waitingRoomUsers':
        // Écouter à la fois le topic général et le topic spécifique à la partie
        topics.push('/topic/games/waiting/users');
        if (gameId) {
          console.log(`[SocketService] Ajout des topics spécifiques pour la partie ${gameId}`);
          topics.push(`/topic/games/waiting/${gameId}/users`);
          // Ajouter également le topic gameSpecificUsers car il contient les mêmes informations
          topics.push(`/topic/gameSpecificUsers/${gameId}`);
          // Ajouter le topic spécifique pour les utilisateurs de jeu
          topics.push(`/topic/users/game/${gameId}`);
        }
        break;
      case 'userJoinedWaitingRoom':
        topics.push('/topic/games/waiting/user-joined');
        if (gameId) {
          // Écouter aussi le topic spécifique pour cette partie
          console.log(`[SocketService] Ajout du topic de jointure spécifique pour la partie ${gameId}`);
          topics.push(`/topic/games/waiting/${gameId}/user-joined`);
        }
        break;
      case 'userLeftWaitingRoom':
        topics.push('/topic/games/waiting/user-left');
        if (gameId) {
          // Écouter aussi le topic spécifique pour cette partie
          console.log(`[SocketService] Ajout du topic de départ spécifique pour la partie ${gameId}`);
          topics.push(`/topic/games/waiting/${gameId}/user-left`);
        }
        break;
      case 'gameStarted':
        topics.push('/topic/games/started');
        break;
      case 'gameErrors':
        topics.push('/topic/games/errors');
        break;
      case 'gameSpecificUsers':
        // Pour l'événement gameSpecificUsers, écouter le topic spécifique de la partie
        if (gameId) {
          console.log(`[SocketService] Ajout des topics spécifiques pour gameSpecificUsers de la partie ${gameId}`);
          topics.push(`/topic/gameSpecificUsers/${gameId}`);
          // Écouter aussi ces topics pour avoir plus de chances de recevoir les mises à jour
          topics.push(`/topic/games/waiting/${gameId}/users`);
          topics.push(`/topic/users/game/${gameId}`);
        } else {
          console.warn('[SocketService] gameId requis pour écouter gameSpecificUsers');
        }
        break;
      default:
        const errorMsg = `[SocketService] Événement non reconnu: ${event}`;
        console.error(errorMsg);
        throw new Error(errorMsg);
    }
    
    // Si nous n'avons pas de topics, retourner un Observable vide
    if (topics.length === 0) {
      return of({ success: false, message: "Aucun topic trouvé" });
    }
    
    // S'abonner à tous les topics et fusionner les résultats
    return new Observable(observer => {
      console.log(`[SocketService] Création d'Observables pour les topics:`, topics);
      
      // Tableau pour stocker les souscriptions
      const subscriptions: StompSubscription[] = [];
      
      // S'abonner à chaque topic
      topics.forEach(topic => {
        console.log(`[SocketService] Abonnement au topic: ${topic}`);
        
        const subscription = this.webSocketService.subscribe(topic, message => {
          console.log(`[SocketService] Message reçu sur ${topic}:`, message);
          
          try {
            let data;
            if (message && message.body) {
              data = JSON.parse(message.body);
              console.log(`[SocketService] Données parsées depuis ${topic}:`, data);
            } else if (typeof message === 'object' && message !== null) {
              data = message;
              console.log(`[SocketService] Utilisation directe de l'objet message depuis ${topic}:`, data);
            } else {
              console.warn(`[SocketService] Message reçu invalide sur ${topic}:`, message);
              data = { success: false, message: "Message invalide reçu" };
            }
            
            // Vérifier que le message concerne bien la partie spécifiée si un gameId est fourni
            if (gameId && data.gameId && data.gameId !== gameId.toString()) {
              console.log(`[SocketService] Message ignoré sur ${topic} car il concerne une autre partie (${data.gameId} vs ${gameId})`);
              return;
            }
            
            // IMPORTANT: Ajouter le nom du topic d'où provient le message pour faciliter le débogage
            data._sourceTopic = topic;
            
            observer.next(data);
          } catch (error) {
            console.error(`[SocketService] Erreur lors du traitement du message sur ${topic}:`, error);
            observer.next({ success: false, message: "Erreur de traitement", error, _sourceTopic: topic });
          }
        });
        
        if (subscription) {
          subscriptions.push(subscription);
        }
      });
      
      // Désabonnement à la désinscription de l'Observable
      return () => {
        console.log(`[SocketService] Désabonnement des topics:`, topics);
        subscriptions.forEach(sub => {
          if (sub) {
            sub.unsubscribe();
          }
        });
      };
    });
  }
  
  /**
   * Vérifie si la connexion WebSocket est active
   * @returns true si la connexion est active, sinon false
   */
  isConnected(): boolean {
    return this.webSocketService.isConnected();
  }
  
  /**
   * Envoie une requête de débogage pour afficher l'état des salles d'attente
   * @param gameId ID optionnel de la partie à déboguer spécifiquement
   */
  debugWaitingRooms(gameId?: string): void {
    console.log(`[SocketService] Demande de débogage des salles d'attente ${gameId ? 'pour la partie ' + gameId : ''}`);
    this.emit('debugWaitingRooms', {
      gameId: gameId // Inclure le gameId s'il est fourni
    });
  }
} 