package org.example.controller.user;

import lombok.RequiredArgsConstructor;
import org.example.dto.status.ActiveUsersDTO;
import org.example.dto.user.UserDTO;
import org.example.dto.status.UserStatusListDTO;
import org.example.model.User;
import org.example.service.user.UserService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
/**
 * @brief Contrôleur pour la gestion des opérations utilisateur
 * 
 * Ce contrôleur gère les opérations liées aux profils utilisateurs et à la récupération d'informations.
 */
@CrossOrigin(origins = "${spring.web.cors.allowed-origins}", maxAge = 3600)
@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private static final Logger logger = LoggerFactory.getLogger(UserController.class);

    private final UserService userService;

    /**
     * @brief Récupère les informations de profil d'un utilisateur spécifique
     * 
     * Récupère les informations d'un utilisateur en fonction de son nom d'utilisateur.
     * L'accès est limité à l'utilisateur lui-même ou aux utilisateurs ayant le rôle ADMIN.
     * 
     * @param username Le nom d'utilisateur à rechercher
     * @return Informations du profil utilisateur ou 404 si non trouvé
     */
    @GetMapping("/{username}")
    @PreAuthorize("authentication.principal.username == #username or hasRole('ADMIN')")
    public ResponseEntity<?> getUserProfile(@PathVariable String username) {
        return userService.getUserByUsername(username)
                .map(this::convertToUserResponse)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    /**
     * @brief Récupère tous les utilisateurs avec leur statut en ligne
     * 
     * @return Liste de tous les utilisateurs avec leurs informations de statut en ligne
     */
    @GetMapping("/online/status")
    public ResponseEntity<UserStatusListDTO> getAllUsersWithStatus() {
        logger.info("Récupération de la liste de tous les utilisateurs avec leur statut");
        
        // S'assurer que l'utilisateur actuel est marqué comme connecté
        registerCurrentUser();
        
        return ResponseEntity.ok(userService.getAllUsersWithStatus());
    }

    /**
     * @brief Récupère le nombre d'utilisateurs en ligne
     * 
     * @return Nombre d'utilisateurs actuellement en ligne
     */
    @GetMapping("/online/count")
    public ResponseEntity<Integer> getOnlineUsersCount() {
        // S'assurer que l'utilisateur actuel est marqué comme connecté
        registerCurrentUser();
        
        return ResponseEntity.ok(userService.getActiveUsersCount());
    }
    
    /**
     * @brief Récupère uniquement les utilisateurs actifs
     * 
     * @return Liste des utilisateurs actifs uniquement
     */
    @GetMapping("/online")
    public ResponseEntity<ActiveUsersDTO> getActiveUsers() {
        logger.info("Récupération de la liste des utilisateurs connectés");
        
        // S'assurer que l'utilisateur actuel est marqué comme connecté
        registerCurrentUser();
        
        List<String> activeUsers = userService.getActiveUsernames();
        int count = activeUsers.size();
        
        logger.info("Nombre d'utilisateurs connectés: {}", count);
        return ResponseEntity.ok(new ActiveUsersDTO(activeUsers, count));
    }

    /**
     * Enregistre l'utilisateur actuel comme étant actif s'il est authentifié
     */
    private void registerCurrentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated() && !auth.getName().equals("anonymousUser")) {
            userService.markUserAsActive(auth.getName());
        }
    }

    /**
     * @brief Convertit une entité User en DTO UserResponse
     * 
     * @param user L'entité utilisateur à convertir
     * @return Le DTO de réponse utilisateur
     */
    private UserDTO convertToUserResponse(User user) {
        return new UserDTO(
                user.getId(),
                user.getUsername()
        );
    }
} 