package org.example.model;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.example.model.enums.GameStatus;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Entité représentant une partie de jeu
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "games")
public class Game {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_game")
    private Long id;
    
    @Column(name = "name")
    private String name;

    
    
    @Column(name = "num_rounds")
    private Integer numRounds;
    
    @Column(name = "num_turns")
    private Integer numTurns;
    
    @Column(name = "is_private")
    private Boolean isPrivate;
    
    @Column(name = "game_password")
    private String gamePassword;
    
    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    private GameStatus status;
    
    @Column(name = "creation_date")
    private LocalDateTime creationDate;
    
    // Relations
    @ManyToOne
    @JoinColumn(name = "id_user")
    private User creator;
    
    @OneToMany(mappedBy = "game")
    private List<Round> rounds;
    
    @OneToMany(mappedBy = "game", fetch = FetchType.EAGER)
    private List<Participation> participations;
    
    // Relation avec Grid
    @ManyToOne
    @JoinColumn(name = "id_grid")
    private Grid grid;
} 