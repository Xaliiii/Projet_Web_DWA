package org.example.controller.grid;

import lombok.RequiredArgsConstructor;
import org.example.dto.auth.MessageDTO;
import org.example.dto.grid.GridDTO;
import org.example.dto.grid.GridListDTO;
import org.example.dto.grid.GridCreationDTO;
import org.example.security.services.user.impl.UserDetailsImpl;
import org.example.service.grid.GridService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

/**
 * Contrôleur pour la gestion des grilles
 */
@CrossOrigin(origins = "${spring.web.cors.allowed-origins}", maxAge = 3600)
@RestController
@RequestMapping("/api/grids")
@RequiredArgsConstructor
public class GridController {

    private static final Logger logger = LoggerFactory.getLogger(GridController.class);
    
    private final GridService gridService;
    
    /**
     * Récupère toutes les grilles disponibles
     * @param keyword Mot-clé de recherche optionnel
     * @param creatorId ID du créateur pour filtrer les grilles personnalisées
     * @return Liste des grilles disponibles
     */
    @GetMapping
    public ResponseEntity<GridListDTO> getAllGrids(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long creatorId) {
        logger.info("Récupération des grilles" + (keyword != null ? " avec le mot-clé: " + keyword : "")
                + (creatorId != null ? " pour le créateur: " + creatorId : ""));
        
        // Si creatorId est spécifié, on récupère les grilles par défaut + celles du créateur
        // Sinon, on récupère toutes les grilles disponibles
        return ResponseEntity.ok(gridService.getGrids(keyword, null, creatorId, false));
    }
    
    /**
     * Récupère une grille par son ID
     * @param id L'ID de la grille
     * @param detailed Si true, renvoie les détails complets de la grille
     * @return La grille trouvée
     */
    @GetMapping("/{id}")
    public ResponseEntity<GridDTO> getGridById(
            @PathVariable Integer id,
            @RequestParam(required = false, defaultValue = "false") boolean detailed) {
        
        logger.info("Récupération de la grille avec l'ID: {}", id);
        try {
            GridDTO grid = gridService.getGridById(id);
            return ResponseEntity.ok(grid);
        } catch (Exception e) {
            logger.error("Erreur lors de la récupération de la grille: {}", e.getMessage());
            return ResponseEntity.notFound().build();
        }
    }
    
    /**
     * Initialise ou réinitialise les grilles par défaut
     * @return Message de succès ou d'erreur
     */
    @PostMapping("/initialize-defaults")
    public ResponseEntity<MessageDTO> initializeDefaultGrids() {
        logger.info("Demande d'initialisation des grilles par défaut");
        try {
            boolean success = gridService.initializeDefaultGrids(true);
            if (success) {
                return ResponseEntity.ok(new MessageDTO("Grilles par défaut initialisées avec succès"));
            } else {
                return ResponseEntity.ok(new MessageDTO("Les grilles par défaut existent déjà"));
            }
        } catch (Exception e) {
            logger.error("Erreur lors de l'initialisation des grilles par défaut", e);
            return ResponseEntity.status(500).body(new MessageDTO("Erreur lors de l'initialisation des grilles par défaut: " + e.getMessage()));
        }
    }
    
    /**
     * Récupère les grilles personnalisées de l'utilisateur connecté
     * @param userDetails Les détails de l'utilisateur authentifié
     * @return Liste des grilles personnalisées de l'utilisateur
     */
    @GetMapping("/custom")
    public ResponseEntity<GridListDTO> getUserCustomGrids(@AuthenticationPrincipal UserDetailsImpl userDetails) {
        if (userDetails == null) {
            logger.info("Utilisateur non authentifié, renvoi de la liste vide");
            return ResponseEntity.ok(new GridListDTO());
        }
        
        logger.info("Récupération des grilles personnalisées pour l'utilisateur: {}", userDetails.getUsername());
        return ResponseEntity.ok(gridService.getGrids(null, null, userDetails.getId(), false));
    }
    
    /**
     * Crée une nouvelle grille personnalisée
     * @param gridCreationDTO Les données de la grille à créer
     * @param userDetails Les détails de l'utilisateur authentifié (peut être null)
     * @return La grille créée
     */
    @PostMapping
    public ResponseEntity<GridDTO> createGrid(
            @RequestBody GridCreationDTO gridCreationDTO,
            @AuthenticationPrincipal UserDetailsImpl userDetails) {
        
        Long userId = null;
        if (userDetails != null) {
            userId = userDetails.getId();
            logger.info("Création d'une grille personnalisée par l'utilisateur: {}", userDetails.getUsername());
        } else {
            logger.info("Création d'une grille personnalisée par un utilisateur anonyme");
        }
        
        // Assurer que la grille est marquée comme personnalisée
        gridCreationDTO.setIsCustom(true);
        
        try {
            GridDTO createdGrid = gridService.createGrid(gridCreationDTO, userId);
            return ResponseEntity.ok(createdGrid);
        } catch (Exception e) {
            logger.error("Erreur lors de la création de la grille: {}", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).build();
        }
    }
    
    /**
     * Crée une nouvelle grille personnalisée (endpoint alternatif pour la compatibilité avec le frontend)
     * @param gridCreationDTO Les données de la grille à créer
     * @param userDetails Les détails de l'utilisateur authentifié (peut être null)
     * @return La grille créée
     */
    @PostMapping("/create")
    public ResponseEntity<GridDTO> createGridAlternative(
            @RequestBody GridCreationDTO gridCreationDTO,
            @AuthenticationPrincipal UserDetailsImpl userDetails) {
        
        Long userId = null;
        if (userDetails != null) {
            userId = userDetails.getId();
            logger.info("Création d'une grille personnalisée (via /create) par l'utilisateur: {}", userDetails.getUsername());
        } else {
            logger.info("Création d'une grille personnalisée (via /create) par un utilisateur anonyme");
        }
        
        // Assurer que la grille est marquée comme personnalisée
        gridCreationDTO.setIsCustom(true);
        
        try {
            GridDTO createdGrid = gridService.createGrid(gridCreationDTO, userId);
            return ResponseEntity.ok(createdGrid);
        } catch (Exception e) {
            logger.error("Erreur lors de la création de la grille: {}", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).build();
        }
    }
    
    /**
     * Met à jour une grille personnalisée existante
     * @param id L'ID de la grille à mettre à jour
     * @param gridDTO Les nouvelles données de la grille
     * @param userDetails Les détails de l'utilisateur authentifié
     * @return La grille mise à jour
     */
    @PutMapping("/{id}")
    public ResponseEntity<GridDTO> updateGrid(
            @PathVariable Integer id,
            @RequestBody GridDTO gridDTO,
            @AuthenticationPrincipal UserDetailsImpl userDetails) {
        
        Long userId = userDetails != null ? userDetails.getId() : null;
        String username = userDetails != null ? userDetails.getUsername() : "anonymous";
        
        logger.info("Mise à jour de la grille personnalisée {} par l'utilisateur: {}", id, username);
        
        try {
            GridDTO updatedGrid = gridService.updateGrid(id, gridDTO, userId);
            return ResponseEntity.ok(updatedGrid);
        } catch (Exception e) {
            logger.error("Erreur lors de la mise à jour de la grille: {}", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).build();
        }
    }
    
    /**
     * Supprime une grille personnalisée
     * @param id L'ID de la grille à supprimer
     * @param userDetails Les détails de l'utilisateur authentifié
     * @return Message de succès ou d'erreur
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<MessageDTO> deleteGrid(
            @PathVariable Integer id,
            @AuthenticationPrincipal UserDetailsImpl userDetails) {
        
        Long userId = userDetails != null ? userDetails.getId() : null;
        String username = userDetails != null ? userDetails.getUsername() : "anonymous";
        
        logger.info("Suppression de la grille personnalisée {} par l'utilisateur: {}", id, username);
        
        try {
            boolean deleted = gridService.deleteGrid(id, userId);
            if (deleted) {
                return ResponseEntity.ok(new MessageDTO("Grille supprimée avec succès"));
            } else {
                return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(new MessageDTO("Échec de la suppression de la grille"));
            }
        } catch (Exception e) {
            logger.error("Erreur lors de la suppression de la grille: {}", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(new MessageDTO(e.getMessage()));
        }
    }
    
    /**
     * Télécharge une image pour une grille personnalisée
     * @param id L'ID de la grille
     * @param position La position de l'image dans la grille
     * @param file Le fichier image à télécharger
     * @param userDetails Les détails de l'utilisateur authentifié
     * @return Le chemin de l'image téléchargée
     */
    @PostMapping("/{id}/images")
    public ResponseEntity<Object> uploadGridImage(
            @PathVariable Integer id,
            @RequestParam("position") Integer position,
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal UserDetailsImpl userDetails) {
        
        Long userId = userDetails != null ? userDetails.getId() : null;
        String username = userDetails != null ? userDetails.getUsername() : "anonymous";
        
        logger.info("Téléchargement d'une image pour la grille {} à la position {} par l'utilisateur: {}", 
                id, position, username);
        
        try {
            Object result = gridService.manageGridImage(id, null, position, file, userId, "add");
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            logger.error("Erreur lors du téléchargement de l'image: {}", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(new MessageDTO(e.getMessage()));
        }
    }
    
    /**
     * Ajoute une image existante à une grille
     * @param id L'ID de la grille
     * @param imageId L'ID de l'image à ajouter
     * @param userDetails Les détails de l'utilisateur authentifié
     * @return La grille mise à jour
     */
    @PostMapping("/{id}/image/{imageId}")
    public ResponseEntity<Object> addImageToGrid(
            @PathVariable Integer id,
            @PathVariable Long imageId,
            @AuthenticationPrincipal UserDetailsImpl userDetails) {
        
        Long userId = userDetails != null ? userDetails.getId() : null;
        String username = userDetails != null ? userDetails.getUsername() : "anonymous";
        
        logger.info("Ajout de l'image ID: {} à la grille ID: {} par l'utilisateur: {}", 
                imageId, id, username);
        
        try {
            Object result = gridService.manageGridImage(id, imageId, null, null, userId, "add");
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            logger.error("Erreur lors de l'ajout de l'image à la grille: {}", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(new MessageDTO(e.getMessage()));
        }
    }
}
