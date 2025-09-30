package org.example.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.HashMap;
import java.util.Map;

/**
 * Contrôleur principal servant de point d'entrée et de documentation de l'API
 */
@CrossOrigin(origins = "${spring.web.cors.allowed-origins}", maxAge = 3600)
@RestController
@RequestMapping("/api")
public class MainController {

    /**
     * Fournit des informations sur les points d'entrée disponibles de l'API
     * @return Liste des endpoints disponibles et leurs descriptions
     */
    @GetMapping
    public ResponseEntity<Object> getApiInfo() {
        Map<String, Object> apiInfo = new HashMap<>();
        
        // Informations générales sur l'API
        apiInfo.put("name", "API de gestion des utilisateurs");
        apiInfo.put("version", "1.0");
        
        // Endpoints d'authentification
        Map<String, String> authEndpoints = new HashMap<>();
        authEndpoints.put("/api/auth/login", "Authentification d'un utilisateur");
        authEndpoints.put("/api/auth/register", "Inscription d'un nouvel utilisateur");
        authEndpoints.put("/api/auth/logout", "Déconnexion d'un utilisateur");
        apiInfo.put("auth", authEndpoints);
        
        // Endpoints des utilisateurs
        Map<String, String> userEndpoints = new HashMap<>();
        userEndpoints.put("/api/users", "Liste de tous les utilisateurs");
        userEndpoints.put("/api/users/{username}", "Profil d'un utilisateur spécifique");
        userEndpoints.put("/api/users/online", "Liste des utilisateurs connectés");
        userEndpoints.put("/api/users/online/status", "Liste des utilisateurs avec leur statut");
        userEndpoints.put("/api/users/online/count", "Nombre d'utilisateurs connectés");
        apiInfo.put("users", userEndpoints);
        
        // Endpoints du profil
        Map<String, String> profileEndpoints = new HashMap<>();
        profileEndpoints.put("/api/profile", "Nom d'utilisateur de l'utilisateur connecté");
        profileEndpoints.put("/api/profile/me", "Profil de l'utilisateur connecté");
        profileEndpoints.put("/api/profile/stats", "Statistiques de l'utilisateur connecté");
        apiInfo.put("profile", profileEndpoints);
        
        // Endpoints des parties
        Map<String, String> gameEndpoints = new HashMap<>();
        gameEndpoints.put("/api/games/create", "Création d'une nouvelle partie");
        gameEndpoints.put("/api/games/{id}", "Détails d'une partie spécifique");
        gameEndpoints.put("/api/games/public", "Liste des parties publiques disponibles");
        gameEndpoints.put("/api/games/user", "Liste des parties de l'utilisateur connecté");
        gameEndpoints.put("/api/games/{id}/status", "Mise à jour du statut d'une partie");
        apiInfo.put("games", gameEndpoints);
        
        // Nouveaux endpoints des grilles
        Map<String, String> gridEndpoints = new HashMap<>();
        gridEndpoints.put("/api/grids", "Liste des grilles disponibles ou création d'une nouvelle grille");
        gridEndpoints.put("/api/grids/{id}", "Récupération, mise à jour ou suppression d'une grille spécifique");
        gridEndpoints.put("/api/grids/custom", "Grilles personnalisées de l'utilisateur");
        gridEndpoints.put("/api/grids/{id}/images", "Téléchargement d'une image pour une grille");
        gridEndpoints.put("/api/grids/initialize-defaults", "Initialisation des grilles par défaut");
        apiInfo.put("grids", gridEndpoints);
        
        // Nouveaux endpoints des images
        Map<String, String> imageEndpoints = new HashMap<>();
        imageEndpoints.put("/api/images", "Création d'une nouvelle image");
        imageEndpoints.put("/api/images/{id}", "Récupération d'une image spécifique");
        imageEndpoints.put("/api/images/upload", "Téléchargement d'une image");
        imageEndpoints.put("/api/images/categories", "Liste des catégories d'images");
        imageEndpoints.put("/api/images/category/{category}", "Images d'une catégorie spécifique");
        imageEndpoints.put("/api/images/grid/{gridId}", "Images d'une grille spécifique");
        imageEndpoints.put("/api/images/grid/{gridId}/add/{imageId}", "Ajout d'une image à une grille");
        imageEndpoints.put("/api/images/grid/{gridId}/remove/{imageId}", "Suppression d'une image d'une grille");
        apiInfo.put("images", imageEndpoints);
        
        // WebSockets
        Map<String, String> wsEndpoints = new HashMap<>();
        wsEndpoints.put("/ws", "Point d'entrée WebSocket");
        wsEndpoints.put("/topic/users/status", "Topic pour les mises à jour de statut des utilisateurs");
        wsEndpoints.put("/app/users.status.request", "Demander une mise à jour des statuts utilisateurs");
        apiInfo.put("websockets", wsEndpoints);
        
        return ResponseEntity.ok(apiInfo);
    }
} 