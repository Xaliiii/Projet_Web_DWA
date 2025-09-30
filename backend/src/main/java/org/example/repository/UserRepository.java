package org.example.repository;

import org.example.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

/**
 * Repository pour accéder aux données des utilisateurs
 */
@Repository
public interface UserRepository extends JpaRepository<User, Long> {
    
    /**
     * Trouve un utilisateur par son nom d'utilisateur
     * @param username le nom d'utilisateur à rechercher
     * @return l'utilisateur trouvé ou un Optional vide
     */
    Optional<User> findByUsername(String username);
    
    /**
     * Vérifie si un nom d'utilisateur existe déjà
     * @param username le nom d'utilisateur à vérifier
     * @return true si le nom d'utilisateur existe, false sinon
     */
    Boolean existsByUsername(String username);
} 