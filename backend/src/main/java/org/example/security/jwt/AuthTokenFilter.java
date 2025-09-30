package org.example.security.jwt;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Arrays;
import java.util.List;

/**
 * @brief Filtre pour valider les JWT dans les requêtes
 * 
 * Ce filtre intercepte toutes les requêtes HTTP et valide le token JWT dans les cookies.
 * Si le token est valide, il authentifie l'utilisateur et définit l'authentification dans le contexte de sécurité.
 */
@Component
@RequiredArgsConstructor
public class AuthTokenFilter extends OncePerRequestFilter {

    private final JwtUtils jwtUtils;
    private final UserDetailsService userDetailsService;

    private static final Logger logger = LoggerFactory.getLogger(AuthTokenFilter.class);
    
    // Liste des chemins qui sont accessibles sans authentification
    private static final List<String> PUBLIC_PATH_PATTERNS = Arrays.asList(
        "/api/auth/",
        "/api/public/",
        "/api/games/public",
        "/api/games/grids/",
        "/api/info/",
        "/ws/",
        "/topic/",
        "/app/"
    );
    
    // Liste des suffixes d'endpoint qui doivent être accessibles publiquement
    private static final List<String> PUBLIC_ENDPOINT_SUFFIXES = Arrays.asList(
        "/verify-password",
        "/public-info",
        "/direct"
    );

    /**
     * @brief Méthode interne de filtrage qui traite chaque requête HTTP une fois
     * 
     * Cette méthode extrait le JWT des cookies, le valide, et si valide,
     * définit l'authentification de l'utilisateur dans le contexte de sécurité.
     * 
     * @param request La requête HTTP
     * @param response La réponse HTTP
     * @param filterChain La chaîne de filtres à continuer de traiter
     * @throws ServletException Si une erreur de servlet se produit
     * @throws IOException Si une erreur d'E/S se produit
     */
    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request, 
            @NonNull HttpServletResponse response, 
            @NonNull FilterChain filterChain)
            throws ServletException, IOException {
        
        final String requestPath = request.getRequestURI();
        
        // Ne pas appliquer l'authentification pour les chemins publics
        if (isPublicPath(requestPath)) {
            logger.debug("Chemin public détecté, authentification ignorée: {}", requestPath);
            filterChain.doFilter(request, response);
            return;
        }
        
        try {
            // Extraction du JWT depuis les cookies
            String jwt = jwtUtils.getJwtFromCookies(request);
            
            if (jwt != null && jwtUtils.validateJwtToken(jwt)) {
                String username = jwtUtils.getUserNameFromJwtToken(jwt);

                UserDetails userDetails = userDetailsService.loadUserByUsername(username);
                
                UsernamePasswordAuthenticationToken authentication =
                        new UsernamePasswordAuthenticationToken(
                                userDetails,
                                null,
                                userDetails.getAuthorities());
                authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));

                SecurityContextHolder.getContext().setAuthentication(authentication);
                logger.debug("Authentification réussie pour l'utilisateur: {}", username);
            } else if (jwt != null) {
                logger.warn("JWT invalide trouvé dans la requête: {}", requestPath);
            }
        } catch (Exception e) {
            logger.error("Impossible de définir l'authentification de l'utilisateur: {}", e.getMessage(), e);
        }

        filterChain.doFilter(request, response);
    }
    
    /**
     * Vérifie si le chemin de la requête est un chemin public qui ne nécessite pas d'authentification
     * @param path Le chemin de la requête
     * @return true si c'est un chemin public
     */
    private boolean isPublicPath(String path) {
        if (path == null) {
            return false;
        }
        
        // Vérifier si le chemin correspond à l'un des modèles publics
        for (String publicPattern : PUBLIC_PATH_PATTERNS) {
            if (path.startsWith(publicPattern)) {
                return true;
            }
        }
        
        // Vérifier les endpoints spécifiques avec ID (/api/games/{id}/public-info, etc.)
        if (path.startsWith("/api/games/")) {
            for (String suffix : PUBLIC_ENDPOINT_SUFFIXES) {
                if (path.endsWith(suffix)) {
                    return true;
                }
            }
        }
        
        return false;
    }
} 