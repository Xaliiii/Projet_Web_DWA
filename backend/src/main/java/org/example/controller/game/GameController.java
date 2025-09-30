package org.example.controller.game;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.example.dto.auth.MessageDTO;
import org.example.dto.game.GameCreationDTO;
import org.example.dto.game.GameDTO;
import org.example.dto.game.GameListDTO;
import org.example.dto.game.GamePasswordVerificationDTO;
import org.example.model.Game;
import org.example.model.User;
import org.example.payload.request.PasswordVerificationRequest;
import org.example.payload.response.PasswordVerificationResponse;
import org.example.security.services.user.impl.UserDetailsImpl;
import org.example.service.game.GameService;
import org.example.service.user.UserService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Contrôleur pour la gestion des parties
 */
@CrossOrigin(
    origins = "${spring.web.cors.allowed-origins}", 
    maxAge = 3600,
    allowCredentials = "true"
)
@RestController
@RequestMapping("/api/games")
@RequiredArgsConstructor
public class GameController {

    private static final Logger logger = LoggerFactory.getLogger(GameController.class);
    
    private final GameService gameService;
    private final UserService userService;
    
    /**
     * Créer une nouvelle partie
     * @param gameCreationDTO Les données de la partie à créer
     * @param userDetails Les détails de l'utilisateur authentifié
     * @return La partie créée
     */
    @PostMapping("/create")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<?> createGame(
            @Valid @RequestBody GameCreationDTO gameCreationDTO,
            @AuthenticationPrincipal UserDetailsImpl userDetails) {
        
        try {
            if (userDetails == null) {
                logger.error("Utilisateur non authentifie ou session expiree");
                return ResponseEntity.status(401).body(new MessageDTO("Utilisateur non authentifie ou session expiree"));
            }
            
            logger.info("Creation d'une partie demandee par l'utilisateur: {}", userDetails.getUsername());
            logger.info("Donnees recues: {}", gameCreationDTO);
            
            User creator = userService.getUserByIdOrThrow(userDetails.getId());
            Game createdGame = gameService.createGame(gameCreationDTO, creator);
            
            return ResponseEntity.ok(GameDTO.fromEntity(createdGame));
        } catch (Exception e) {
            logger.error("Erreur lors de la creation de la partie: {}", e.getMessage(), e);
            return ResponseEntity.badRequest().body(new MessageDTO("Erreur lors de la creation de la partie: " + e.getMessage()));
        }
    }
    
    /**
     * Récupère une partie par son ID
     * @param id L'ID de la partie
     * @return La partie trouvée
     */
    @GetMapping("/{id}")
    public ResponseEntity<?> getGameById(@PathVariable Long id) {
        try {
            logger.info("Recuperation de la partie avec l'ID: {}", id);
            
            return gameService.getGameById(id)
                    .map(game -> ResponseEntity.ok(GameDTO.fromEntity(game)))
                    .orElse(ResponseEntity.notFound().build());
        } catch (Exception e) {
            logger.error("Erreur lors de la recuperation de la partie: {}", e.getMessage(), e);
            return ResponseEntity.badRequest().body(new MessageDTO("Erreur lors de la recuperation de la partie: " + e.getMessage()));
        }
    }
    
    /**
     * Récupère toutes les parties publiques en attente
     * @return Liste des parties publiques en attente
     */
    @GetMapping("/public")
    public ResponseEntity<?> getPublicGames() {
        try {
            logger.info("Recuperation des parties publiques en attente");
            
            List<Game> games = gameService.getPublicWaitingGames();
            return ResponseEntity.ok(createGameListDTO(games));
        } catch (Exception e) {
            logger.error("Erreur lors de la recuperation des parties publiques: {}", e.getMessage(), e);
            return ResponseEntity.badRequest().body(new MessageDTO("Erreur lors de la recuperation des parties publiques: " + e.getMessage()));
        }
    }
    
    /**
     * Récupère toutes les parties en attente (publiques et privées)
     * @return Liste de toutes les parties en attente
     */
    @GetMapping("/waiting")
    public ResponseEntity<?> getAllWaitingGames() {
        try {
            logger.info("Recuperation de toutes les parties en attente");
            
            List<Game> games = gameService.getAllWaitingGames();
            return ResponseEntity.ok(createGameListDTO(games));
        } catch (Exception e) {
            logger.error("Erreur lors de la recuperation des parties en attente: {}", e.getMessage(), e);
            return ResponseEntity.badRequest().body(new MessageDTO("Erreur lors de la recuperation des parties en attente: " + e.getMessage()));
        }
    }
    
    /**
     * Récupère les parties créées par l'utilisateur authentifié
     * @param userDetails Les détails de l'utilisateur authentifié
     * @return Liste des parties créées par l'utilisateur
     */
    @GetMapping("/user")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<?> getUserGames(@AuthenticationPrincipal UserDetailsImpl userDetails) {
        try {
            logger.info("Recuperation des parties de l'utilisateur: {}", userDetails.getUsername());
            
            User creator = userService.getUserByIdOrThrow(userDetails.getId());
            List<Game> games = gameService.getGamesByCreator(creator);
            
            return ResponseEntity.ok(createGameListDTO(games));
        } catch (Exception e) {
            logger.error("Erreur lors de la recuperation des parties de l'utilisateur: {}", e.getMessage(), e);
            return ResponseEntity.badRequest().body(new MessageDTO("Erreur lors de la recuperation des parties: " + e.getMessage()));
        }
    }
    
    /**
     * Met à jour le statut d'une partie
     * @param id L'ID de la partie
     * @param status Le nouveau statut
     * @param userDetails Les détails de l'utilisateur authentifié
     * @return La partie mise à jour
     */
    @PutMapping("/{id}/status")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<?> updateGameStatus(
            @PathVariable Long id,
            @RequestParam String status,
            @AuthenticationPrincipal UserDetailsImpl userDetails) {
        
        try {
            logger.info("Mise a jour du statut de la partie {} a {}, par l'utilisateur: {}", 
                    id, status, userDetails.getUsername());
            
            // Déléguer la vérification d'autorisation au service plutôt que de la faire dans le contrôleur
            Game updatedGame = gameService.updateGameStatusWithAuth(id, status, userDetails.getId());
            return ResponseEntity.ok(GameDTO.fromEntity(updatedGame));
        } catch (Exception e) {
            logger.error("Erreur lors de la mise a jour du statut de la partie: {}", e.getMessage(), e);
            return ResponseEntity.badRequest().body(new MessageDTO("Erreur lors de la mise a jour du statut: " + e.getMessage()));
        }
    }
    
    /**
     * Vérifie si le mot de passe fourni est valide pour la partie donnée
     * Version simplifiée sans authentification requise, accessible publiquement
     * @param gameId L'identifiant de la partie
     * @param passwordRequest Le DTO contenant le mot de passe à vérifier
     * @return Un DTO indiquant si le mot de passe est valide
     */
    @PostMapping("/{gameId}/verify-password")
    @CrossOrigin(origins = "*", allowedHeaders = "*", allowCredentials = "false")
    public ResponseEntity<Map<String, Object>> verifyGamePassword(
            @PathVariable Long gameId,
            @RequestBody PasswordVerificationRequest passwordRequest) {
        
        logger.info("Tentative de vérification du mot de passe pour la partie {}", gameId);
        logger.debug("Mot de passe fourni: {}", passwordRequest.getPassword());
        
        Map<String, Object> response = new HashMap<>();
        
        try {
            // Chercher la partie
            Optional<Game> gameOpt = gameService.getGameById(gameId);
            
            logger.info("Partie trouvée: {}", gameOpt.isPresent());
            
            if (gameOpt.isEmpty()) {
                response.put("valid", false);
                response.put("message", "Partie non trouvée");
                logger.warn("Partie {} non trouvée lors de la vérification du mot de passe", gameId);
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(response);
            }
            
            Game game = gameOpt.get();
            
            // Si la partie n'est pas privée, pas besoin de mot de passe
            logger.info("La partie {} est privée: {}", gameId, game.getIsPrivate());
            
            if (!game.getIsPrivate()) {
                response.put("valid", true);
                response.put("message", "Partie publique, pas de vérification nécessaire");
                return ResponseEntity.ok(response);
            }
            
            // Vérifier le mot de passe directement
            String gamePassword = game.getGamePassword();
            String providedPassword = passwordRequest.getPassword();
            
            logger.debug("Mot de passe de la partie: [{}], Mot de passe fourni: [{}]", 
                    gamePassword != null ? "Non vide" : "Vide", 
                    providedPassword != null ? "Non vide" : "Vide");
            
            boolean isValid = (gamePassword != null && gamePassword.equals(providedPassword));
            
            logger.info("Résultat de la vérification: {}", isValid ? "Valide" : "Invalide");
            
            response.put("valid", isValid);
            response.put("message", isValid ? "Mot de passe valide" : "Mot de passe incorrect");
            
            return ResponseEntity.ok(response);
            
        } catch (Exception e) {
            logger.error("Erreur lors de la vérification du mot de passe pour la partie {}: {}", gameId, e.getMessage(), e);
            response.put("valid", false);
            response.put("message", "Erreur serveur: " + e.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(response);
        }
    }
    
    /**
     * Récupère une partie par son ID directement en tant qu'objet Game
     * @param gameId L'ID de la partie
     * @return L'objet Game correspondant
     */
    @GetMapping("/{gameId}/direct")
    public ResponseEntity<Game> getGameByIdDirect(@PathVariable Long gameId) {
        try {
            // Accès à l'implémentation directe, retourne l'objet Game ou lève une exception
            Game game = gameService.getGameByIdOrThrow(gameId);
            return ResponseEntity.ok(game);
        } catch (Exception e) {
            logger.error("Erreur lors de la récupération de la partie {}: {}", gameId, e.getMessage());
            return ResponseEntity.notFound().build();
        }
    }
    
    /**
     * Récupère les informations d'une partie par son ID - version publique accessible sans authentification
     * Cet endpoint est conçu spécifiquement pour les scénarios où nous avons besoin d'informations sur une partie
     * sans être authentifié, comme lors de la vérification de l'accès
     * 
     * @param gameId L'ID de la partie
     * @return Les informations de base sur la partie ou une erreur si non trouvée
     */
    @GetMapping("/{gameId}/public-info")
    @CrossOrigin(origins = "*", allowedHeaders = "*", allowCredentials = "false")
    public ResponseEntity<Map<String, Object>> getGamePublicInfo(@PathVariable Long gameId) {
        logger.info("Demande d'informations publiques pour la partie {}", gameId);
        
        Map<String, Object> response = new HashMap<>();
        
        try {
            Optional<Game> gameOpt = gameService.getGameById(gameId);
            
            if (gameOpt.isEmpty()) {
                response.put("success", false);
                response.put("message", "Partie non trouvée");
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(response);
            }
            
            Game game = gameOpt.get();
            
            // Renvoyer uniquement les informations non sensibles
            response.put("success", true);
            response.put("id", game.getId());
            response.put("name", game.getName());
            response.put("isPrivate", game.getIsPrivate());
            response.put("status", game.getStatus().toString());
            response.put("creatorUsername", game.getCreator() != null ? game.getCreator().getUsername() : null);
            response.put("gridName", game.getGrid() != null ? game.getGrid().getName() : null);
            response.put("numRounds", game.getNumRounds());
            response.put("numTurns", game.getNumTurns());
            response.put("creationDate", game.getCreationDate());
            
            return ResponseEntity.ok(response);
            
        } catch (Exception e) {
            logger.error("Erreur lors de la récupération des informations publiques de la partie {}: {}", gameId, e.getMessage(), e);
            response.put("success", false);
            response.put("message", "Erreur serveur: " + e.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(response);
        }
    }
    
    /**
     * Crée un DTO GameListDTO à partir d'une liste de Games sans utiliser les collections lazy
     * @param games Liste des parties
     * @return GameListDTO préparé
     */
    private GameListDTO createGameListDTO(List<Game> games) {
        if (games == null) {
            return new GameListDTO(new ArrayList<>(), 0);
        }
        
        List<GameDTO> gameDTOs = new ArrayList<>();
        
        for (Game game : games) {
            GameDTO dto = new GameDTO();
            dto.setId(game.getId());
            dto.setName(game.getName());
            dto.setNumRounds(game.getNumRounds());
            dto.setNumTurns(game.getNumTurns());
            
            if (game.getGrid() != null) {
                dto.setGridId(game.getGrid().getId().intValue());
                dto.setGridName(game.getGrid().getName());
            }
            
            dto.setIsPrivate(game.getIsPrivate());
            
            if (game.getCreator() != null) {
                dto.setCreatorUsername(game.getCreator().getUsername());
            }
            
            dto.setCreationDate(game.getCreationDate());
            dto.setStatus(game.getStatus());
            
            // On ne charge pas les participations ici pour éviter les lazy loading exceptions
            gameDTOs.add(dto);
        }
        
        return new GameListDTO(gameDTOs, gameDTOs.size());
    }
}