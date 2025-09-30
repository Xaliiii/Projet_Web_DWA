package org.example.model;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

/**
 * Entité représentant une grille d'images pour le jeu
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "grids")
public class Grid {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_grid")
    private Integer id;
    
    @Column(name = "name", nullable = false)
    private String name;
    
    @Column(name = "description")
    private String description;
    
    @Column(name = "num_elements")
    private Integer numElements; // Nombre d'éléments dans la grille
    
    @Column(name = "category")
    private String category; // sport, esport, nintendo, custom, etc.
    
    @Column(name = "is_custom")
    private Boolean isCustom = false;
    
    @Column(name = "is_immutable")
    private Boolean isImmutable = false;
    
    // Relations
    @OneToMany(mappedBy = "grid")
    private List<Game> games;
    
    // Relation avec les images via GridImage
    @OneToMany(mappedBy = "grid", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<GridImage> gridImages = new ArrayList<>();
    
    // Créateur de la grille (uniquement pour les grilles personnalisées)
    @ManyToOne
    @JoinColumn(name = "id_creator")
    private User creator;
    
    /**
     * Vérifie si la grille est de type par défaut 
     * @return true si c'est une grille par défaut, false sinon
     */
    public boolean isDefaultGrid() {
        return !isCustom;
    }

    /**
     * Récupère la liste des images de la grille
     */
    public List<Image> getImages() {
        return gridImages.stream()
            .sorted((a, b) -> Integer.compare(a.getPosition(), b.getPosition()))
            .map(GridImage::getImage)
            .collect(Collectors.toList());
    }

    /**
     * Définit la liste des images de la grille
     */
    public void setImages(List<Image> images) {
        // Supprimer toutes les anciennes relations
        this.gridImages.clear();
        
        // Créer les nouvelles relations
        if (images != null) {
            for (int i = 0; i < images.size(); i++) {
                GridImage gridImage = new GridImage();
                gridImage.setGrid(this);
                gridImage.setImage(images.get(i));
                gridImage.setPosition(i);
                this.gridImages.add(gridImage);
            }
        }
    }
} 