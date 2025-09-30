package org.example.model;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.example.model.enums.RoundStatus;

import java.util.List;

/**
 * Entité représentant un tour de jeu
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "rounds")
public class Round {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_round")
    private Long id;
    
    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    private RoundStatus status;
    
    // Relations
    @ManyToOne
    @JoinColumn(name = "id_game")
    private Game game;
    
    // Relation avec History
    @OneToMany(mappedBy = "round")
    private List<History> histories;
} 