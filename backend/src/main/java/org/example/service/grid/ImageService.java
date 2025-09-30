package org.example.service.grid;

import org.example.dto.grid.ImageCreationDTO;
import org.example.dto.grid.ImageDTO;
import org.example.dto.grid.ImageListDTO;
import org.example.model.Image;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

/**
 * Service pour la gestion des images
 */
public interface ImageService {
    
    /**
     * Récupère une image par son ID
     * @param imageId L'ID de l'image
     * @return L'image correspondante
     */
    ImageDTO getImageById(Long imageId);
    
    /**
     * Récupère toutes les images d'une catégorie
     * @param category La catégorie d'images
     * @param creatorId L'ID de l'utilisateur créateur (optionnel)
     * @return La liste des images de cette catégorie
     */
    ImageListDTO getImagesByCategory(String category, Long creatorId);
    
    /**
     * Récupère toutes les images associées à une grille
     * @param gridId L'ID de la grille
     * @return La liste des images de la grille
     */
    ImageListDTO getImagesForGrid(Integer gridId);
    
    /**
     * Ajoute une nouvelle image
     * @param imageDTO Les données de l'image à créer
     * @return L'image créée
     */
    ImageDTO createImage(ImageCreationDTO imageDTO);
    
    /**
     * Télécharge une image et crée l'entrée correspondante
     * @param file Le fichier image
     * @param name Le nom de l'image
     * @param category La catégorie de l'image
     * @param position La position de l'image dans la grille
     * @return L'image créée
     */
    ImageDTO uploadImage(MultipartFile file, String name, String category, Integer position);
    
    /**
     * Télécharge une image et crée l'entrée correspondante, avec l'ID de l'utilisateur qui l'a uploadée
     * @param file Le fichier image
     * @param name Le nom de l'image
     * @param category La catégorie de l'image
     * @param position La position de l'image dans la grille
     * @param userId L'ID de l'utilisateur qui a uploadé l'image
     * @return L'image créée
     */
    ImageDTO uploadImage(MultipartFile file, String name, String category, Integer position, Long userId);
    
    /**
     * Vérifie si une grille possède des images
     * @param gridId L'ID de la grille
     * @return true si la grille possède des images, false sinon
     */
    boolean hasImages(Integer gridId);
    
    /**
     * Récupère une entité Image par son ID
     * @param imageId L'ID de l'image
     * @return L'entité Image
     */
    Image getImageEntityById(Long imageId);
    
    /**
     * Crée une nouvelle entrée d'image pour une ressource statique
     * @param name Le nom de l'image
     * @param imageUrl L'URL de l'image
     * @param category La catégorie de l'image
     * @return L'image créée
     */
    ImageDTO createStaticImageReference(String name, String imageUrl, String category);
    
    /**
     * Récupère la liste de toutes les catégories disponibles
     * @param creatorId L'ID de l'utilisateur créateur (optionnel)
     * @return La liste des catégories disponibles
     */
    List<String> getAllCategories(Long creatorId);
    
    /**
     * Crée une nouvelle catégorie
     * @param categoryName Le nom de la catégorie à créer
     * @return true si la catégorie a été créée, false si elle existe déjà
     */
    boolean createCategory(String categoryName);
    
    /**
     * Crée une référence à une image existante
     * @param name Le nom de l'image
     * @param imageUrl L'URL de l'image
     * @param category La catégorie de l'image
     * @return L'image créée
     */
    ImageDTO createImageReference(String name, String imageUrl, String category);
} 