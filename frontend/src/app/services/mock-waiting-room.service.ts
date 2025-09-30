import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { User } from '../models/user.model';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class MockWaitingRoomService {
  private waitingUsers = new Map<string, User[]>();
  private waitingUsersSubject = new BehaviorSubject<{ gameId: string, users: User[] }>({ gameId: '', users: [] });

  constructor(private authService: AuthService) {}

  /**
   * Initialise la simulation pour une partie
   * @param gameId ID de la partie
   */
  initGame(gameId: string): void {
    console.log(`[MockWaitingRoom] Initialisation de la simulation pour la partie #${gameId}`);
    if (!this.waitingUsers.has(gameId)) {
      this.waitingUsers.set(gameId, []);
    }
  }

  /**
   * Ajoute un utilisateur à la salle d'attente
   * @param gameId ID de la partie
   */
  joinWaitingRoom(gameId: string): void {
    console.log(`[MockWaitingRoom] Rejoindre la salle d'attente #${gameId}`);
    const currentUser = this.authService.currentUserValue;
    
    if (!currentUser) {
      console.error('[MockWaitingRoom] Impossible de rejoindre la salle: utilisateur non connecté');
      return;
    }
    
    this.initGame(gameId);
    
    const users = this.waitingUsers.get(gameId) || [];
    
    // Vérifier si l'utilisateur est déjà dans la liste
    if (!users.find(user => user.username === currentUser.username)) {
      // Ajouter l'utilisateur actuel
      users.push({
        id: currentUser.id,
        username: currentUser.username
      });
      this.waitingUsers.set(gameId, users);
      
      // Notifier les observateurs
      this.notifyUsersUpdated(gameId);
      
      console.log(`[MockWaitingRoom] Utilisateur ${currentUser.username} ajouté à la salle #${gameId}`);
    } else {
      console.log(`[MockWaitingRoom] Utilisateur ${currentUser.username} déjà dans la salle #${gameId}`);
    }
  }

  /**
   * Retire un utilisateur de la salle d'attente
   * @param gameId ID de la partie
   */
  leaveWaitingRoom(gameId: string): void {
    console.log(`[MockWaitingRoom] Quitter la salle d'attente #${gameId}`);
    const currentUser = this.authService.currentUserValue;
    
    if (!currentUser || !this.waitingUsers.has(gameId)) {
      return;
    }
    
    let users = this.waitingUsers.get(gameId) || [];
    
    // Retirer l'utilisateur actuel
    users = users.filter(user => user.username !== currentUser.username);
    this.waitingUsers.set(gameId, users);
    
    // Notifier les observateurs
    this.notifyUsersUpdated(gameId);
    
    console.log(`[MockWaitingRoom] Utilisateur ${currentUser.username} retiré de la salle #${gameId}`);
  }

  /**
   * Notifie les observateurs des changements d'utilisateurs
   * @param gameId ID de la partie
   */
  private notifyUsersUpdated(gameId: string): void {
    const users = this.waitingUsers.get(gameId) || [];
    console.log(`[MockWaitingRoom] Notification des utilisateurs pour la partie #${gameId}:`, users);
    this.waitingUsersSubject.next({ gameId, users });
  }

  /**
   * Observable des utilisateurs dans la salle d'attente
   */
  getWaitingUsersObservable(): Observable<{ gameId: string, users: User[] }> {
    return this.waitingUsersSubject.asObservable();
  }
} 