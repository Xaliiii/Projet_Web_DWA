package org.example.service.grid.impl;

import lombok.RequiredArgsConstructor;
import org.example.dto.grid.GridCreationDTO;
import org.example.dto.grid.GridDTO;
import org.example.dto.grid.GridListDTO;
import org.example.dto.grid.ImageDTO;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;
import java.util.Optional;
import java.util.Set;
import java.util.HashSet;

import org.example.model.Grid;
import org.example.model.Image;
import org.example.model.User;
import org.example.repository.GridRepository;
import org.example.repository.ImageRepository;
import org.example.repository.UserRepository;
import org.example.service.grid.GridService;
import org.example.service.grid.ImageService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.example.utils.GridUtils;
import org.example.model.GridImage;

/**
 * Implémentation du service de gestion des grilles
 */
@Service
@RequiredArgsConstructor
public class GridServiceImpl implements GridService {
    
    private final GridRepository gridRepository;
    private final UserRepository userRepository;
    private final ImageRepository imageRepository;
    private final ImageService imageService;
    
    @Value("${app.images.custom-dir:src/main/resources/static/images/personnalisees}")
    private String customImagesDir;
    
    private static final Logger logger = LoggerFactory.getLogger(GridServiceImpl.class);
    
    /**
     * Récupère des grilles selon divers critères
     */
    @Override
    @Transactional(readOnly = true)
    public GridListDTO getGrids(String keyword, String category, Long userId, boolean detailed) {
        List<Grid> grids = new ArrayList<>();

        if (category != null && !category.isEmpty()) {
            // Filtrer par catégorie
            grids = gridRepository.findByCategory(category);
        } else if (keyword != null && !keyword.isEmpty()) {
            // Filtrer par mot-clé
            grids = gridRepository.findByNameContainingIgnoreCase(keyword);
        } else if (userId != null) {
            // Si un userId est spécifié, récupérer les grilles par défaut et celles de l'utilisateur
            List<Grid> defaultGrids = gridRepository.findByIsCustomFalse();
            
            User user = userRepository.findById(userId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found with id: " + userId));
            
            List<Grid> userGrids = gridRepository.findByCreatorAndIsCustomTrue(user);
            
            // Combiner les deux listes
            grids.addAll(defaultGrids);
            grids.addAll(userGrids);
        } else {
            // Sans filtres, récupérer toutes les grilles
            grids = gridRepository.findAll();
        }

        List<GridDTO> gridDTOs = grids.stream()
                .map(grid -> GridDTO.fromEntity(grid))
                .collect(Collectors.toList());
        
        GridListDTO result = new GridListDTO();
        result.setGrids(gridDTOs);
        result.setTotal(gridDTOs.size());
        return result;
    }

    /**
     * Récupère une grille par son ID
     */
    @Override
    @Transactional(readOnly = true)
    public GridDTO getGridById(Integer id) {
        Grid grid = gridRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Grid not found with id: " + id));
        
        return GridDTO.fromEntity(grid);
    }
    
    /**
     * Crée une nouvelle grille personnalisée
     */
    @Override
    @Transactional
    public GridDTO createGrid(GridCreationDTO gridCreationDTO, Long userId) {
        logger.info("Création d'une grille personnalisée: {}", gridCreationDTO.getName());
        
        User creator = null;
        if (userId != null) {
            creator = userRepository.findById(userId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found with id: " + userId));
        }

        Grid grid = new Grid();
        grid.setName(gridCreationDTO.getName());
        grid.setDescription(gridCreationDTO.getDescription());
        
        // Déterminer la catégorie si non spécifiée
        if (gridCreationDTO.getCategory() == null || gridCreationDTO.getCategory().isEmpty()) {
            grid.setCategory(GridUtils.determineGridCategory(grid));
        } else {
            grid.setCategory(gridCreationDTO.getCategory());
        }
        
        grid.setNumElements(gridCreationDTO.getNumElements() != null ? gridCreationDTO.getNumElements() : 24);
        grid.setIsCustom(gridCreationDTO.getIsCustom() != null ? gridCreationDTO.getIsCustom() : true);
        grid.setIsImmutable(gridCreationDTO.getIsImmutable() != null ? gridCreationDTO.getIsImmutable() : false);
        grid.setCreator(creator);

        // Sauvegarder la grille d'abord pour avoir un ID
        Grid savedGrid = gridRepository.save(grid);
        logger.info("Grille sauvegardée avec ID: {}", savedGrid.getId());
        
        // Traiter les images de la grille
        List<Image> images = new ArrayList<>();
        Set<Long> foundImageIds = new HashSet<>();
        int nextPosition = 0;
        
        // Si la grille a des images associées, les récupérer ou les créer
        if (gridCreationDTO.getImageIds() != null && !gridCreationDTO.getImageIds().isEmpty() ||
            gridCreationDTO.getImageUrls() != null && !gridCreationDTO.getImageUrls().isEmpty()) {
            
            logger.info("Traitement des images de la grille: {} ID(s), {} URL(s)", 
                        gridCreationDTO.getImageIds() != null ? gridCreationDTO.getImageIds().size() : 0,
                        gridCreationDTO.getImageUrls() != null ? gridCreationDTO.getImageUrls().size() : 0);
            
            // Récupérer les images par IDs (prioritaire)
            if (gridCreationDTO.getImageIds() != null) {
                List<Long> validIds = gridCreationDTO.getImageIds().stream()
                    .filter(id -> id != null)
                    .collect(Collectors.toList());
                    
                if (!validIds.isEmpty()) {
                    List<Image> foundImages = imageRepository.findAllById(validIds);
                    logger.info("Images trouvées par ID: {}/{}", foundImages.size(), validIds.size());
                    
                    for (Image img : foundImages) {
                        GridImage gridImage = new GridImage();
                        gridImage.setGrid(savedGrid);
                        gridImage.setImage(img);
                        gridImage.setPosition(nextPosition++);
                        savedGrid.getGridImages().add(gridImage);
                        
                        images.add(img);
                        foundImageIds.add(img.getId());
                        logger.info("Image ajoutée par ID: {}, nom:{}, url:{}, position:{}", 
                                   img.getId(), img.getName(), img.getImageUrl(), gridImage.getPosition());
                    }
                }
            }
            
            // Pour les images qui n'ont pas été trouvées par ID, rechercher par URL
            if (gridCreationDTO.getImageUrls() != null && !gridCreationDTO.getImageUrls().isEmpty()) {
                for (int i = 0; i < gridCreationDTO.getImageUrls().size(); i++) {
                    String imageUrl = gridCreationDTO.getImageUrls().get(i);
                    if (imageUrl == null || imageUrl.isEmpty()) {
                        continue;
                    }
                    
                    // Si un ID existe pour cette image et qu'il a déjà été traité, passer à la suivante
                    Long imageId = null;
                    if (gridCreationDTO.getImageIds() != null && i < gridCreationDTO.getImageIds().size()) {
                        imageId = gridCreationDTO.getImageIds().get(i);
                        if (imageId != null && foundImageIds.contains(imageId)) {
                            continue;
                        }
                    }
                    
                    // Récupérer les informations supplémentaires
                    String category = "personnalisées";
                    if (gridCreationDTO.getImageCategories() != null && i < gridCreationDTO.getImageCategories().size()) {
                        category = gridCreationDTO.getImageCategories().get(i);
                    }
                    
                    String name = "Image " + (i + 1);
                    if (gridCreationDTO.getImageNames() != null && i < gridCreationDTO.getImageNames().size()) {
                        name = gridCreationDTO.getImageNames().get(i);
                    }
                    
                    // Pour les catégories prédéfinies, marquer comme ressource statique
                    boolean isStaticResource = "sport".equals(category) || "esport".equals(category) || "nintendo".equals(category);
                    
                    Image image = null;
                    
                    // Chercher d'abord l'image existante
                    Optional<Image> existingImage = imageRepository.findByImageUrl(imageUrl);
                    if (existingImage.isPresent()) {
                        image = existingImage.get();
                    } else {
                        // Créer une nouvelle image si elle n'existe pas
                        image = new Image();
                        image.setName(name);
                        image.setImageUrl(imageUrl);
                        image.setCategory(category);
                        image.setIsStaticResource(isStaticResource);
                        image.setCreator(creator);
                        image = imageRepository.save(image);
                    }
                    
                    if (image != null && !images.contains(image)) {
                        GridImage gridImage = new GridImage();
                        gridImage.setGrid(savedGrid);
                        gridImage.setImage(image);
                        gridImage.setPosition(nextPosition++);
                        savedGrid.getGridImages().add(gridImage);
                                
                                images.add(image);
                        logger.info("Image {} ajoutée à la grille en position {}", image.getId(), gridImage.getPosition());
                    }
                }
                            }
        }
        
        // Sauvegarder la grille avec ses relations
            savedGrid = gridRepository.save(savedGrid);
        logger.info("Grille enregistrée avec {} images", savedGrid.getGridImages().size());
        
        return GridDTO.fromEntity(savedGrid);
    }
    
    /**
     * Met à jour une grille existante avec vérification d'autorisation
     */
    @Override
    @Transactional
    public GridDTO updateGrid(Integer id, GridDTO gridDTO, Long userId) {
        logger.info("Mise à jour de la grille {} demandée par l'utilisateur {}", id, userId);
        
        Grid grid = gridRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Grid not found with id: " + id));
        
        // Vérifier que l'utilisateur est autorisé à modifier cette grille
        validateUserAuthorization(grid, userId);
        
        // Mise à jour des champs de base
        grid.setName(gridDTO.getName());
        grid.setDescription(gridDTO.getDescription());
        grid.setCategory(gridDTO.getCategory());
        grid.setNumElements(gridDTO.getNumElements());
        grid.setIsImmutable(gridDTO.getIsImmutable());

        gridRepository.save(grid);
        
        logger.info("Grille {} mise à jour avec succès", id);
        return GridDTO.fromEntity(grid);
    }
    
    /**
     * Supprime une grille avec vérification d'autorisation
     */
    @Override
    @Transactional
    public boolean deleteGrid(Integer id, Long userId) {
        Grid grid = gridRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Grid not found with id: " + id));
        
        validateUserAuthorization(grid, userId);
        
        // Si la grille n'est pas personnalisée, elle ne peut pas être supprimée
        if (!grid.getIsCustom()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Default grids cannot be deleted");
        }
        
        // Suppression des images associées à la grille
        List<Image> images = grid.getImages();
        if (images != null && !images.isEmpty()) {
            for (Image image : new ArrayList<>(images)) {
                removeImageFromGrid(grid, image);
            }
        }
        
        gridRepository.delete(grid);
        return true;
    }
    
    /**
     * Gère les images d'une grille (ajout/suppression/mise à jour)
     */
    @Override
    @Transactional
    public Object manageGridImage(Integer gridId, Long imageId, Integer position, MultipartFile file, Long userId, String operation) {
        Grid grid = gridRepository.findById(gridId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Grid not found with id: " + gridId));
        
        validateUserAuthorization(grid, userId);
        
        if ("add".equals(operation)) {
            if (imageId != null) {
                // Ajouter une image existante
                Image image = imageRepository.findById(imageId)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Image not found with id: " + imageId));
                addImageToGrid(grid, image, position);
            } else if (file != null) {
                // Télécharger et ajouter une nouvelle image
                return uploadGridImage(grid, file, position);
            } else {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Either imageId or file must be provided");
            }
        } else if ("remove".equals(operation)) {
            if (imageId == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "ImageId must be provided");
            }
            Image image = imageRepository.findById(imageId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Image not found with id: " + imageId));
            removeImageFromGrid(grid, image);
        } else {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid operation: " + operation);
        }
        
        Grid updatedGrid = gridRepository.save(grid);
        return GridDTO.fromEntity(updatedGrid);
    }
    
    /**
     * Initialise ou réinitialise les grilles par défaut
     */
    @Override
    @Transactional
    public boolean initializeDefaultGrids(boolean force) {
        // Vérifier si des grilles par défaut existent déjà
        List<Grid> existingDefaultGrids = gridRepository.findByIsCustomFalse();
        
        if (!existingDefaultGrids.isEmpty() && !force) {
            return false; // Des grilles par défaut existent déjà et force n'est pas activé
        }
        
        // Supprimer les grilles par défaut existantes si force est activé
        if (force && !existingDefaultGrids.isEmpty()) {
            gridRepository.deleteAll(existingDefaultGrids);
        }
        
        // Créer les grilles par défaut
        List<Grid> defaultGrids = createDefaultGrids();
        gridRepository.saveAll(defaultGrids);
        return true;
    }
    
    /**
     * Récupère ou crée une grille (méthode utilisée par GameService)
     */
    public Grid getOrCreateGrid(Integer gridId) {
        if (gridId == null) {
            // Créer une grille par défaut
            Grid defaultGrid = createDefaultGrids().get(0);
            return gridRepository.save(defaultGrid);
        } else {
            return gridRepository.findById(gridId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Grid not found with id: " + gridId));
        }
    }
    
    // Méthodes utilitaires privées
    
    private void validateUserAuthorization(Grid grid, Long userId) {
        // Si userId est null, l'utilisateur est anonyme
        if (userId == null) {
            logger.info("Utilisateur anonyme, autorisation accordée pour toutes les opérations");
            return; // Autoriser l'utilisateur anonyme pour toutes les opérations
        }
        
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found with id: " + userId));
        
        // Si la grille est personnalisée, vérifier que l'utilisateur est le créateur
        if (grid.getIsCustom() && grid.getCreator() != null && !grid.getCreator().equals(user)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You are not authorized to modify this grid");
        }
        
        // Si la grille n'est pas personnalisée, autoriser uniquement les administrateurs
        // Pour l'exemple, nous autorisons n'importe qui à modifier les grilles
        /*
        if (!grid.getIsCustom()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only administrators can modify default grids");
        }
        */
    }
    
    private void addImageToGrid(Grid grid, Image image, Integer position) {
        // Logger les détails de l'ajout d'image
        logger.info("Ajout d'image à la grille: gridId={}, imageId={}, position={}", 
                   grid.getId(), image.getId(), position);
                   

        // Obtenir les images existantes ou initialiser une nouvelle liste
        List<Image> currentImages = grid.getImages();
        if (currentImages == null) {
            currentImages = new ArrayList<>();
            grid.setImages(currentImages);
        }
        
        // Logger les images existantes
        logger.info("Grille {} a actuellement {} images", grid.getId(), currentImages.size());
        
        // Vérifier si l'image est déjà dans la grille
        boolean imageExists = currentImages.stream()
                .anyMatch(img -> img.getId().equals(image.getId()));
                
        if (imageExists) {
            logger.info("L'image {} est déjà dans la grille {}", image.getId(), grid.getId());
            return; // L'image est déjà dans la grille, rien à faire
        }
        
        // Déterminer la position d'insertion de l'image
        int imagePosition;
        
        if (position != null) {
            // Utiliser la position fournie
            imagePosition = position;
            logger.info("Utilisation de la position fournie: {}", imagePosition);
        } else if (image.getPosition() != null) {
            // Utiliser la position de l'image existante
            imagePosition = image.getPosition();
            logger.info("Utilisation de la position existante de l'image: {}", imagePosition);
        } else {
            // Trouver la première position disponible
            boolean[] positionUsed = new boolean[1000]; // Tableau pour marquer les positions utilisées
            currentImages.forEach(img -> {
                if (img.getPosition() != null && img.getPosition() < positionUsed.length) {
                    positionUsed[img.getPosition()] = true;
                }
            });
            
            // Trouver la première position non utilisée
            imagePosition = 0;
            int maxPosition = grid.getNumElements() != null ? grid.getNumElements() : 24;
            
            while (imagePosition < maxPosition && positionUsed[imagePosition]) {
                imagePosition++;
            }
            
            logger.info("Première position disponible trouvée: {}", imagePosition);
        }
        
        // Définir la position sur l'image
        image.setPosition(imagePosition);
        
        // Ajouter l'image à la grille
        currentImages.add(image);
        logger.info("Image {} ajoutée à la grille {} en position {}", image.getId(), grid.getId(), imagePosition);
        
        // Sauvegarder l'image et la grille
        imageRepository.save(image);
        gridRepository.save(grid);
        logger.info("Grille et image sauvegardées avec succès");
    }
    
    private void removeImageFromGrid(Grid grid, Image image) {
        // Vérifier les préconditions
        if (grid.getImages() != null) {
            grid.getImages().remove(image);
            gridRepository.save(grid);
            logger.info("Image {} supprimée de la grille {}", image.getId(), grid.getId());
        }
    }
    
    private ImageDTO uploadGridImage(Grid grid, MultipartFile file, Integer position) {
        return imageService.uploadImage(file, file.getOriginalFilename(), grid.getCategory(), position);
    }
    
    private List<Grid> createDefaultGrids() {
        List<Grid> defaultGrids = new ArrayList<>();
        
        // 1. Grille Sport
        Grid sportGrid = new Grid();
        sportGrid.setName("Sport");
        sportGrid.setDescription("Grille de sport avec des équipes et des athlètes célèbres");
        sportGrid.setCategory("sport");
        sportGrid.setIsCustom(false);
        sportGrid.setIsImmutable(true);
        sportGrid.setNumElements(24);
        defaultGrids.add(sportGrid);
        
        // 2. Grille Esport
        Grid esportGrid = new Grid();
        esportGrid.setName("Esport");
        esportGrid.setDescription("Grille d'esport avec des jeux vidéo compétitifs");
        esportGrid.setCategory("esport");
        esportGrid.setIsCustom(false);
        esportGrid.setIsImmutable(true);
        esportGrid.setNumElements(24);
        defaultGrids.add(esportGrid);
        
        // 3. Grille Nintendo
        Grid nintendoGrid = new Grid();
        nintendoGrid.setName("Nintendo");
        nintendoGrid.setDescription("Grille Nintendo avec des personnages de jeux vidéo");
        nintendoGrid.setCategory("nintendo");
        nintendoGrid.setIsCustom(false);
        nintendoGrid.setIsImmutable(true);
        nintendoGrid.setNumElements(24);
        defaultGrids.add(nintendoGrid);
        
        return defaultGrids;
    }
} 