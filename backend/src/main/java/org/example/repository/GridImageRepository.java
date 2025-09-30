package org.example.repository;

import org.example.model.GridImage;
import org.example.model.Grid;
import org.example.model.Image;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

/**
 * Repository pour accéder aux données de la relation Grid-Image
 */
@Repository
public interface GridImageRepository extends JpaRepository<GridImage, Long> {
    
    /**
     * Trouve toutes les relations pour une grille donnée
     * @param grid la grille
     * @return la liste des relations GridImage
     */
    List<GridImage> findByGridOrderByPosition(Grid grid);
    
    /**
     * Trouve toutes les relations pour une image donnée
     * @param image l'image
     * @return la liste des relations GridImage
     */
    List<GridImage> findByImage(Image image);
    
    /**
     * Supprime toutes les relations pour une grille donnée
     * @param grid la grille
     */
    void deleteByGrid(Grid grid);
} 