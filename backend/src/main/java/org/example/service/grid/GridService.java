package org.example.service.grid;

import org.example.dto.grid.GridCreationDTO;
import org.example.dto.grid.GridDTO;
import org.example.dto.grid.GridListDTO;
import org.springframework.web.multipart.MultipartFile;


/**
 * Interface de service pour la gestion des grilles
 */
public interface GridService {
    
    /**
     * Récupère des grilles selon divers critères
     * @param keyword Mot-clé de recherche (optionnel)
     * @param category Catégorie (optionnel): "default", "custom" ou null pour toutes
     * @param userId ID de l'utilisateur pour récupérer ses grilles personnalisées (optionnel)
     * @param detailed Si true, inclut les détails complets (images, etc.)
     * @return DTO contenant les grilles et métadonnées
     */
    GridListDTO getGrids(String keyword, String category, Long userId, boolean detailed);
    
    /**
     * Récupère une grille par son ID
     * @param id L'ID de la grille
     * @return DTO contenant la grille ou null si non trouvée
     */
    GridDTO getGridById(Integer id);
    
    /**
     * Crée une nouvelle grille personnalisée
     * @param gridCreationDTO Les données de la grille à créer
     * @param userId L'ID de l'utilisateur créateur
     * @return DTO contenant les détails de la grille créée
     */
    GridDTO createGrid(GridCreationDTO gridCreationDTO, Long userId);
    
    /**
     * Met à jour une grille existante
     * @param id L'ID de la grille à mettre à jour
     * @param gridDTO Les nouvelles données de la grille
     * @param userId L'ID de l'utilisateur effectuant la mise à jour (pour vérification d'autorisation)
     * @return DTO contenant les détails de la grille mise à jour
     */
    GridDTO updateGrid(Integer id, GridDTO gridDTO, Long userId);
    
    /**
     * Supprime une grille
     * @param id L'ID de la grille à supprimer
     * @param userId L'ID de l'utilisateur effectuant la suppression (pour vérification d'autorisation)
     * @return true si la suppression a réussi, false sinon
     */
    boolean deleteGrid(Integer id, Long userId);
    
    /**
     * Gère les images d'une grille (ajout/suppression/mise à jour)
     * @param gridId L'ID de la grille
     * @param imageId L'ID de l'image (optionnel, pour ajout/suppression)
     * @param position La position de l'image dans la grille (optionnel)
     * @param file Le fichier image à télécharger (optionnel, pour ajout/mise à jour)
     * @param userId L'ID de l'utilisateur effectuant l'action (pour vérification d'autorisation)
     * @param operation Opération à effectuer: "add", "remove", "upload"
     * @return DTO contenant la grille mise à jour ou le chemin de l'image téléchargée
     */
    Object manageGridImage(Integer gridId, Long imageId, Integer position, 
                        MultipartFile file, Long userId, String operation);
    
    /**
     * Initialise ou réinitialise les grilles par défaut du système
     * @param force Si true, supprime les grilles par défaut existantes avant de les recréer
     * @return true si l'initialisation a réussi, false sinon
     */
    boolean initializeDefaultGrids(boolean force);
} 