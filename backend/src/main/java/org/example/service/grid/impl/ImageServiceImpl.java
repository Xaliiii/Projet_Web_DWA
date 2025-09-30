package org.example.service.grid.impl;

import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import org.example.dto.grid.ImageCreationDTO;
import org.example.dto.grid.ImageDTO;
import org.example.dto.grid.ImageListDTO;
import org.example.model.Grid;
import org.example.model.Image;
import org.example.model.User;
import org.example.repository.GridRepository;
import org.example.repository.ImageRepository;
import org.example.repository.UserRepository;
import org.example.service.grid.ImageService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import java.nio.file.StandardCopyOption;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Implémentation du service de gestion des images
 */
@Service
@RequiredArgsConstructor
public class ImageServiceImpl implements ImageService {

    private static final Logger logger = LoggerFactory.getLogger(ImageServiceImpl.class);
    
    // Structure des dossiers
    private static final String DEFAULT_DIR = "src/main/resources/static/images/default";
    @Value("${app.upload.dir}")
    private String uploadBaseDir;
        
    private final Environment environment;
    private final ImageRepository imageRepository;
    private final GridRepository gridRepository;
    private final UserRepository userRepository;
    
    @PostConstruct
    public void initializeDefaultImages() {
        logger.info("Initialisation des images par défaut...");
        logger.info("Répertoire de base pour les uploads: {}", uploadBaseDir);
        
        // Vérifier si on est en production
        boolean isProd = Arrays.asList(environment.getActiveProfiles()).contains("prod");
        logger.info("Mode production: {}", isProd);
        
        try {
            // Créer la structure des répertoires
            createDirectoryStructure();
            
            // Si on est en production, vérifier que les images sont bien dans le volume
            if (isProd) {
                initializeImagesInProductionEnvironment();
            } else {
                // En développement, initialiser à partir du système de fichiers local
                initializeImagesInDevelopmentEnvironment();
            }
            
            logger.info("Initialisation des images par défaut terminée avec succès");
        } catch (Exception e) {
            logger.error("Erreur lors de l'initialisation des images par défaut: {}", e.getMessage(), e);
        }
    }
    
    /**
     * Crée la structure de répertoires nécessaire
     */
    private void createDirectoryStructure() throws IOException {
        // Créer le répertoire d'upload s'il n'existe pas
        Path uploadPath = Paths.get(uploadBaseDir);
        if (!Files.exists(uploadPath)) {
            Files.createDirectories(uploadPath);
            logger.info("Répertoire d'upload créé: {}", uploadPath);
        }
        
        // Créer le sous-répertoire pour les images personnalisées
        Path customPath = Paths.get(uploadBaseDir, "personnalisees");
        if (!Files.exists(customPath)) {
            Files.createDirectories(customPath);
            logger.info("Répertoire pour images personnalisées créé: {}", customPath);
        }
        
        // Créer le sous-répertoire pour les images par défaut
        Path defaultPath = Paths.get(uploadBaseDir, "default");
        if (!Files.exists(defaultPath)) {
            Files.createDirectories(defaultPath);
            logger.info("Répertoire pour images par défaut créé: {}", defaultPath);
            
            // Créer les sous-répertoires pour chaque catégorie
            createCategoryDirectories(defaultPath);
        }
    }
    
    /**
     * Crée les répertoires pour chaque catégorie par défaut
     */
    private void createCategoryDirectories(Path basePath) throws IOException {
        // Catégories par défaut
        String[] defaultCategories = {"sport", "esport", "nintendo"};
        
        for (String category : defaultCategories) {
            Path categoryPath = basePath.resolve(category);
            if (!Files.exists(categoryPath)) {
                Files.createDirectories(categoryPath);
                logger.info("Répertoire de catégorie créé: {}", categoryPath);
            }
        }
    }
    
    /**
     * Initialise les images en environnement de production (Docker)
     */
    private void initializeImagesInProductionEnvironment() {
        logger.info("Initialisation des images en environnement de production...");
        
        // Répertoire des images par défaut dans le volume
        Path defaultImagesPath = Paths.get(uploadBaseDir, "default");
        
        // Vérifier si des images sont déjà présentes
        try {
            String[] categories = {"sport", "esport", "nintendo"};
            
            for (String category : categories) {
                Path categoryPath = defaultImagesPath.resolve(category);
                
                if (Files.exists(categoryPath)) {
                    // Vérifier si le répertoire contient des images
                    long imageCount = Files.list(categoryPath)
                            .filter(p -> isImageFile(p.getFileName().toString()))
                            .count();
                    
                    if (imageCount > 0) {
                        logger.info("Catégorie '{}' contient déjà {} images", category, imageCount);
                        
                        // Indexer ces images dans la base de données
                        indexImagesInDatabase(categoryPath, category);
                    } else {
                        logger.warn("Aucune image trouvée dans la catégorie '{}', tentative de copie depuis les ressources", category);
                        copyImagesFromResources(category, categoryPath);
                    }
                } else {
                    logger.warn("Répertoire de catégorie '{}' non trouvé dans le volume, création et copie des images", category);
                    Files.createDirectories(categoryPath);
                    copyImagesFromResources(category, categoryPath);
                }
            }
        } catch (IOException e) {
            logger.error("Erreur lors de l'initialisation des images en production: {}", e.getMessage(), e);
        }
    }
    
    /**
     * Copie les images depuis les ressources de l'application vers le répertoire cible
     */
    private void copyImagesFromResources(String category, Path targetCategoryPath) {
        logger.info("Tentative de copie des images de la catégorie '{}' depuis les ressources", category);
        
        try {
            // Essayer d'abord dans /data/uploads/default-images (copié par le Dockerfile)
            Path defaultImagesSource = Paths.get(uploadBaseDir, "default-images", category);
            
            if (Files.exists(defaultImagesSource)) {
                logger.info("Source d'images trouvée dans {}", defaultImagesSource);
                
                // Copier toutes les images
                Files.list(defaultImagesSource)
                    .filter(p -> isImageFile(p.getFileName().toString()))
                    .forEach(imagePath -> {
                        try {
                            Path target = targetCategoryPath.resolve(imagePath.getFileName());
                            Files.copy(imagePath, target, StandardCopyOption.REPLACE_EXISTING);
                            logger.info("Image copiée: {} -> {}", imagePath, target);
                        } catch (IOException e) {
                            logger.error("Erreur lors de la copie de l'image {}: {}", imagePath, e.getMessage());
                        }
                    });
                
                // Indexer les images copiées
                indexImagesInDatabase(targetCategoryPath, category);
            } else {
                logger.warn("Source d'images non trouvée dans {}, les images par défaut ne seront pas disponibles", defaultImagesSource);
            }
        } catch (IOException e) {
            logger.error("Erreur lors de la copie des images depuis les ressources: {}", e.getMessage());
        }
    }
    
    /**
     * Indexe les images présentes dans un répertoire dans la base de données
     */
    private void indexImagesInDatabase(Path categoryPath, String category) throws IOException {
        Files.list(categoryPath)
            .filter(p -> isImageFile(p.getFileName().toString()))
            .forEach(imagePath -> {
                try {
                    String imageName = imagePath.getFileName().toString();
                    String imageName_without_ext = imageName.substring(0, imageName.lastIndexOf('.'));
                    
                    // Construire l'URL de l'image (relative au chemin de contexte)
                    String imageUrl = String.format("/api/images/default/%s/%s", category, imageName);
                    
                    // Vérifier si l'image existe déjà dans la base de données
                    if (imageRepository.findByImageUrl(imageUrl).isEmpty()) {
                        // Créer une nouvelle référence
                        Image image = new Image();
                        image.setName(imageName_without_ext);
                        image.setImageUrl(imageUrl);
                        image.setCategory(category);
                        image.setIsStaticResource(true);
                        
                        imageRepository.save(image);
                        logger.info("Image indexée: {}", imageUrl);
                    }
                } catch (Exception e) {
                    logger.error("Erreur lors de l'indexation de l'image {}: {}", imagePath, e.getMessage());
                }
            });
    }
    
    /**
     * Initialise les images en environnement de développement (système de fichiers local)
     */
    private void initializeImagesInDevelopmentEnvironment() {
        try {
            // Parcourir les catégories par défaut
            File defaultDir = new File(DEFAULT_DIR);
            if (defaultDir.exists() && defaultDir.isDirectory()) {
                for (File categoryDir : defaultDir.listFiles()) {
                    if (categoryDir.isDirectory()) {
                        String category = categoryDir.getName();
                        logger.info("Traitement de la catégorie: {}", category);
                        
                        // Parcourir les images de la catégorie
                        for (File imageFile : categoryDir.listFiles()) {
                            if (imageFile.isFile() && isImageFile(imageFile.getName())) {
                                String imageName = imageFile.getName();
                                String imageUrl = String.format("/images/default/%s/%s", category, imageName);
                                
                                // Vérifier si l'image existe déjà dans la base de données
                                if (imageRepository.findByImageUrl(imageUrl).isEmpty()) {
                                    // Créer une nouvelle référence
                                    Image image = new Image();
                                    image.setName(imageName.substring(0, imageName.lastIndexOf('.')));
                                    image.setImageUrl(imageUrl);
                                    image.setCategory(category);
                                    image.setIsStaticResource(true);
                                    
                                    imageRepository.save(image);
                                    logger.info("Image ajoutée: {}", imageUrl);
                                }
                            }
                        }
                    }
                }
            }
        } catch (Exception e) {
            logger.error("Erreur lors de l'initialisation des images en développement: {}", e.getMessage(), e);
        }
    }
    
    private boolean isImageFile(String fileName) {
        String lowercaseName = fileName.toLowerCase();
        return lowercaseName.endsWith(".jpg") || 
               lowercaseName.endsWith(".jpeg") || 
               lowercaseName.endsWith(".png") || 
               lowercaseName.endsWith(".gif");
    }
    
    @Override
    public ImageDTO getImageById(Long imageId) {
        Optional<Image> imageOpt = imageRepository.findById(imageId);
        return imageOpt.map(this::convertToDTO).orElse(null);
    }
    
    @Override
    public ImageListDTO getImagesByCategory(String category, Long creatorId) {
        logger.info("Récupération des images pour la catégorie '{}' {}", 
                  category, creatorId != null ? "et le créateur " + creatorId : "");
        
        List<Image> images;
        
        if ("personnalisees".equalsIgnoreCase(category) && creatorId != null) {
            // Pour les images personnalisées, filtrer par créateur si spécifié
            User creator = userRepository.findById(creatorId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found with id: " + creatorId));
            
            images = imageRepository.findByCategoryAndCreator(category, creator);
        } else {
            // Pour les catégories par défaut ou si aucun créateur n'est spécifié
            images = imageRepository.findByCategory(category);
        }
        
        return createImageListDTO(images);
    }
    
    @Override
    public ImageListDTO getImagesForGrid(Integer gridId) {
        Optional<Grid> gridOpt = gridRepository.findById(gridId);
        
        if (gridOpt.isEmpty()) {
            logger.warn("Grille avec ID {} non trouvée", gridId);
            return new ImageListDTO(false, "Grille non trouvée", new ArrayList<>(), 0);
        }
        
        Grid grid = gridOpt.get();
        List<Image> images = new ArrayList<>(grid.getImages());
        
        return createImageListDTO(images);
    }
    
    @Override
    public ImageDTO createImage(ImageCreationDTO imageDTO) {
        Image image = new Image();
        image.setName(imageDTO.getName());
        image.setImageUrl(imageDTO.getImageUrl());
        image.setCategory(imageDTO.getCategory());
        image.setPosition(imageDTO.getPosition() != null ? imageDTO.getPosition() : 0);
        image.setAttributes(imageDTO.getAttributes());
        
        Image savedImage = imageRepository.save(image);
        return convertToDTO(savedImage);
    }
    
    @Override
    public ImageDTO uploadImage(MultipartFile file, String name, String category, Integer position, Long userId) {
        logger.info("Début du processus d'upload pour image: nom='{}', catégorie='{}', utilisateur='{}'", name, category, userId);
    
        try {
            // Récupérer le nom d'utilisateur si un ID est fourni
            String username = "default";
            User user = null;
    
            if (userId != null) {
                Optional<User> userOpt = userRepository.findById(userId);
                if (userOpt.isPresent()) {
                    user = userOpt.get();
                    username = user.getUsername();
                    logger.info("Utilisateur trouvé: {}", username);
                } else {
                    logger.warn("Utilisateur avec ID {} non trouvé, utilisation du dossier 'user_{}'", userId, userId);
                    username = "user_" + userId;
                }
            }
    
            // Vérification d'existence dans la base
            if (user != null) {
                Optional<Image> existingImage = imageRepository.findByNameAndCategoryAndCreator(name, category, user);
                if (existingImage.isPresent()) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "Désolé, vous avez déjà une image nommée '" + name + "' dans la catégorie '" + category + "'.");
                }
            } else {
                Optional<Image> existingImage = imageRepository.findByNameAndCategory(name, category);
                if (existingImage.isPresent()) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "Cette image existe déjà dans la catégorie '" + category + "'.");
                }
            }
    
            // Nettoyer la catégorie
            String simplifiedCategory = category.equals("personnalisees")
                    ? "personnalisees"
                    : category.toLowerCase().replaceAll("[^a-z0-9]", "_");
    
            // Nettoyer le nom de fichier
            String originalFilename = file.getOriginalFilename();
            String extension = "";
            if (originalFilename != null && originalFilename.contains(".")) {
                extension = originalFilename.substring(originalFilename.lastIndexOf("."));
            }
            String safeFileName = name.replaceAll("[^a-zA-Z0-9.-]", "_") + extension;
    
            // Chemin complet vers le fichier
            Path filePath = Paths.get(uploadBaseDir, "personnalisees", username, simplifiedCategory, safeFileName);
            Files.createDirectories(filePath.getParent());
    
            // Sauvegarde du fichier
            logger.info("Fichier sera enregistré à: {}", filePath.toAbsolutePath());
            Files.copy(file.getInputStream(), filePath, StandardCopyOption.REPLACE_EXISTING);
    
            // Construction de l'URL publique
            String imageUrl;
            
            // En mode production, utiliser le chemin relatif à /api/images
            boolean isProd = Arrays.asList(environment.getActiveProfiles()).contains("prod");
            if (isProd) {
                imageUrl = "/api/images/personnalisees/" + username + "/" + simplifiedCategory + "/" + safeFileName;
                logger.info("Mode production: URL d'image générée: {}", imageUrl);
            } else {
                // En mode dev, conserver l'ancien format
                imageUrl = "/api/images/personnalisees/" + username + "/" + simplifiedCategory + "/" + safeFileName;
                logger.info("Mode développement: URL d'image générée: {}", imageUrl);
            }
    
            // Enregistrement dans la base
            Image image = new Image();
            image.setName(name);
            image.setImageUrl(imageUrl);
            image.setCategory(category);
            image.setPosition(position != null ? position : 0);
            image.setIsStaticResource(false);
    
            if (user != null) {
                image.setCreator(user);
            }
    
            Image savedImage = imageRepository.save(image);
            logger.info("Image enregistrée avec ID: {}", savedImage.getId());
    
            return convertToDTO(savedImage);
    
        } catch (IOException e) {
            logger.error("Erreur lors de l'upload de l'image: {}", e.getMessage(), e);
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Erreur lors de l'enregistrement du fichier.");
        }
    }
    
    
    @Override
    public boolean hasImages(Integer gridId) {
        Optional<Grid> gridOpt = gridRepository.findById(gridId);
        return gridOpt.map(grid -> !grid.getImages().isEmpty()).orElse(false);
    }
    
    @Override
    public Image getImageEntityById(Long imageId) {
        return imageRepository.findById(imageId).orElse(null);
    }
    
    /**
     * Convertit une entité Image en DTO
     */
    private ImageDTO convertToDTO(Image image) {
        return new ImageDTO(
                image.getId(),
                image.getName(),
                image.getImageUrl(),
                image.getCategory(),
                image.getPosition(),
                image.getAttributes(),
                image.getIsStaticResource()
        );
    }
    
    /**
     * Crée un DTO de liste d'images à partir d'une liste d'entités
     */
    private ImageListDTO createImageListDTO(List<Image> images) {
        List<ImageDTO> imageDTOs = images.stream()
                .map(this::convertToDTO)
                .collect(Collectors.toList());
        
        return new ImageListDTO(true, "Images récupérées avec succès", imageDTOs, imageDTOs.size());
    }
    
    /**
     * Crée une nouvelle entrée d'image pour une ressource statique
     */
    @Override
    public ImageDTO createStaticImageReference(String name, String imageUrl, String category) {
        logger.info("Création d'une référence d'image statique: nom={}, url={}, catégorie={}", name, imageUrl, category);
        
        // Vérifier si une image avec cette URL existe déjà
        Optional<Image> existingImage = imageRepository.findByImageUrl(imageUrl);
        if (existingImage.isPresent()) {
            logger.info("Image avec URL {} déjà existante, réutilisation de l'entrée id={}", 
                      imageUrl, existingImage.get().getId());
            return convertToDTO(existingImage.get());
        }
        
        // S'assurer que l'URL a le format correct pour une image statique
        if (!imageUrl.startsWith("/images/") && !imageUrl.startsWith(DEFAULT_DIR)) {
            // Standardiser le format des URLs d'images statiques
            String categoryPath = category.toLowerCase();
            String fileName = name.replaceAll("[^a-zA-Z0-9]", "_") + ".png";
            imageUrl = "/images/" + categoryPath + "/" + fileName;
            logger.info("URL standardisée pour l'image statique: {}", imageUrl);
        }
        
        // Créer une nouvelle entrée d'image
        Image image = new Image();
        image.setName(name);
        image.setImageUrl(imageUrl);
        image.setCategory(category);
        image.setPosition(0);
        image.setIsStaticResource(true);
        
        Image savedImage = imageRepository.save(image);
        logger.info("Référence d'image statique créée avec succès: id={}", savedImage.getId());
        
        return convertToDTO(savedImage);
    }

    @Override
    public List<String> getAllCategories(Long creatorId) {
        logger.info("Récupération de toutes les catégories d'images {}", 
                  creatorId != null ? "pour le créateur " + creatorId : "");
        
        Set<String> categories = new HashSet<>();
        
        // Ajouter les catégories par défaut
        categories.addAll(List.of("sport", "esport", "nintendo", "personnalisees"));
        
        // Si un ID de créateur est fourni, ajouter ses catégories personnalisées
        if (creatorId != null) {
            User creator = userRepository.findById(creatorId)
                    .orElse(null);
            
            if (creator != null) {
                // Récupérer les catégories personnalisées de l'utilisateur
                List<String> userCategories = imageRepository.findDistinctCategoriesByCreator(creator);
                categories.addAll(userCategories);
            }
        }
        
        return new ArrayList<>(categories);
    }

    @Override
    public boolean createCategory(String categoryName) {
        logger.info("Création d'une nouvelle catégorie: {}", categoryName);
        
        // Vérifier si la catégorie existe déjà
        List<String> existingCategories = getAllCategories(null);
        if (existingCategories.contains(categoryName)) {
            logger.warn("La catégorie '{}' existe déjà", categoryName);
            return false;
        }
        
        try {
            // Créer le dossier pour la nouvelle catégorie dans le dossier personnalisées
            String simplifiedCategory = categoryName.toLowerCase().replaceAll("[^a-z0-9]", "_");
            
            // Créer le dossier pour chaque utilisateur existant
            Path customDirPath = Paths.get(uploadBaseDir, "personnalisees"); 
            if (Files.exists(customDirPath)) {
                Files.list(customDirPath)
                    .filter(Files::isDirectory)
                    .forEach(userDir -> {
                        try {
                            Path categoryPath = userDir.resolve(simplifiedCategory);
                            if (!Files.exists(categoryPath)) {
                                Files.createDirectories(categoryPath);
                                logger.info("Dossier pour la catégorie '{}' créé pour l'utilisateur '{}': {}", 
                                    categoryName, userDir.getFileName(), categoryPath);
                            }
                        } catch (IOException e) {
                            logger.error("Erreur lors de la création du dossier catégorie pour l'utilisateur {}: {}", 
                                userDir.getFileName(), e.getMessage());
                        }
                    });
            } else {
                // Si le dossier personnalisées n'existe pas, le créer
                Files.createDirectories(customDirPath);
                logger.info("Dossier personnalisées créé: {}", customDirPath);
            }
            
            logger.info("Catégorie '{}' créée avec succès", categoryName);
            return true;
        } catch (Exception e) {
            logger.error("Erreur lors de la création de la catégorie: {}", e.getMessage());
            return false;
        }
    }

    @Override
    public ImageDTO createImageReference(String name, String imageUrl, String category) {
        logger.info("Création d'une référence d'image: nom={}, url={}, catégorie={}", name, imageUrl, category);
        
        // Vérifier si une image avec cette URL existe déjà
        Optional<Image> existingImage = imageRepository.findByImageUrl(imageUrl);
        if (existingImage.isPresent()) {
            logger.info("Image avec URL {} déjà existante, réutilisation de l'entrée id={}", 
                      imageUrl, existingImage.get().getId());
            return convertToDTO(existingImage.get());
        }
        
        // Créer une nouvelle entrée d'image
        Image image = new Image();
        image.setName(name);
        image.setImageUrl(imageUrl);
        image.setCategory(category);
        image.setPosition(0);
        
        // Déterminer automatiquement si c'est une ressource statique en fonction de l'URL
        boolean isStatic = imageUrl.startsWith("/images/") || 
                          imageUrl.startsWith(DEFAULT_DIR) || 
                          !imageUrl.contains("/personnalisees/");
        image.setIsStaticResource(isStatic);
        
        Image savedImage = imageRepository.save(image);
        logger.info("Référence d'image créée avec succès: id={}, isStatic={}", savedImage.getId(), isStatic);
        
        return convertToDTO(savedImage);
    }

    @Override
    public ImageDTO uploadImage(MultipartFile file, String name, String category, Integer position) {
        return uploadImage(file, name, category, position, null);
    }
} 