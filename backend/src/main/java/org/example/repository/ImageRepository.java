package org.example.repository;

import org.example.model.Image;
import org.example.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Repository pour accéder aux données des images
 */
@Repository
public interface ImageRepository extends JpaRepository<Image, Long> {

    /**
     * Trouve une image par son nom
     * @param name le nom de l'image
     * @return l'image trouvée ou un Optional vide
     */
    Optional<Image> findByName(String name);
    
    /**
     * Vérifie si une image existe déjà avec ce nom
     * @param name le nom à vérifier
     * @return true si le nom existe, false sinon
     */
    Boolean existsByName(String name);
    
    /**
     * Recherche des images par attribut
     * @param attribute l'attribut à rechercher
     * @return la liste des images correspondantes
     */
    List<Image> findByAttributesContaining(String attribute);

    /**
     * Trouve toutes les images d'une catégorie spécifique
     * @param category La catégorie à rechercher
     * @return La liste des images de cette catégorie
     */
    List<Image> findByCategory(String category);

    /**
     * Trouve une image par son URL
     * @param imageUrl L'URL de l'image à rechercher
     * @return L'image correspondante, si elle existe
     */
    Optional<Image> findByImageUrl(String imageUrl);
    
    /**
     * Trouve une image par son nom et sa catégorie
     * @param name Le nom de l'image
     * @param category La catégorie de l'image
     * @return L'image correspondante, si elle existe
     */
    Optional<Image> findByNameAndCategory(String name, String category);
    
    /**
     * Récupère toutes les catégories distinctes présentes dans la base de données
     * @return La liste des catégories distinctes
     */
    @Query("SELECT DISTINCT i.category FROM Image i WHERE i.category IS NOT NULL")
    List<String> findDistinctCategories();

    /**
     * Trouve les images par catégorie et créateur
     * @param category la catégorie des images
     * @param creator le créateur des images
     * @return liste des images correspondantes
     */
    List<Image> findByCategoryAndCreator(String category, User creator);
    
    /**
     * Trouve les catégories distinctes créées par un utilisateur
     * @param creator le créateur des images
     * @return liste des catégories distinctes
     */
    @Query("SELECT DISTINCT i.category FROM Image i WHERE i.creator = :creator")
    List<String> findDistinctCategoriesByCreator(User creator);

    /**
     * Trouve une image par son nom, sa catégorie et son créateur
     * @param name Le nom de l'image
     * @param category La catégorie de l'image
     * @param creator Le créateur de l'image
     * @return L'image correspondante, si elle existe
     */
    Optional<Image> findByNameAndCategoryAndCreator(String name, String category, User creator);
} 