package org.example.controller.auth;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.example.dto.auth.LoginDTO;
import org.example.dto.auth.MessageDTO;
import org.example.dto.auth.RegisterDTO;
import org.example.model.User;
import org.example.security.jwt.JwtUtils;
import org.example.security.services.user.impl.UserDetailsImpl;
import org.example.service.user.UserService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.web.bind.annotation.*;


/**
 * @brief Contrôleur pour la gestion de l'authentification
 * 
 * Ce contrôleur gère les opérations d'authentification des utilisateurs, incluant
 * la connexion, l'inscription et la déconnexion.
 */
@CrossOrigin(origins = "${spring.web.cors.allowed-origins}", maxAge = 3600)
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private static final Logger logger = LoggerFactory.getLogger(AuthController.class);
    
    private final AuthenticationManager authenticationManager;
    private final UserService userService;
    private final JwtUtils jwtUtils;

    /**
     * @brief Authentifie un utilisateur
     * 
     * Traite les demandes de connexion en authentifiant les identifiants et
     * génère un cookie JWT si valide.
     * 
     * @param loginRequest La demande de connexion contenant le nom d'utilisateur et le mot de passe
     * @return Réponse avec cookie JWT et informations utilisateur ou message d'erreur
     */
    @PostMapping("/login")
    public ResponseEntity<?> authenticateUser(@Valid @RequestBody LoginDTO loginRequest, @RequestHeader HttpHeaders headers) {
        try {
            // Vérifier que l'utilisateur existe avant de tenter l'authentification
            if (!userService.existsByUsername(loginRequest.getUsername())) {
                logger.error("Login failed: username not found - {}", loginRequest.getUsername());
                return ResponseEntity.badRequest().body(new MessageDTO("Erreur d'authentification: Utilisateur non trouvé"));
            }
            
            try {
                Authentication authentication = authenticationManager.authenticate(
                        new UsernamePasswordAuthenticationToken(loginRequest.getUsername(), loginRequest.getPassword()));
                
                SecurityContextHolder.getContext().setAuthentication(authentication);
                
                UserDetailsImpl userDetails = (UserDetailsImpl) authentication.getPrincipal();
                
                // Générer le cookie JWT
                ResponseCookie jwtCookie = jwtUtils.generateJwtCookie(userDetails);
                
                // Marquer l'utilisateur comme étant actif
                userService.markUserAsActive(userDetails.getUsername());
                
                logger.info("Connexion réussie pour l'utilisateur: {}", loginRequest.getUsername());
                
                // Préparer la réponse
                HttpHeaders responseHeaders = new HttpHeaders();
                responseHeaders.add(HttpHeaders.SET_COOKIE, jwtCookie.toString());
                
                // Ne retourne que les informations minimales nécessaires
                return ResponseEntity.ok()
                        .header(HttpHeaders.SET_COOKIE, jwtCookie.toString())
                        .body(new MessageDTO("Authentification réussie"));
            } catch (BadCredentialsException e) {
                logger.error("Login failed: bad credentials for user {}", loginRequest.getUsername());
                return ResponseEntity.badRequest().body(new MessageDTO("Erreur d'authentification: Identifiants incorrects"));
            }
        } catch (Exception e) {
            logger.error("Error during login for user {}: {}", loginRequest.getUsername(), e.getMessage(), e);
            return ResponseEntity.badRequest().body(new MessageDTO("Erreur d'authentification: " + e.getMessage()));
        }
    }

    /**
     * @brief Inscrit un nouvel utilisateur
     * 
     * Crée un nouveau compte utilisateur si le nom d'utilisateur n'est pas déjà pris.
     * 
     * @param registerRequest La demande d'inscription avec les détails de l'utilisateur
     * @return Réponse avec message de succès ou d'erreur
     */
    @PostMapping("/register")
    public ResponseEntity<?> registerUser(@Valid @RequestBody RegisterDTO registerRequest) {
        try {
            logger.info("Registration attempt for user: {}", registerRequest.getUsername());
            
            if (userService.existsByUsername(registerRequest.getUsername())) {
                logger.warn("Registration failed: username already taken - {}", registerRequest.getUsername());
                return ResponseEntity
                        .badRequest()
                        .body(new MessageDTO("Erreur: Ce nom d'utilisateur est déjà pris!"));
            }

            // Create new user
            User user = new User();
            user.setUsername(registerRequest.getUsername());
            user.setPassword(registerRequest.getPassword());
            user.setAge(registerRequest.getAge());
            user.setGender(registerRequest.getGender());
            user.setGamesPlayed(0);
            user.setVictories(0);
            user.setTotalScore(0);

            userService.createUser(user);
            
            logger.info("Registration successful for user: {}", registerRequest.getUsername());

            return ResponseEntity.ok(new MessageDTO("Utilisateur enregistré avec succès!"));
        } catch (Exception e) {
            logger.error("Error during registration for user {}: {}", registerRequest.getUsername(), e.getMessage(), e);
            return ResponseEntity.badRequest().body(new MessageDTO("Erreur d'inscription: " + e.getMessage()));
        }
    }
    
    /**
     * @brief Déconnecte un utilisateur
     * 
     * Efface le cookie JWT pour déconnecter l'utilisateur.
     * 
     * @return Réponse avec cookie effacé et message de succès
     */
    @PostMapping("/logout")
    public ResponseEntity<?> logoutUser() {
        String username = SecurityContextHolder.getContext().getAuthentication().getName();
        
        // Marquer l'utilisateur comme étant inactif
        userService.markUserAsInactive(username);
        
        ResponseCookie cookie = jwtUtils.getCleanJwtCookie();
        
        HttpHeaders responseHeaders = new HttpHeaders();
        responseHeaders.add(HttpHeaders.SET_COOKIE, cookie.toString());
        
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, cookie.toString())
                .body(new MessageDTO("Vous avez été déconnecté avec succès!"));
    }
} 