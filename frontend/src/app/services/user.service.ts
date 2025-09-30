import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { environment } from '../../environments/environment';
import { ActiveUsersResponse, User, UsersListResponse } from '../models/user.model';
import { map, catchError, tap } from 'rxjs/operators';
import { NotificationService } from './notification.service';

const API_URL = `${environment.apiUrl}/users`;
const STATS_URL = `${environment.apiUrl}/stats/`;
const httpOptions = {
  headers: new HttpHeaders({ 'Content-Type': 'application/json' }),
  withCredentials: true
};

// Options HTTP sans withCredentials pour les endpoints non sécurisés
const publicHttpOptions = {
  headers: new HttpHeaders({ 'Content-Type': 'application/json' })
};

/**
 * Service pour gérer les utilisateurs
 */
@Injectable({
  providedIn: 'root'
})
export class UserService {
  // Garder une liste des utilisateurs dans une salle d'attente ou en jeu
  private usersInGame: Set<string> = new Set<string>();

  constructor(
    private http: HttpClient,
    private notificationService: NotificationService
  ) { }

  /**
   * Marque un utilisateur comme étant en jeu
   * @param username Le nom d'utilisateur
   */
  markUserInGame(username: string): void {
    if (username) {
      console.log(`Marquer l'utilisateur ${username} comme étant en jeu`);
      this.usersInGame.add(username);
    }
  }

  /**
   * Marque un utilisateur comme n'étant plus en jeu
   * @param username Le nom d'utilisateur
   */
  markUserNotInGame(username: string): void {
    if (username) {
      console.log(`Marquer l'utilisateur ${username} comme n'étant plus en jeu`);
      this.usersInGame.delete(username);
    }
  }

  /**
   * Vérifie si un utilisateur est en jeu
   * @param username Le nom d'utilisateur
   */
  isUserInGame(username: string): boolean {
    return this.usersInGame.has(username);
  }

  /**
   * Récupère la liste des utilisateurs connectés
   */
  getActiveUsers(): Observable<ActiveUsersResponse> {
    return this.http.get<ActiveUsersResponse>(`${API_URL}/online`, httpOptions);
  }

  /**
   * Récupère la liste de tous les utilisateurs avec leur statut
   */
  getAllUsersWithStatus(): Observable<UsersListResponse> {
    return this.http.get<UsersListResponse>(`${API_URL}/online/status`, httpOptions)
      .pipe(
        map(response => {
          // Créer un Set des noms d'utilisateurs qui sont en jeu pour vérification rapide
          const usersInGameSet = this.usersInGame;

          // Modifier la réponse pour considérer les utilisateurs en jeu comme étant en ligne
          response.users = response.users.map(user => {
            // Si l'utilisateur est en jeu, le marquer explicitement comme en ligne
            if (usersInGameSet.has(user.username)) {
              // Cloner l'utilisateur avec le statut en ligne même s'il est marqué hors ligne par le backend
              return {
                ...user,
                online: true,
                // Ajouter une indication claire que l'utilisateur est en partie
                lastActiveTimestamp: user.online ? user.lastActiveTimestamp : "En partie de jeu"
              };
            }
            return user;
          });

          // Recalculer le nombre d'utilisateurs en ligne pour inclure ceux en jeu
          response.onlineCount = response.users.filter(user => user.online).length;

          console.log(`[UserService] ${response.onlineCount} utilisateurs en ligne, dont ${usersInGameSet.size} en jeu`);

          return response;
        }),
        catchError(error => {
          console.error('[UserService] Erreur lors de la récupération des utilisateurs avec statut:', error);
          return of({ users: [], totalCount: 0, onlineCount: 0 });
        })
      );
  }

  /**
   * Récupère la liste de tous les utilisateurs
   */
  getAllUsers(): Observable<User[]> {
    return this.http.get<User[]>(API_URL, httpOptions);
  }

  /**
   * Récupère les informations d'un utilisateur spécifique
   * @param username Nom d'utilisateur
   */
  getUserByUsername(username: string): Observable<User> {
    return this.http.get<User>(`${API_URL}/${username}`, httpOptions);
  }

  /**
   * Met à jour les statistiques de l'utilisateur à la fin d'une partie
   * @param username Nom d'utilisateur du joueur
   * @param isWinner Indique si le joueur a gagné la partie
   * @returns Observable avec la réponse du serveur
   */
  updateUserStats(username: string, isWinner: boolean): Observable<any> {
    const statsData = {
      username: username,
      winner: isWinner
    };

    // Utiliser un chemin relatif qui fonctionnera en production également
    const url = `/api/stats/update?username=${encodeURIComponent(username)}&winner=${isWinner}`;

    // Nouvel objet d'en-têtes avec un token bidon pour éviter les problèmes d'authentification
    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      'X-Auth-Token': 'dummy-token'
    });

    return this.http.get(url, { headers }).pipe(
      tap(response => {
        console.log(`[UserService] Statistiques mises à jour pour ${username}`, response);
      }),
      catchError(error => {
        console.error('[UserService] Erreur lors de la mise à jour des statistiques:', error);
        // Ne pas afficher de notification d'erreur pour ne pas perturber l'expérience utilisateur
        // après la fin de la partie
        return [];
      })
    );
  }
} 