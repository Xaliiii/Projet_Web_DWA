package org.example.model;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Entité représentant la relation entre une grille et une image, avec la position de l'image dans la grille
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "grid_image")
public class GridImage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne
    @JoinColumn(name = "id_grid", nullable = false)
    private Grid grid;

    @ManyToOne
    @JoinColumn(name = "id_image", nullable = false)
    private Image image;

    @Column(name = "position")
    private Integer position;
} 