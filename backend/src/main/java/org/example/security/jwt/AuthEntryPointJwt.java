package org.example.security.jwt;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

/**
 * @brief Point d'entrée pour la gestion des erreurs d'authentification
 * 
 * Ce composant est déclenché lorsqu'un utilisateur non authentifié tente d'accéder
 * à des ressources sécurisées. Il renvoie des réponses d'erreur formatées.
 */
@Component
public class AuthEntryPointJwt implements AuthenticationEntryPoint {

    private static final Logger logger = LoggerFactory.getLogger(AuthEntryPointJwt.class);

    /**
     * @brief Méthode invoquée lorsque des erreurs d'authentification se produisent
     * 
     * Génère et renvoie une réponse JSON avec les détails de l'erreur lorsqu'un
     * utilisateur tente d'accéder à une ressource sécurisée sans authentification appropriée.
     * 
     * @param request La requête HTTP
     * @param response La réponse HTTP
     * @param authException L'exception d'authentification
     * @throws IOException Si une erreur d'E/S se produit
     * @throws ServletException Si une erreur de servlet se produit
     */
    @Override
    public void commence(HttpServletRequest request, HttpServletResponse response, AuthenticationException authException)
            throws IOException, ServletException {
        logger.error("Erreur d'authentification: {}", authException.getMessage());

        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);

        final Map<String, Object> body = new HashMap<>();
        body.put("status", HttpServletResponse.SC_UNAUTHORIZED);
        body.put("error", "Non autorisé");
        body.put("message", authException.getMessage());
        body.put("path", request.getServletPath());

        final ObjectMapper mapper = new ObjectMapper();
        mapper.writeValue(response.getOutputStream(), body);
    }
} 