package org.example.repository;

import org.example.model.Grid;
import org.example.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Repository pour accéder aux données des grilles
 */
@Repository
public interface GridRepository extends JpaRepository<Grid, Integer> {

    /**
     * Trouve une grille par son nom
     * @param name le nom de la grille
     * @return la grille trouvée ou un Optional vide
     */
    Optional<Grid> findByName(String name);
    
    /**
     * Vérifie si une grille existe déjà avec ce nom
     * @param name le nom à vérifier
     * @return true si le nom existe, false sinon
     */
    Boolean existsByName(String name);
    
    /**
     * Trouve des grilles par nom contenant un mot-clé (insensible à la casse)
     * @param keyword le mot-clé à rechercher dans le nom
     * @return liste des grilles correspondantes
     */
    List<Grid> findByNameContainingIgnoreCase(String keyword);
    
    /**
     * Trouve des grilles par créateur et qui sont personnalisées
     * @param creator l'utilisateur créateur
     * @return liste des grilles personnalisées de l'utilisateur
     */
    List<Grid> findByCreatorAndIsCustomTrue(User creator);
    
    /**
     * Compte le nombre de grilles qui ne sont pas personnalisées
     * @return nombre de grilles par défaut (non personnalisées)
     */
    long countByIsCustomFalse();
    
    /**
     * Récupère toutes les grilles par défaut
     * @return liste des grilles par défaut
     */
    List<Grid> findByIsCustomFalse();
    
    /**
     * Récupère toutes les grilles personnalisées
     * @return liste des grilles personnalisées
     */
    List<Grid> findByIsCustomTrue();

    // Méthode pour trouver les grilles par catégorie
    List<Grid> findByCategory(String category);
} 