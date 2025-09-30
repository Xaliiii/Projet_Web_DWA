package org.example.model;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.time.LocalDateTime;

/**
 * Entité représentant un utilisateur du jeu
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "users",
       uniqueConstraints = {
           @UniqueConstraint(columnNames = "username")
       })
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_user")
    private Long id;

    @NotBlank
    @Size(max = 20)
    @Column(name = "username", nullable = false, unique = true)
    private String username;

    @NotBlank
    @Size(max = 120)
    @Column(name = "password", nullable = false)
    private String password;
    
    @Column(name = "age")
    private Integer age;
    
    @Column(name = "gender")
    private String gender;
    
    @Column(name = "games_played")
    private Integer gamesPlayed = 0;
    
    @Column(name = "victories")
    private Integer victories = 0;
    
    @Column(name = "total_score")
    private Integer totalScore = 0;
    
    @Column(name = "last_activity_timestamp")
    private LocalDateTime lastActivityTimestamp;
    
    @Column(name = "last_login_timestamp")
    private LocalDateTime lastLoginTimestamp;
    
    // Relations
    @OneToMany(mappedBy = "creator")
    private List<Game> createdGames;
    
    @OneToMany(mappedBy = "user")
    private List<History> histories;
    
    @OneToMany(mappedBy = "user")
    private List<Participation> participations;
} 