package org.example;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * Classe principale de l'application backend
 * Point d'entrée de l'application Spring Boot
 */
@SpringBootApplication
public class BackendApplication {

    /**
     * Méthode principale pour démarrer l'application
     * @param args 
     */
    public static void main(String[] args) {
        SpringApplication.run(BackendApplication.class, args);
    }
} 