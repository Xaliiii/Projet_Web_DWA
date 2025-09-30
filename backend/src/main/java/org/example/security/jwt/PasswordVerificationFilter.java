package org.example.security.jwt;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Arrays;
import java.util.List;

/**
 * Filtre pour ignorer l'authentification sur certains endpoints spécifiques
 * qui nécessitent un accès public, comme la vérification de mot de passe
 */
@Component
public class PasswordVerificationFilter extends OncePerRequestFilter {
    
    private static final Logger logger = LoggerFactory.getLogger(PasswordVerificationFilter.class);
    
    private static final String API_GAMES_PATH = "/api/games/";
    
    // Liste des suffixes d'endpoint qui doivent être accessibles publiquement
    private static final List<String> PUBLIC_ENDPOINT_SUFFIXES = Arrays.asList(
        "/verify-password",
        "/public-info"
    );
    
    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {
        
        String requestPath = request.getRequestURI();
        logger.debug("Traitement de la requête: {}", requestPath);
        
        // Vérifie si ce chemin est un endpoint public
        if (isPublicEndpoint(requestPath)) {
            logger.info("Autorisation automatique de l'accès à l'endpoint public: {}", requestPath);
            
            // Configurer les en-têtes CORS pour cette requête
            response.setHeader("Access-Control-Allow-Origin", "*");
            response.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
            response.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
            
            // Si c'est une requête OPTIONS (preflight), renvoyer OK immédiatement
            if (request.getMethod().equals("OPTIONS")) {
                response.setStatus(HttpServletResponse.SC_OK);
                return;
            }
        }
        
        // Continuer la chaîne de filtres
        filterChain.doFilter(request, response);
    }
    
    /**
     * Vérifie si le chemin de la requête correspond à un endpoint public
     * @param path Le chemin de la requête
     * @return true si c'est un endpoint public
     */
    private boolean isPublicEndpoint(String path) {
        if (path == null || !path.startsWith(API_GAMES_PATH)) {
            return false;
        }
        
        // Vérifier si le chemin se termine par l'un des suffixes publics
        return PUBLIC_ENDPOINT_SUFFIXES.stream()
                .anyMatch(suffix -> path.endsWith(suffix));
    }
} 