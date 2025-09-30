package org.example.model;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.example.model.enums.ParticipationRole;

/**
 * Entité représentant la participation d'un utilisateur à une partie
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "participations")
public class Participation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    @Enumerated(EnumType.STRING)
    @Column(name = "roles", nullable = false)
    private ParticipationRole role; // "player", "spectator"
    
    @Column(name = "score")
    private Integer score = 0;
    
    // Relations
    @ManyToOne
    @JoinColumn(name = "id_user")
    private User user;
    
    @ManyToOne
    @JoinColumn(name = "id_game")
    private Game game;
} 