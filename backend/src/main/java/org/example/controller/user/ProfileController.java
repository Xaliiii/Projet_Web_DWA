package org.example.controller.user;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.example.dto.auth.JwtDTO;
import org.example.dto.user.UpdateProfileDTO;
import org.example.dto.user.UserStatsDTO;
import org.example.dto.auth.MessageDTO;
import org.example.model.User;
import org.example.security.services.user.impl.UserDetailsImpl;
import org.example.service.user.UserService;
import org.example.security.jwt.JwtUtils;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.ResponseCookie;
import org.springframework.http.HttpHeaders;
import org.example.dto.user.ChangePasswordDTO;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.security.Principal;

/**
 * @brief Contrôleur pour la gestion des opérations de profil utilisateur
 * 
 * Ce contrôleur fournit des points d'accès pour consulter les informations de profil de l'utilisateur actuel.
 */
@CrossOrigin(origins = "${spring.web.cors.allowed-origins}", maxAge = 3600)
@RestController
@RequestMapping("/api/profile")
@RequiredArgsConstructor
public class ProfileController {

    private static final Logger logger = LoggerFactory.getLogger(ProfileController.class);

    private final UserService userService;
    private final JwtUtils jwtUtils;
    private final PasswordEncoder passwordEncoder;

    /**
     * @brief Récupère le nom d'utilisateur de l'utilisateur authentifié
     * 
     * Renvoie le nom d'utilisateur de l'utilisateur actuellement authentifié.
     * L'accès est limité aux utilisateurs authentifiés uniquement.
     * 
     * @param principal L'objet principal contenant les informations de l'utilisateur
     * @return Le nom d'utilisateur de l'utilisateur actuellement authentifié
     */
    @GetMapping
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<?> getCurrentUser(Principal principal) {
        return ResponseEntity.ok(principal.getName());
    }
    
    /**
     * @brief Récupère les informations de base du profil de l'utilisateur authentifié
     * 
     * Renvoie uniquement les informations essentielles de l'utilisateur (id et nom d'utilisateur)
     * pour l'utilisateur actuellement authentifié.
     * L'accès est limité aux utilisateurs authentifiés uniquement.
     * 
     * @param userDetails Les détails de l'utilisateur authentifié
     * @return Informations de base du profil utilisateur
     */
    @GetMapping("/basic")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<?> getUserProfile(@AuthenticationPrincipal UserDetailsImpl userDetails) {
        logger.info("Profile requested for user ID: {}", userDetails.getId());
        try {
            User user = userService.getUserByIdOrThrow(userDetails.getId());
            
            return ResponseEntity.ok(new JwtDTO(
                    user.getId(),
                    user.getUsername()));
        } catch (Exception e) {
            logger.error("Error retrieving user profile: {}", e.getMessage(), e);
            return ResponseEntity.badRequest().body("Error retrieving user profile");
        }
    }

    @GetMapping("/stats")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<?> getUserStats(@AuthenticationPrincipal UserDetailsImpl userDetails) {
        logger.info("Stats requested for user ID: {}", userDetails.getId());
        try {
            User user = userService.getUserByIdOrThrow(userDetails.getId());
            return ResponseEntity.ok(new UserStatsDTO(
                    user.getId(),
                    user.getAge(),
                    user.getGender(),
                    user.getGamesPlayed(),
                    user.getVictories(),
                    user.getTotalScore()));
        } catch (Exception e) {
            logger.error("Error retrieving user stats: {}", e.getMessage(), e);
            return ResponseEntity.badRequest().body("Error retrieving user statistics");
        }
    }
    
    /**
     * @brief Met à jour le profil de l'utilisateur authentifié
     * 
     * Permet à l'utilisateur de mettre à jour son âge et genre, le mot de passe est facultatif.
     * 
     * @param userDetails Les détails de l'utilisateur authentifié
     * @param updateRequest Les données de mise à jour du profil
     * @return Un message de succès ou d'erreur
     */
    @PutMapping("/update")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<?> updateUserProfile(
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @Valid @RequestBody UpdateProfileDTO updateRequest) {
        
        logger.info("Profile update requested for user ID: {}", userDetails.getId());
        try {
            User user = userService.getUserByIdOrThrow(userDetails.getId());
            
            // Mettre à jour uniquement les champs non nuls
            if (updateRequest.getPassword() != null && !updateRequest.getPassword().isEmpty()) {
                // Le mot de passe sera encodé dans le service
                user.setPassword(updateRequest.getPassword());
                
                // Créer un utilisateur mis à jour
                userService.updateUser(user.getId(), user);
            } else {
                // Si pas de changement de mot de passe, utiliser une méthode différente
                // pour n'actualiser que l'âge et le genre sans toucher au mot de passe
                if (updateRequest.getAge() != null) {
                    user.setAge(updateRequest.getAge());
                }
                
                if (updateRequest.getGender() != null) {
                    user.setGender(updateRequest.getGender());
                }
                
                // Sauvegarde sans modifier le mot de passe
                userService.saveUser(user);
            }
            
            // Générer un nouveau cookie JWT pour actualiser la session
            // Cela garantit que toutes les modifications sont prises en compte dans le token
            ResponseCookie jwtCookie = jwtUtils.generateJwtCookie(userDetails);
            
            logger.info("Profile updated successfully for user ID: {}", userDetails.getId());
            
            return ResponseEntity.ok()
                    .header(HttpHeaders.SET_COOKIE, jwtCookie.toString())
                    .body(new MessageDTO("Profile updated successfully"));
        } catch (Exception e) {
            logger.error("Error updating user profile: {}", e.getMessage(), e);
            return ResponseEntity.badRequest().body(new MessageDTO("Error updating user profile: " + e.getMessage()));
        }
    }
    
    /**
     * @brief Récupère les statistiques d'un utilisateur spécifique
     * 
     * Permet à un utilisateur authentifié de consulter les statistiques d'un autre utilisateur.
     * 
     * @param username Le nom d'utilisateur dont on souhaite consulter les statistiques
     * @return Les statistiques de l'utilisateur demandé
     */
    @GetMapping("/user/{username}/stats")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<?> getUserStatsByUsername(@PathVariable String username) {
        logger.info("Stats requested for username: {}", username);
        try {
            return userService.getUserByUsername(username)
                    .map(user -> new UserStatsDTO(
                            user.getId(),
                            user.getAge(),
                            user.getGender(),
                            user.getGamesPlayed(),
                            user.getVictories(),
                            user.getTotalScore()))
                    .map(ResponseEntity::ok)
                    .orElse(ResponseEntity.notFound().build());
        } catch (Exception e) {
            logger.error("Error retrieving user stats for {}: {}", username, e.getMessage(), e);
            return ResponseEntity.badRequest().body(new MessageDTO("Error retrieving user statistics"));
        }
    }

    /**
     * @brief Change le mot de passe de l'utilisateur actuel
     * 
     * Vérifie que le mot de passe actuel est correct, que le nouveau mot de passe 
     * et sa confirmation correspondent, puis met à jour le mot de passe.
     * 
     * @param userDetails Les détails de l'utilisateur authentifié
     * @param changePasswordRequest Les informations de changement de mot de passe
     * @return Un message de succès ou d'erreur
     */
    @PutMapping("/change-password")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<?> changePassword(
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @Valid @RequestBody ChangePasswordDTO changePasswordRequest) {
        
        logger.info("Password change requested for user ID: {}", userDetails.getId());
        
        try {
            // Récupérer l'utilisateur actuel
            User user = userService.getUserByIdOrThrow(userDetails.getId());
            
            // Vérifier que le mot de passe actuel est correct
            if (!passwordEncoder.matches(changePasswordRequest.getCurrentPassword(), user.getPassword())) {
                logger.warn("Password change failed: current password doesn't match for user ID: {}", userDetails.getId());
                return ResponseEntity
                        .badRequest()
                        .body(new MessageDTO("Le mot de passe actuel est incorrect"));
            }
            
            // Vérifier que le nouveau mot de passe et la confirmation correspondent
            if (!changePasswordRequest.getNewPassword().equals(changePasswordRequest.getConfirmPassword())) {
                logger.warn("Password change failed: new password and confirmation don't match for user ID: {}", userDetails.getId());
                return ResponseEntity
                        .badRequest()
                        .body(new MessageDTO("Le nouveau mot de passe et sa confirmation ne correspondent pas"));
            }
            
            // Mettre à jour le mot de passe
            user.setPassword(changePasswordRequest.getNewPassword());
            userService.updateUser(user.getId(), user);
            
            // Générer un nouveau cookie JWT pour actualiser la session
            ResponseCookie jwtCookie = jwtUtils.generateJwtCookie(userDetails);
            
            logger.info("Password changed successfully for user ID: {}", userDetails.getId());
            
            // Retourner un message de succès avec le nouveau cookie
            return ResponseEntity.ok()
                    .header(HttpHeaders.SET_COOKIE, jwtCookie.toString())
                    .body(new MessageDTO("Mot de passe modifié avec succès"));
            
        } catch (Exception e) {
            logger.error("Error changing password for user ID {}: {}", userDetails.getId(), e.getMessage(), e);
            return ResponseEntity
                    .badRequest()
                    .body(new MessageDTO("Erreur lors du changement de mot de passe: " + e.getMessage()));
        }
    }
} 