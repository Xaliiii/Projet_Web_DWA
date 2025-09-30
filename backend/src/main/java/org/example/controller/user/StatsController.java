package org.example.controller.user;

import lombok.RequiredArgsConstructor;
import org.example.dto.MessageResponse;
import org.example.dto.stats.UserStatsRequest;
import org.example.service.user.UserService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/**
 * @brief Contrôleur pour la gestion des statistiques des utilisateurs
 * 
 * Ce contrôleur gère les opérations liées aux statistiques des utilisateurs
 * comme la mise à jour des victoires et du nombre de parties jouées.
 */
@CrossOrigin(origins = "${spring.web.cors.allowed-origins}", maxAge = 3600, allowCredentials = "true")
@RestController
@RequestMapping("/api/stats")
@RequiredArgsConstructor
public class StatsController {

    private static final Logger logger = LoggerFactory.getLogger(StatsController.class);

    private final UserService userService;

    /**
     * @brief Met à jour les statistiques d'un utilisateur après une partie (via POST)
     * 
     * Cette méthode met à jour les statistiques d'un utilisateur en incrémentant
     * le nombre de parties jouées et, si l'utilisateur a gagné, le nombre de victoires.
     * 
     * @param request Contient les informations sur l'utilisateur et s'il a gagné
     * @return Réponse indiquant si la mise à jour a réussi
     */
    @CrossOrigin(origins = "${spring.web.cors.allowed-origins}", allowCredentials = "true")
    @PostMapping("/update")
    public ResponseEntity<MessageResponse> updateUserStats(@RequestBody UserStatsRequest request) {
        logger.info("Mise à jour des statistiques pour l'utilisateur: {}, victoire: {}", 
                request.getUsername(), request.isWinner());
        
        try {
            userService.updateUserStats(request.getUsername(), request.isWinner());
            return ResponseEntity.ok(new MessageResponse("Statistiques mises à jour avec succès"));
        } catch (Exception e) {
            logger.error("Erreur lors de la mise à jour des statistiques:", e);
            return ResponseEntity.badRequest().body(new MessageResponse("Erreur lors de la mise à jour des statistiques: " + e.getMessage()));
        }
    }
    
    /**
     * @brief Met à jour les statistiques d'un utilisateur après une partie (via GET)
     * 
     * Méthode alternative utilisant GET avec des paramètres de requête au lieu de POST avec un corps JSON.
     * 
     * @param username Nom d'utilisateur du joueur
     * @param winner Indique si le joueur a gagné la partie
     * @return Réponse indiquant si la mise à jour a réussi
     */
    @CrossOrigin(origins = "${spring.web.cors.allowed-origins}", allowCredentials = "true")
    @GetMapping("/update")
    public ResponseEntity<MessageResponse> updateUserStatsGet(
            @RequestParam String username, 
            @RequestParam boolean winner) {
        
        logger.info("Mise à jour des statistiques (via GET) pour l'utilisateur: {}, victoire: {}", 
                username, winner);
        
        try {
            userService.updateUserStats(username, winner);
            return ResponseEntity.ok(new MessageResponse("Statistiques mises à jour avec succès"));
        } catch (Exception e) {
            logger.error("Erreur lors de la mise à jour des statistiques:", e);
            return ResponseEntity.badRequest().body(new MessageResponse("Erreur lors de la mise à jour des statistiques: " + e.getMessage()));
        }
    }
} 