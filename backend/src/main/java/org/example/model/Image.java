package org.example.model;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/**
 * Entité représentant une image utilisée dans le jeu
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "images")
public class Image {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_image")
    private Long id;
    
    @Column(name = "name", nullable = false)
    private String name;
    
    @Column(name = "image_url", nullable = false)
    private String imageUrl;
    
    @Column(name = "category")
    private String category; // sport, esport, nintendo, custom, etc.
    
    @Column(name = "attributes", columnDefinition = "TEXT")
    private String attributes; // Stocké sous forme de JSON pour les caractéristiques (cheveux, lunettes, etc.)

    @Column(name = "is_static_resource")
    private Boolean isStaticResource = false;

    // Ajout de la relation avec User pour savoir qui a uploadé l'image
    @ManyToOne
    @JoinColumn(name = "id_creator")
    private User creator;

    // Relations avec les grilles via GridImage
    @OneToMany(mappedBy = "image", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<GridImage> gridImages = new ArrayList<>();

    /**
     * Récupère la position de l'image dans une grille spécifique
     */
    public Integer getPosition() {
        if (gridImages.isEmpty()) {
            return 0;
        }
        // Par défaut, prendre la première position trouvée
        return gridImages.get(0).getPosition();
    }

    /**
     * Définit la position de l'image dans une grille spécifique
     */
    public void setPosition(Integer position) {
        if (!gridImages.isEmpty()) {
            gridImages.get(0).setPosition(position);
        }
    }

    /**
     * Récupère la position de l'image dans une grille spécifique
     */
    public Integer getPositionInGrid(Grid grid) {
        return gridImages.stream()
            .filter(gi -> gi.getGrid().equals(grid))
            .findFirst()
            .map(GridImage::getPosition)
            .orElse(0);
    }

    /**
     * Définit la position de l'image dans une grille spécifique
     */
    public void setPositionInGrid(Grid grid, Integer position) {
        Optional<GridImage> gridImage = gridImages.stream()
            .filter(gi -> gi.getGrid().equals(grid))
            .findFirst();

        if (gridImage.isPresent()) {
            gridImage.get().setPosition(position);
        } else {
            GridImage newGridImage = new GridImage();
            newGridImage.setGrid(grid);
            newGridImage.setImage(this);
            newGridImage.setPosition(position);
            gridImages.add(newGridImage);
        }
    }
} 