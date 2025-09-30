package org.example.security.jwt;

import io.jsonwebtoken.*;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;

import org.example.security.services.user.impl.UserDetailsImpl;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;
import org.springframework.web.util.WebUtils;

import javax.crypto.SecretKey;
import java.util.Date;

/**
 * @brief Classe utilitaire pour la gestion des JWT
 * 
 * Cette classe fournit des méthodes pour générer, valider et extraire des informations des JWT.
 */
@Component
public class JwtUtils {
    private static final Logger logger = LoggerFactory.getLogger(JwtUtils.class);

    @Value("${app.jwtSecret}")
    private String jwtSecret;

    @Value("${app.jwtExpirationMs}")
    private int jwtExpirationMs;
    
    @Value("${app.jwtCookieName}")
    private String jwtCookie;
    
    @Value("${app.cookieSecure:false}")
    private boolean cookieSecure;
    
    @Value("${app.cookieSameSite:Lax}")
    private String cookieSameSite;

    /**
     * @brief Récupère le JWT depuis les cookies de la requête
     * 
     * @param request La requête HTTP
     * @return Le JWT ou null s'il n'est pas trouvé
     */
    public String getJwtFromCookies(HttpServletRequest request) {
        Cookie cookie = WebUtils.getCookie(request, jwtCookie);
        if (cookie != null) {
            return cookie.getValue();
        } else {
            logger.warn("Aucun cookie JWT [{}] trouvé dans la requête", jwtCookie);
            return null;
        }
    }

    /**
     * @brief Génère un cookie JWT pour la réponse HTTP
     * 
     * @param userPrincipal Les informations de l'utilisateur
     * @return Un cookie contenant le JWT
     */
    public ResponseCookie generateJwtCookie(UserDetailsImpl userPrincipal) {
        String jwt = generateTokenFromUsername(userPrincipal.getUsername());
        
        return ResponseCookie.from(jwtCookie, jwt)
                .path("/")
                .maxAge(24 * 60 * 60) // 24 heures en secondes
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite(cookieSameSite)
                .build();
    }

    /**
     * @brief Génère un cookie vide pour effacer le JWT
     * 
     * @return Un cookie vide pour effacer le JWT
     */
    public ResponseCookie getCleanJwtCookie() {
        return ResponseCookie.from(jwtCookie, "")
                .path("/")
                .maxAge(0)
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite(cookieSameSite) 
                .build();
    }

    /**
     * @brief Extrait le nom d'utilisateur du JWT
     * 
     * @param token Le JWT
     * @return Le nom d'utilisateur
     */
    public String getUserNameFromJwtToken(String token) {
        try {
            String username = Jwts.parserBuilder()
                    .setSigningKey(key())
                    .build()
                    .parseClaimsJws(token)
                    .getBody()
                    .getSubject();
            return username;
        } catch (Exception e) {
            logger.error("Erreur lors de l'extraction du nom d'utilisateur du JWT: {}", e.getMessage());
            return null;
        }
    }
    
    /**
     * @brief Crée une clé secrète à partir du secret JWT
     * 
     * @return La clé secrète
     */
    private SecretKey key() {
        return Keys.hmacShaKeyFor(Decoders.BASE64.decode(jwtSecret));
    }

    /**
     * @brief Valide un JWT
     * 
     * @param authToken Le JWT à valider
     * @return true si le JWT est valide, false sinon
     */
    public boolean validateJwtToken(String authToken) {
        if (authToken == null) {
            logger.error("JWT est null");
            return false;
        }
        
        try {
            Jwts.parserBuilder().setSigningKey(key()).build().parseClaimsJws(authToken);
            return true;
        } catch (SecurityException e) {
            logger.error("JWT invalide (SecurityException): {}", e.getMessage());
        } catch (MalformedJwtException e) {
            logger.error("JWT malformé: {}", e.getMessage());
        } catch (ExpiredJwtException e) {
            logger.error("JWT expiré: {}", e.getMessage());
        } catch (UnsupportedJwtException e) {
            logger.error("JWT non supporté: {}", e.getMessage());
        } catch (IllegalArgumentException e) {
            logger.error("JWT vide: {}", e.getMessage());
        } catch (Exception e) {
            logger.error("Erreur inconnue lors de la validation du JWT: {}", e.getMessage());
        }
        
        return false;
    }
    
    /**
     * @brief Génère un JWT à partir d'un nom d'utilisateur
     * 
     * @param username Le nom d'utilisateur
     * @return Le JWT généré
     */
    public String generateTokenFromUsername(String username) {
        return Jwts.builder()
                .setSubject(username)
                .setIssuedAt(new Date())
                .setExpiration(new Date((new Date()).getTime() + jwtExpirationMs))
                .signWith(key())
                .compact();
    }
} 