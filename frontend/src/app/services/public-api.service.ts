import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { environment } from '../../environments/environment';

/**
 * Service pour les appels d'API qui ne nécessitent pas d'authentification
 * Indépendant des cookies d'authentification et des filtres JWT
 */
@Injectable({
  providedIn: 'root'
})
export class PublicApiService {
  constructor(private http: HttpClient) { }

  /**
   * Récupère les informations publiques d'une partie
   * @param gameId ID de la partie
   * @returns Observable avec les informations publiques de la partie
   */
  getGamePublicInfo(gameId: string | number): Observable<any> {
    console.log(`[PublicApiService] Récupération des informations publiques pour la partie ${gameId}`);
    
    // URL directe, sans passer par des intercepteurs d'authentification
    const url = `${environment.apiUrl}/games/${gameId}/public-info`;
    
    // En-têtes basiques sans token
    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    });
    
    return this.http.get(url, {
      headers: headers,
      withCredentials: false
    }).pipe(
      tap(response => console.log(`[PublicApiService] Réponse reçue:`, response)),
      catchError(error => {
        console.error(`[PublicApiService] Erreur:`, error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Vérifie le mot de passe d'une partie
   * @param gameId ID de la partie
   * @param password Mot de passe à vérifier
   * @returns Observable avec le résultat de la vérification
   */
  verifyGamePassword(gameId: number, password: string): Observable<{valid: boolean, message?: string}> {
    console.log(`[PublicApiService] Vérification du mot de passe pour la partie ${gameId}`);
    
    const url = `${environment.apiUrl}/games/${gameId}/verify-password`;
    
    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    });
    
    return this.http.post<{valid: boolean, message?: string}>(
      url,
      { password },
      {
        headers: headers,
        withCredentials: false
      }
    ).pipe(
      tap(response => console.log(`[PublicApiService] Réponse de vérification:`, response)),
      catchError(error => {
        console.error(`[PublicApiService] Erreur de vérification:`, error);
        return throwError(() => error);
      })
    );
  }
} 