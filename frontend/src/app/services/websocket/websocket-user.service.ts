import { Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { WebSocketService } from './websocket.service';
import { UserStatusListResponse } from '../../models/user.model';
import { StompSubscription } from '@stomp/stompjs';
import { WebSocket } from './websocket.interface';

/**
 * Service pour gérer les WebSocket liés aux utilisateurs
 */
@Injectable({
  providedIn: 'root'
})
export class WebSocketUserService implements WebSocket, OnDestroy {
  private userStatusSubscription: StompSubscription | null = null;
  private userStatusSubject = new BehaviorSubject<UserStatusListResponse | null>(null);

  readonly TOPICS = {
    USER_STATUS: '/topic/users/status',
    USER_STATUS_REQUEST: '/app/users.status.request'
  } as const;

  constructor(private webSocketService: WebSocketService) {
    this.initializeSubscriptions();
  }

  /**
   * Initialise les souscriptions WebSocket pour les utilisateurs
   */
  initializeSubscriptions(): void {
    this.subscribeToUserStatus();
  }

  /**
   * S'abonne aux mises à jour du statut des utilisateurs
   */
  private subscribeToUserStatus(): void {
    this.cleanupSubscriptions();

    this.userStatusSubscription = this.webSocketService.subscribe(
      this.TOPICS.USER_STATUS,
      (userStatus: UserStatusListResponse) => {
        this.userStatusSubject.next(userStatus);
      }
    );
  }

  /**
   * Demande une mise à jour du statut des utilisateurs
   */
  requestUserStatusUpdate(): void {
    this.webSocketService.publish(this.TOPICS.USER_STATUS_REQUEST);
  }

  /**
   * Récupère l'Observable des mises à jour de statut des utilisateurs
   */
  getUserStatusUpdates(): Observable<UserStatusListResponse | null> {
    return this.userStatusSubject.asObservable();
  }

  /**
   * Nettoie les souscriptions WebSocket
   */
  cleanupSubscriptions(): void {
    if (this.userStatusSubscription) {
      this.userStatusSubscription.unsubscribe();
      this.userStatusSubscription = null;
    }
  }

  ngOnDestroy(): void {
    this.cleanupSubscriptions();
  }
} 