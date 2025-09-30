package org.example.model;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.example.model.enums.AnswerType;

import java.time.LocalDateTime;

/**
 * Entité représentant l'historique des questions/réponses
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "histories")
public class History {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_history")
    private Long id;
    
    @Column(name = "question", length = 500)
    private String question;
    
    @Enumerated(EnumType.STRING)
    @Column(name = "answer")
    private AnswerType answer; // "YES", "NO"
    
    @Column(name = "datetime")
    private LocalDateTime datetime;
    
    // Relations
    @ManyToOne
    @JoinColumn(name = "id_user")
    private User user;
    
    @ManyToOne
    @JoinColumn(name = "id_round")
    private Round round;
} 