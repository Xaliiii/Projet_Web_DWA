package org.example.controller.grid;

import lombok.RequiredArgsConstructor;
import org.example.dto.grid.ImageCreationDTO;
import org.example.dto.grid.ImageDTO;
import org.example.dto.grid.ImageListDTO;
import org.example.service.grid.ImageService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Contrôleur REST pour la gestion des images
 */
@RestController
@RequestMapping("/api/images")
@RequiredArgsConstructor
public class ImageController {

    private static final Logger logger = LoggerFactory.getLogger(ImageController.class);

    private final ImageService imageService;
    private final Environment environment;

    @Value("${app.upload.dir}")
    private String uploadBaseDir;

    @GetMapping("/personnalisees/{username}/{category}/{filename:.+}")
    public ResponseEntity<Resource> getImageFile(
            @PathVariable String username,
            @PathVariable String category,
            @PathVariable String filename) {

        try {
            logger.info("Demande d'accès à l'image: {}/{}/{}", username, category, filename);
            logger.info("Répertoire de base pour les uploads: {}", uploadBaseDir);
            
            Path filePath = Paths.get(uploadBaseDir, "personnalisees", username, category, filename);
            logger.info("Chemin complet du fichier: {}", filePath.toAbsolutePath());

            if (!Files.exists(filePath)) {
                logger.warn("Fichier non trouvé: {}", filePath.toAbsolutePath());
                return ResponseEntity.notFound().build();
            }

            Resource resource = new UrlResource(filePath.toUri());
            if (!resource.exists() || !resource.isReadable()) {
                logger.warn("Fichier non accessible: {}", filePath.toAbsolutePath());
                return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
            }
            
            String contentType = Files.probeContentType(filePath);
            if (contentType == null) {
                contentType = "application/octet-stream";
            }
            
            logger.info("Fichier trouvé et accessible: {} (type: {})", filePath.toAbsolutePath(), contentType);

            return ResponseEntity.ok()
                    .contentType(MediaType.parseMediaType(contentType))
                    .body(resource);

        } catch (IOException e) {
            logger.error("Erreur lors de la lecture du fichier image : {}", e.getMessage(), e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }

    
    /**
     * Récupère une image par son ID
     */
    @GetMapping("/{id}")
    public ResponseEntity<ImageDTO> getImageById(@PathVariable Long id) {
        logger.info("Récupération de l'image avec ID: {}", id);
        try {
            ImageDTO image = imageService.getImageById(id);
            return ResponseEntity.ok(image);
        } catch (Exception e) {
            logger.error("Erreur lors de la récupération de l'image: {}", e.getMessage());
            return ResponseEntity.notFound().build();
        }
    }
    
    
    /**
     * Récupère toutes les images d'une catégorie
     */
    @GetMapping("/category/{category}")
    public ResponseEntity<ImageListDTO> getImagesByCategory(
            @PathVariable String category,
            @RequestParam(required = false) Long creatorId) {
        logger.info("Réception d'une requête pour les images de la catégorie: {} {}", 
                   category, creatorId != null ? " pour le créateur: " + creatorId : "");
        try {
            ImageListDTO images = imageService.getImagesByCategory(category, creatorId);
            logger.info("Retour de {} images pour la catégorie '{}'", 
                        images.getImages() != null ? images.getImages().size() : 0, 
                        category);
            return ResponseEntity.ok(images);
        } catch (Exception e) {
            logger.error("Erreur lors de la récupération des images: {}", e.getMessage(), e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }
    
    /**
     * Récupère la liste de toutes les catégories disponibles
     */
    @GetMapping("/categories")
    public ResponseEntity<Map<String, List<String>>> getAllCategories(
            @RequestParam(required = false) Long creatorId) {
        logger.info("Récupération de toutes les catégories d'images {}", 
                  creatorId != null ? " pour le créateur: " + creatorId : "");
        try {
            List<String> categories = imageService.getAllCategories(creatorId);
            Map<String, List<String>> response = new HashMap<>();
            response.put("categories", categories);
            
            logger.info("{} catégories trouvées", categories.size());
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            logger.error("Erreur lors de la récupération des catégories: {}", e.getMessage(), e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }
    
    /**
     * Crée une nouvelle catégorie d'images
     */
    @PostMapping("/categories")
    public ResponseEntity<?> createCategory(@RequestBody Map<String, String> request) {
        String categoryName = request.get("name");
        logger.info("Création d'une nouvelle catégorie: {}", categoryName);
        
        if (categoryName == null || categoryName.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(
                Map.of("success", false, "message", "Le nom de la catégorie est requis")
            );
        }
        
        try {
            boolean created = imageService.createCategory(categoryName);
            
            if (created) {
                return ResponseEntity.status(HttpStatus.CREATED).body(
                    Map.of("success", true, "message", "Catégorie créée avec succès")
                );
            } else {
                return ResponseEntity.status(HttpStatus.CONFLICT).body(
                    Map.of("success", false, "message", "Cette catégorie existe déjà")
                );
            }
        } catch (Exception e) {
            logger.error("Erreur lors de la création de la catégorie: {}", e.getMessage(), e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                Map.of("success", false, "message", "Erreur lors de la création de la catégorie: " + e.getMessage())
            );
        }
    }
    
    /**
     * Récupère toutes les images d'une grille
     */
    @GetMapping("/grid/{gridId}")
    public ResponseEntity<ImageListDTO> getImagesForGrid(@PathVariable Integer gridId) {
        logger.info("Récupération des images pour la grille ID: {}", gridId);
        
        try {
            if (!imageService.hasImages(gridId)) {
                logger.warn("La grille {} n'a pas d'images", gridId);
                return ResponseEntity.ok(new ImageListDTO(false, "La grille n'a pas d'images", null, 0));
            }
            
            ImageListDTO images = imageService.getImagesForGrid(gridId);
            return ResponseEntity.ok(images);
        } catch (Exception e) {
            logger.error("Erreur lors de la récupération des images: {}", e.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }
    
    /**
     * Crée une nouvelle image
     */
    @PostMapping
    public ResponseEntity<ImageDTO> createImage(@RequestBody ImageCreationDTO imageDTO) {
        logger.info("Création d'une nouvelle image: {}", imageDTO.getName());
        try {
            ImageDTO createdImage = imageService.createImage(imageDTO);
            return ResponseEntity.status(HttpStatus.CREATED).body(createdImage);
        } catch (Exception e) {
            logger.error("Erreur lors de la création de l'image: {}", e.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }
    
    /**
     * Télécharge une image
     */
    @PostMapping("/upload")
    public ResponseEntity<?> uploadImage(
            @RequestParam("file") MultipartFile file,
            @RequestParam("name") String name,
            @RequestParam("category") String category,
            @RequestParam(value = "position", required = false) Integer position) {
        
        logger.info("Réception d'une requête d'upload d'image: nom='{}', catégorie='{}', taille={}",
                   name, category, file.getSize());
        logger.info("Type de contenu: {}, nom original: {}", 
                   file.getContentType(), file.getOriginalFilename());
        
        // Vérifier si nous sommes en mode production
        boolean isProd = Arrays.asList(environment.getActiveProfiles()).contains("prod");
        logger.info("Mode d'exécution: {}", isProd ? "production" : "développement");
        logger.info("Répertoire d'upload configuré: {}", uploadBaseDir);
        
        if (file.isEmpty()) {
            logger.error("Fichier vide reçu dans la requête d'upload");
            return ResponseEntity.badRequest().body(
                new HashMap<String, String>() {{
                    put("success", "false");
                    put("message", "Le fichier est vide");
                }}
            );
        }
        
        try {
            // Récupérer l'utilisateur connecté
            Long userId = null;
            try {
                org.springframework.security.core.Authentication authentication = 
                    org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
                
                if (authentication != null && authentication.isAuthenticated() && 
                    !authentication.getName().equals("anonymousUser")) {
                    // Utilisateur connecté, récupérer son ID
                    org.example.security.services.user.impl.UserDetailsImpl userDetails = 
                        (org.example.security.services.user.impl.UserDetailsImpl) authentication.getPrincipal();
                    userId = userDetails.getId();
                    logger.info("Utilisateur connecté: id={}, username={}", userId, userDetails.getUsername());
                } else {
                    logger.info("Aucun utilisateur connecté, l'image sera sans propriétaire");
                }
            } catch (Exception e) {
                logger.warn("Erreur lors de la récupération de l'utilisateur: {}", e.getMessage());
            }
            
            logger.info("Appel du service pour l'upload de l'image avec userId={}", userId);
            ImageDTO uploadedImage = imageService.uploadImage(file, name, category, position, userId);
            
            logger.info("Upload réussi: image id={}, nom='{}', url='{}'", 
                      uploadedImage.getId(), uploadedImage.getName(), uploadedImage.getImageUrl());
            return ResponseEntity.status(HttpStatus.CREATED).body(uploadedImage);
        } catch (org.springframework.web.server.ResponseStatusException e) {
            if (e.getStatusCode() == HttpStatus.CONFLICT) {
                return ResponseEntity.status(HttpStatus.CONFLICT).body(
                    new HashMap<String, String>() {{
                        put("success", "false");
                        put("message", e.getReason());
                    }}
                );
            }
            throw e;
        } catch (Exception e) {
            logger.error("Exception lors du téléchargement de l'image: {}", e.getMessage(), e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                new HashMap<String, String>() {{
                    put("success", "false");
                    put("message", "Erreur lors du téléchargement de l'image: " + e.getMessage());
                }}
            );
        }
    }
}