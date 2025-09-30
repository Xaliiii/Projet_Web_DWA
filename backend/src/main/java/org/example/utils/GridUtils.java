package org.example.utils;

import org.example.model.Grid;

/**
 * Classe utilitaire pour la gestion des grilles
 */
public class GridUtils {

    /**
     * Détermine la catégorie d'une grille en fonction de ses caractéristiques
     * @param name Nom de la grille
     * @param description Description de la grille
     * @return La catégorie déterminée
     */
    public static String determineGridCategory(String name, String description) {
        if (name == null && description == null) {
            return "custom";
        }
        
        // Convertir en minuscules pour faciliter la recherche
        String nameLower = name != null ? name.toLowerCase() : "";
        String descLower = description != null ? description.toLowerCase() : "";
        
        // Déterminer la catégorie en fonction du nom ou de la description
        if (nameLower.contains("sport") || descLower.contains("sportif") || descLower.contains("sport")) {
            return "sport";
        } else if (nameLower.contains("esport") || descLower.contains("jeux video") || 
                   descLower.contains("jeu video") || descLower.contains("gaming")) {
            return "esport";
        } else if (nameLower.contains("nintendo") || descLower.contains("nintendo") || 
                   descLower.contains("mario") || descLower.contains("zelda")) {
            return "nintendo";
        }
        
        // Par défaut, c'est une grille personnalisée
        return "custom";
    }
    
    /**
     * Détermine la catégorie d'une grille en fonction de ses caractéristiques
     * @param grid La grille à analyser
     * @return La catégorie déterminée
     */
    public static String determineGridCategory(Grid grid) {
        if (grid == null) {
            return "custom";
        }
        
        // Si la grille a déjà une catégorie définie, la retourner
        if (grid.getCategory() != null && !grid.getCategory().isEmpty()) {
            return grid.getCategory();
        }
        
        return determineGridCategory(grid.getName(), grid.getDescription());
    }
} 