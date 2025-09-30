package org.example.config;

import org.example.model.Grid;
import org.example.model.Image;
import org.example.model.GridImage;
import org.example.repository.GridRepository;
import org.example.repository.ImageRepository;
import org.example.repository.GridImageRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.transaction.annotation.Transactional;

import java.util.Arrays;
import java.util.List;
import java.util.ArrayList;

/**
 * Initialisation des données par défaut pour les grilles
 */
@Configuration
public class GridDataInitializerConfig {
    
    private static final Logger logger = LoggerFactory.getLogger(GridDataInitializerConfig.class);
    
    // Noms des grilles par défaut 
    private static final String GRID_SPORT_NAME = "Sportifs";
    private static final String GRID_ESPORT_NAME = "Joueurs Esport";
    private static final String GRID_NINTENDO_NAME = "Nintendo";
    
    @Bean
    @Transactional
    public CommandLineRunner initializeDefaultGrids(GridRepository gridRepository) {
        return args -> {
            logger.info("[INIT] Début de l'initialisation des grilles par défaut (runner appelé)");
            // Vérifier si les grilles par défaut existent déjà
            if (isDefaultGridsInitializationRequired(gridRepository)) {
                logger.info("[INIT] Initialisation des grilles par defaut requise...");
                // Créer et sauvegarder les grilles par défaut
                List<Grid> defaultGrids = createDefaultGrids();
                logger.info("[INIT] Grilles à insérer : {}", defaultGrids.stream().map(Grid::getName).toList());
                
                // Loguer des informations détaillées sur chaque grille
                for (Grid grid : defaultGrids) {
                    logger.info("[INIT] Détails de la grille '{}': id={}, description='{}', numElements={}, isCustom={}, isImmutable={}", 
                              grid.getName(), grid.getId(), grid.getDescription(), grid.getNumElements(), grid.getIsCustom(), grid.getIsImmutable());
                }
                
                gridRepository.saveAll(defaultGrids);
                logger.info("[INIT] {} grilles par defaut ont été initialisees avec succes", defaultGrids.size());
                
                // Vérifier que les grilles sont bien sauvegardées
                List<Grid> savedGrids = gridRepository.findByIsCustomFalse();
                logger.info("[INIT] Nombre de grilles par défaut en base après initialisation: {}", savedGrids.size());
                for (Grid grid : savedGrids) {
                    logger.info("[INIT] Grille sauvegardée: '{}' (ID: {})", grid.getName(), grid.getId());
                }
            } else {
                logger.info("[INIT] Les grilles par defaut sont deja initialisees, aucune insertion");
            }
            logger.info("[INIT] Fin de l'initialisation des grilles par défaut");
        };
    }
    
    @Bean
    @Transactional
    public CommandLineRunner initializeGridImagesAssociations(
            GridRepository gridRepository,
            ImageRepository imageRepository,
            GridImageRepository gridImageRepository) {
        
        return args -> {
            logger.info("[INIT] Début de l'initialisation des associations grille-image");
            
            // Vérifier si des associations existent déjà
            if (gridImageRepository.count() == 0) {
                logger.info("[INIT] Aucune association grille-image trouvée, création des associations...");
                
                // Récupérer les grilles par défaut
                Grid sportGrid = gridRepository.findByName(GRID_SPORT_NAME)
                        .orElseThrow(() -> new RuntimeException("Grille sport non trouvée"));
                Grid esportGrid = gridRepository.findByName(GRID_ESPORT_NAME)
                        .orElseThrow(() -> new RuntimeException("Grille esport non trouvée"));
                Grid nintendoGrid = gridRepository.findByName(GRID_NINTENDO_NAME)
                        .orElseThrow(() -> new RuntimeException("Grille nintendo non trouvée"));
                
                // Récupérer les images par catégorie
                List<Image> sportImages = imageRepository.findByCategory("sport");
                List<Image> esportImages = imageRepository.findByCategory("esport");
                List<Image> nintendoImages = imageRepository.findByCategory("nintendo");
                
                logger.info("[INIT] Images trouvées - Sport: {}, Esport: {}, Nintendo: {}", 
                        sportImages.size(), esportImages.size(), nintendoImages.size());
                
                // Créer les associations pour chaque grille
                createGridImageAssociations(sportGrid, sportImages, gridImageRepository);
                createGridImageAssociations(esportGrid, esportImages, gridImageRepository);
                createGridImageAssociations(nintendoGrid, nintendoImages, gridImageRepository);
                
                logger.info("[INIT] Associations grille-image créées avec succès");
            } else {
                logger.info("[INIT] Des associations grille-image existent déjà, aucune action nécessaire");
            }
        };
    }
    
    private void createGridImageAssociations(Grid grid, List<Image> images, GridImageRepository repository) {
        int position = 0;
        List<GridImage> associations = new ArrayList<>();
        
        for (Image image : images) {
            GridImage association = new GridImage();
            association.setGrid(grid);
            association.setImage(image);
            association.setPosition(position++);
            associations.add(association);
        }
        
        repository.saveAll(associations);
        logger.info("[INIT] {} associations créées pour la grille '{}'", associations.size(), grid.getName());
    }
    
    /**
     * Vérifie si l'initialisation des grilles par défaut est nécessaire
     */
    private boolean isDefaultGridsInitializationRequired(GridRepository gridRepository) {
        logger.info("[CHECK] Vérification de la nécessité d'initialiser les grilles par défaut");
        // Vérifier combien de grilles par défaut existent déjà
        long defaultGridsCount = gridRepository.countByIsCustomFalse();
        logger.info("[CHECK] Nombre de grilles par défaut existantes en base : {}", defaultGridsCount);
        
        // Vérifier individuellement l'existence des grilles par défaut en utilisant le nom
        boolean sportGridExists = gridRepository.existsByName(GRID_SPORT_NAME);
        boolean esportGridExists = gridRepository.existsByName(GRID_ESPORT_NAME);
        boolean nintendoGridExists = gridRepository.existsByName(GRID_NINTENDO_NAME);
        
        logger.info("[CHECK] Existence par nom - Sport: {}, Esport: {}, Nintendo: {}", 
                   sportGridExists, esportGridExists, nintendoGridExists);
        
        // Si le nombre de grilles par défaut est supérieur à 3, il y a duplication
        if (defaultGridsCount > 3) {
            logger.warn("[CHECK] Détection de duplication de grilles par défaut! Nombre actuel: {}", defaultGridsCount);
            
            // Supprimer toutes les grilles par défaut existantes pour éviter les duplications
            // Mais conserver celles qui correspondent exactement aux noms attendus
            gridRepository.findByIsCustomFalse().forEach(grid -> {
                String gridName = grid.getName();
                // Ne pas supprimer les 3 grilles originales si elles ont le bon nom
                if (!(gridName.equals(GRID_SPORT_NAME) || 
                      gridName.equals(GRID_ESPORT_NAME) || 
                      gridName.equals(GRID_NINTENDO_NAME))) {
                    logger.info("[CLEAN] Suppression de la grille par défaut dupliquée: {} (ID: {})", 
                               grid.getName(), grid.getId());
                    gridRepository.delete(grid);
                } else {
                    logger.info("[CLEAN] Conservation de la grille originale: {} (ID: {})", 
                               grid.getName(), grid.getId());
                }
            });
            
            // Après nettoyage, vérifier si les 3 grilles originales existent toujours
            sportGridExists = gridRepository.existsByName(GRID_SPORT_NAME);
            esportGridExists = gridRepository.existsByName(GRID_ESPORT_NAME);
            nintendoGridExists = gridRepository.existsByName(GRID_NINTENDO_NAME);
            
            logger.info("[CLEAN] Après nettoyage - Sport: {}, Esport: {}, Nintendo: {}", 
                       sportGridExists, esportGridExists, nintendoGridExists);
        }
        
        // Initialisation nécessaire seulement si au moins une des grilles par défaut n'existe pas
        boolean needInit = !sportGridExists || !esportGridExists || !nintendoGridExists;
        logger.info("[CHECK] Initialisation requise ? {}", needInit);
        return needInit;
    }
    
    /**
     * Crée les objets Grid par défaut
     */
    public List<Grid> createDefaultGrids() {
        // Ne pas définir les IDs explicitement, laisser la base de données les générer
        logger.info("[CREATE] Création des objets Grid par défaut");
        
        Grid sportGrid = new Grid();
        // Ne pas fixer l'ID: sportGrid.setId(ID_GRID_SPORT);
        sportGrid.setName(GRID_SPORT_NAME);
        sportGrid.setCategory("sport");
        sportGrid.setDescription("Une grille avec des sportifs celebres de differentes disciplines");
        sportGrid.setNumElements(24);
        sportGrid.setIsCustom(false);
        sportGrid.setIsImmutable(true);
        logger.info("[CREATE] Grille sport créée: {}", sportGrid.getName());
        
        Grid esportGrid = new Grid();
        // Ne pas fixer l'ID: esportGrid.setId(ID_GRID_ESPORT);
        esportGrid.setName(GRID_ESPORT_NAME);
        esportGrid.setCategory("esport");
        esportGrid.setDescription("Des joueurs professionnels de jeux video connus dans le monde entier");
        esportGrid.setNumElements(24);
        esportGrid.setIsCustom(false);
        esportGrid.setIsImmutable(true);
        logger.info("[CREATE] Grille esport créée: {}", esportGrid.getName());
        
        Grid nintendoGrid = new Grid();
        // Ne pas fixer l'ID: nintendoGrid.setId(ID_GRID_NINTENDO);
        nintendoGrid.setName(GRID_NINTENDO_NAME);
        nintendoGrid.setCategory("nintendo");
        nintendoGrid.setDescription("Les personnages emblematiques des jeux Nintendo");
        nintendoGrid.setNumElements(24);
        nintendoGrid.setIsCustom(false);
        nintendoGrid.setIsImmutable(true);
        logger.info("[CREATE] Grille nintendo créée: {}", nintendoGrid.getName());
        
        return Arrays.asList(sportGrid, esportGrid, nintendoGrid);
    }
} 