package org.example.config;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.lang.NonNull;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.EnableWebMvc;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.resource.PathResourceResolver;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Arrays;

/**
 * Configuration web de l'application
 * 
 * Cette classe gère la configuration des ressources statiques et des règles CORS.
 * Elle combine les fonctionnalités de l'ancienne classe StaticResourceConfig.
 */
@Configuration
@EnableWebMvc
public class WebConfig implements WebMvcConfigurer {
    
    private static final Logger logger = LoggerFactory.getLogger(WebConfig.class);
    private static final String STATIC_DIR = "src/main/resources/static";
    private static final String IMAGES_DIR = STATIC_DIR + "/images";
    private static final String DEFAULT_IMAGES_DIR = IMAGES_DIR + "/default";
    private static final String CUSTOM_IMAGES_DIR = IMAGES_DIR + "/personnalisees";
    private static final String[] DEFAULT_CATEGORIES = {"sport", "esport", "nintendo"};
    
    @Value("${app.upload.dir}")
    private String uploadDir;
    
    private final Environment environment;
    
    public WebConfig(Environment environment) {
        this.environment = environment;
        
        // Initialiser la structure des dossiers au démarrage
        try {
            // Créer le dossier images s'il n'existe pas
            Path imagesPath = Paths.get(IMAGES_DIR);
            if (!Files.exists(imagesPath)) {
                Files.createDirectories(imagesPath);
                logger.info("Dossier images créé: {}", imagesPath.toAbsolutePath());
            }

            // Créer le dossier des images par défaut et ses sous-catégories
            Path defaultImagesPath = Paths.get(DEFAULT_IMAGES_DIR);
            if (!Files.exists(defaultImagesPath)) {
                Files.createDirectories(defaultImagesPath);
                logger.info("Dossier des images par défaut créé: {}", defaultImagesPath.toAbsolutePath());
                
                // Créer les sous-dossiers pour chaque catégorie
                for (String category : DEFAULT_CATEGORIES) {
                    Path categoryPath = defaultImagesPath.resolve(category);
                    if (!Files.exists(categoryPath)) {
                        Files.createDirectories(categoryPath);
                        logger.info("Dossier de catégorie créé: {}", categoryPath.toAbsolutePath());
                    }
                }
            }

            // Créer le dossier des images personnalisées
            Path customImagesPath = Paths.get(CUSTOM_IMAGES_DIR);
            if (!Files.exists(customImagesPath)) {
                Files.createDirectories(customImagesPath);
                logger.info("Dossier des images personnalisées créé: {}", customImagesPath.toAbsolutePath());
            }
        } catch (IOException e) {
            logger.error("Erreur lors de la création des dossiers d'images: {}", e.getMessage());
        }
    }

    @Override
    public void addResourceHandlers(@NonNull ResourceHandlerRegistry registry) {
        // Vérifier si nous sommes en production ou en développement
        boolean isProd = Arrays.asList(environment.getActiveProfiles()).contains("prod");
        logger.info("Configuration des ressources en mode {}", isProd ? "PRODUCTION" : "DÉVELOPPEMENT");
        
        if (isProd) {
            // En production : servir les images depuis le volume Docker
            configureResourcesForProduction(registry);
        } else {
            // En développement : servir les images depuis le système de fichiers local
            configureResourcesForDevelopment(registry);
        }
                
        // Configuration pour l'interface Angular (SPA)
        registry.addResourceHandler("/**")
                .addResourceLocations("classpath:/static/")
                .resourceChain(true)
                .addResolver(new PathResourceResolver() {
                    @Override
                    protected Resource getResource(@NonNull String resourcePath, @NonNull Resource location) throws IOException {
                        Resource resource = super.getResource(resourcePath, location);
                        if (resource == null) {
                            // Si la ressource n'est pas trouvée, renvoyer l'index.html (pour Angular router)
                            return new ClassPathResource("/static/index.html");
                        }
                        return resource;
                    }
                });
    }
    
    /**
     * Configure les ressources pour l'environnement de production (Docker)
     */
    private void configureResourcesForProduction(ResourceHandlerRegistry registry) {
        // Images par défaut depuis le volume Docker
        String defaultImagesLocation = "file:" + uploadDir + "/default/";
        registry.addResourceHandler("/api/images/default/**")
                .addResourceLocations(defaultImagesLocation)
                .setCachePeriod(3600);
        logger.info("Images par défaut configurées en production: /api/images/default/** -> {}", defaultImagesLocation);
        
        // Images personnalisées depuis le volume Docker
        String customImagesLocation = "file:" + uploadDir + "/personnalisees/";
        registry.addResourceHandler("/api/images/personnalisees/**")
                .addResourceLocations(customImagesLocation)
                .setCachePeriod(3600);
        logger.info("Images personnalisées configurées en production: /api/images/personnalisees/** -> {}", customImagesLocation);
    }
    
    /**
     * Configure les ressources pour l'environnement de développement
     */
    private void configureResourcesForDevelopment(ResourceHandlerRegistry registry) {
        // Images par défaut depuis le classpath
        registry.addResourceHandler("/api/images/default/**")
                .addResourceLocations("classpath:/static/images/default/")
                .setCachePeriod(3600);
        logger.info("Images par défaut configurées en développement: /api/images/default/** -> classpath:/static/images/default/");
        
        // Images personnalisées depuis le système de fichiers local
        registry.addResourceHandler("/api/images/personnalisees/**")
                .addResourceLocations("file:" + CUSTOM_IMAGES_DIR + "/")
                .setCachePeriod(3600);
        logger.info("Images personnalisées configurées en développement: /api/images/personnalisees/** -> file:{}/", CUSTOM_IMAGES_DIR);
    }
    
    @Override
    public void addCorsMappings(@NonNull CorsRegistry registry) {
        // Configuration par défaut
        registry.addMapping("/**")
                .allowedOrigins("http://localhost:4200","http://91.99.99.31")
                .allowedMethods("GET", "POST", "PUT", "DELETE", "OPTIONS")
                .allowedHeaders("*")
                .allowCredentials(true)
                .maxAge(3600);
        
        // Configuration spécifique pour les endpoints publics
        registry.addMapping("/api/games/*/public-info")
                .allowedOrigins("*")
                .allowedMethods("GET", "OPTIONS")
                .allowedHeaders("*")
                .allowCredentials(false);
        
        registry.addMapping("/api/games/*/verify-password")
                .allowedOrigins("*")
                .allowedMethods("POST", "OPTIONS")
                .allowedHeaders("*")
                .allowCredentials(false);
    }

    @PostConstruct
    public void initializeDefaultImages() {
        try {
            // En mode développement uniquement
            if (!Arrays.asList(environment.getActiveProfiles()).contains("prod")) {
                logger.info("Initialisation des images par défaut en mode développement");
                
                // Copier les images par défaut depuis les ressources si nécessaire
                for (String category : DEFAULT_CATEGORIES) {
                    Path categoryPath = Paths.get(DEFAULT_IMAGES_DIR, category);
                    
                    // Si le dossier de catégorie est vide, copier les images par défaut
                    if (Files.exists(categoryPath) && !Files.list(categoryPath).findFirst().isPresent()) {
                        // Chemin vers les ressources d'images par défaut
                        String resourcePath = "/default-images/" + category;
                        Resource resource = new ClassPathResource(resourcePath);
                        
                        if (resource.exists()) {
                            // Copier toutes les images de la catégorie
                            File resourceDir = resource.getFile();
                            if (resourceDir.isDirectory()) {
                                for (File imageFile : resourceDir.listFiles()) {
                                    if (imageFile.isFile()) {
                                        Files.copy(
                                            imageFile.toPath(),
                                            categoryPath.resolve(imageFile.getName()),
                                            StandardCopyOption.REPLACE_EXISTING
                                        );
                                        logger.info("Image copiée: {} -> {}", 
                                            imageFile.getName(), 
                                            categoryPath.resolve(imageFile.getName())
                                        );
                                    }
                                }
                            }
                        } else {
                            logger.warn("Ressource non trouvée: {}", resourcePath);
                        }
                    }
                }
            } else {
                logger.info("Mode production - l'initialisation des images est gérée par le service d'images");
            }
        } catch (IOException e) {
            logger.error("Erreur lors de l'initialisation des images par défaut: {}", e.getMessage());
        }
    }
} 