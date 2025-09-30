package org.example.service.user.impl;

// import lombok.RequiredArgsConstructor;
import org.example.controller.socket.UserSocketController;
import org.example.dto.status.UserStatusListDTO;
import org.example.dto.status.UserStatusDTO;
import org.example.model.User;
import org.example.repository.UserRepository;
import org.example.service.user.UserService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import jakarta.annotation.PreDestroy;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

/**
 * Service de gestion des utilisateurs
 */
@Service
public class UserServiceImpl implements UserService {

    private static final Logger logger = LoggerFactory.getLogger(UserServiceImpl.class);
    
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    
    // Variables de gestion des sessions
    // Utilisation d'une map concurrente pour associer chaque utilisateur à un timestamp
    private final Map<String, Instant> activeUserTimestamps = new ConcurrentHashMap<>();
    
    // Durée d'inactivité (en secondes) après laquelle un utilisateur est considéré déconnecté
    private static final long INACTIVITY_TIMEOUT_SECONDS = 60; // 1 minute
    
    // Planificateur pour nettoyer les sessions expirées
    private final ScheduledExecutorService scheduler = Executors.newSingleThreadScheduledExecutor();
    
    @Autowired(required = false)
    private UserSocketController userSocketController;

    @Autowired
    public UserServiceImpl(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        
        // Planifier une tâche pour nettoyer les sessions expirées toutes les 30 secondes
        scheduler.scheduleAtFixedRate(this::cleanExpiredSessions, 30, 30, TimeUnit.SECONDS);
    }
    
    @PreDestroy
    public void destroy() {
        // Arrêter le scheduler lors de la destruction du bean
        if (scheduler != null && !scheduler.isShutdown()) {
            scheduler.shutdown();
        }
    }

    public List<User> getAllUsers() {
        return userRepository.findAll();
    }

    public Optional<User> getUserById(Long id) {
        return userRepository.findById(id);
    }

    public User getUserByIdOrThrow(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Utilisateur non trouvé avec l'ID: " + id));
    }

    public User findById(Long id) {
        return getUserById(id).orElse(null);
    }

    public Optional<User> getUserByUsername(String username) {
        return userRepository.findByUsername(username);
    }

    @Transactional
    public User createUser(User user) {
        // Encoder le mot de passe avant d'enregistrer
        user.setPassword(passwordEncoder.encode(user.getPassword()));
        return userRepository.save(user);
    }

    @Transactional
    public User updateUser(Long id, User userDetails) {
        return userRepository.findById(id)
                .map(existingUser -> {
                    // Ne pas mettre à jour le nom d'utilisateur car il est unique
                    // Mettre à jour le mot de passe uniquement s'il est fourni
                    if (userDetails.getPassword() != null && !userDetails.getPassword().isEmpty()) {
                        existingUser.setPassword(passwordEncoder.encode(userDetails.getPassword()));
                    }
                    
                    // Mettre à jour l'âge s'il est fourni
                    if (userDetails.getAge() != null) {
                        existingUser.setAge(userDetails.getAge());
                    }
                    
                    // Mettre à jour le genre s'il est fourni
                    if (userDetails.getGender() != null) {
                        existingUser.setGender(userDetails.getGender());
                    }
                    
                    return userRepository.save(existingUser);
                })
                .orElseThrow(() -> new RuntimeException("Utilisateur non trouvé avec l'ID: " + id));
    }

    public boolean existsByUsername(String username) {
        return userRepository.existsByUsername(username);
    }
    
    @Transactional
    public User saveUser(User user) {
        // Avant de sauvegarder, vérifier si nous avons un utilisateur existant
        // Si oui, et si le mot de passe semble déjà encodé, alors ne pas le ré-encoder
        if (user.getId() != null) {
            Optional<User> existingUserOpt = userRepository.findById(user.getId());
            if (existingUserOpt.isPresent()) {
                User existingUser = existingUserOpt.get();
                // Sauvegarder l'ancien mot de passe si le nouveau est le même
                // (cela évite le double encodage)
                if (user.getPassword() != null && user.getPassword().equals(existingUser.getPassword())) {
                    logger.debug("Mot de passe inchangé lors de la sauvegarde pour l'utilisateur: {}", user.getUsername());
                    // Ne rien faire, utiliser le mot de passe existant tel quel
                } else if (user.getPassword() != null && !user.getPassword().isEmpty() && 
                           !user.getPassword().equals(existingUser.getPassword()) &&
                           !user.getPassword().startsWith("$2a$")) {
                    // Si le mot de passe est différent et qu'il n'est pas déjà encodé (format BCrypt)
                    logger.debug("Encodage du nouveau mot de passe pour l'utilisateur: {}", user.getUsername());
                    user.setPassword(passwordEncoder.encode(user.getPassword()));
                } else if (user.getPassword() == null || user.getPassword().isEmpty()) {
                    // Si le mot de passe est vide, conserver l'ancien
                    logger.debug("Conservation de l'ancien mot de passe pour l'utilisateur: {}", user.getUsername());
                    user.setPassword(existingUser.getPassword());
                }
            }
        } else if (user.getPassword() != null && !user.getPassword().isEmpty() && !user.getPassword().startsWith("$2a$")) {
            // Nouveau utilisateur avec un mot de passe non encodé
            logger.debug("Encodage du mot de passe pour un nouvel utilisateur");
            user.setPassword(passwordEncoder.encode(user.getPassword()));
        }
        
        return userRepository.save(user);
    }
    
    // Méthodes de gestion des sessions
    
    public void markUserAsActive(String username) {
        boolean wasActive = isUserActive(username);
        
        // Marquer l'utilisateur comme actif avec le timestamp actuel
        Instant now = Instant.now();
        activeUserTimestamps.put(username, now);
        
        // Mettre à jour le lastActivityTimestamp dans la base de données
        getUserByUsername(username).ifPresent(user -> {
            user.setLastActivityTimestamp(LocalDateTime.ofInstant(now, ZoneId.systemDefault()));
            
            // Si c'est une nouvelle connexion (l'utilisateur n'était pas actif avant),
            // mettre à jour lastLoginTimestamp
            if (!wasActive) {
                user.setLastLoginTimestamp(LocalDateTime.ofInstant(now, ZoneId.systemDefault()));
                logger.info("Nouvel horodatage de connexion pour l'utilisateur: {}", username);
            }
            
            saveUser(user);
        });
        
        logger.info("Utilisateur marqué comme actif: {}", username);
        
        // Notifier les clients uniquement si le statut a changé
        if (!wasActive && userSocketController != null) {
            userSocketController.sendUserStatusUpdate();
        }
    }
    
    public void markUserAsInactive(String username) {
        boolean wasActive = isUserActive(username);
        
        activeUserTimestamps.remove(username);
        logger.info("Utilisateur marqué comme inactif: {}", username);
        
        // Notifier les clients uniquement si le statut a changé
        if (wasActive && userSocketController != null) {
            userSocketController.sendUserStatusUpdate();
        }
    }
    
    public List<String> getActiveUsernames() {
        // Nettoyer les sessions expirées d'abord
        cleanExpiredSessions();
        
        // Retourner les utilisateurs actifs
        return new ArrayList<>(activeUserTimestamps.keySet());
    }
    
    public boolean isUserActive(String username) {
        // Vérifier si l'utilisateur est dans la liste des utilisateurs actifs
        Instant lastActivity = activeUserTimestamps.get(username);
        if (lastActivity == null) {
            return false;
        }
        
        // Vérifier si l'utilisateur n'a pas expiré
        return !isSessionExpired(lastActivity);
    }
    
    public int getActiveUsersCount() {
        // Nettoyer les sessions expirées d'abord
        cleanExpiredSessions();
        
        return activeUserTimestamps.size();
    }
    
    public UserStatusListDTO getAllUsersWithStatus() {
        // Nettoyer les sessions expirées d'abord
        cleanExpiredSessions();
        
        // Récupérer tous les utilisateurs
        List<User> allUsers = getAllUsers();
        
        // Créer une liste de réponses avec le statut de connexion
        List<UserStatusDTO> userStatusResponses = allUsers.stream()
                .map(user -> {
                    boolean isOnline = isUserActive(user.getUsername());
                    String lastActiveTimestamp = "";
                    String connectionDuration = null;
                    
                    if (user.getLastActivityTimestamp() != null) {
                        // Formatage du timestamp pour l'affichage
                        Instant lastActivity = user.getLastActivityTimestamp()
                                .atZone(ZoneId.systemDefault())
                                .toInstant();
                        lastActiveTimestamp = formatTimeAgo(lastActivity);
                    }
                    
                    // Calculer la durée de connexion pour les utilisateurs en ligne
                    if (isOnline && user.getLastLoginTimestamp() != null) {
                        Instant loginTime = user.getLastLoginTimestamp()
                                .atZone(ZoneId.systemDefault())
                                .toInstant();
                        connectionDuration = formatDuration(loginTime);
                    }
                    
                    return new UserStatusDTO(
                            user.getId(),
                            user.getUsername(),
                            isOnline,
                            lastActiveTimestamp,
                            connectionDuration
                    );
                })
                .collect(Collectors.toList());
        
        // Compter les utilisateurs en ligne
        long onlineCount = userStatusResponses.stream()
                .filter(UserStatusDTO::isOnline)
                .count();
        
        // Construire et retourner la réponse
        return new UserStatusListDTO(
                userStatusResponses,
                userStatusResponses.size(),
                (int) onlineCount
        );
    }
    
    /**
     * Nettoie les sessions expirées en supprimant les utilisateurs inactifs
     * de la liste des utilisateurs actifs.
     */
    private void cleanExpiredSessions() {
        List<String> expiredUsers = new ArrayList<>();
        
        // Identifier les utilisateurs expirés
        for (Map.Entry<String, Instant> entry : activeUserTimestamps.entrySet()) {
            String username = entry.getKey();
            Instant lastActivity = entry.getValue();
            
            if (isSessionExpired(lastActivity)) {
                expiredUsers.add(username);
            }
        }
        
        // Supprimer les utilisateurs expirés et notifier les changements
        if (!expiredUsers.isEmpty()) {
            boolean needsUpdate = false;
            
            for (String username : expiredUsers) {
                activeUserTimestamps.remove(username);
                logger.info("Session expirée pour l'utilisateur: {}", username);
                needsUpdate = true;
            }
            
            // Notifier les clients des changements
            if (needsUpdate && userSocketController != null) {
                userSocketController.sendUserStatusUpdate();
            }
        }
    }
    
    /**
     * Vérifie si une session a expiré en fonction du dernier timestamp d'activité
     * @param lastActivity le dernier timestamp d'activité
     * @return true si la session a expiré, false sinon
     */
    private boolean isSessionExpired(Instant lastActivity) {
        Instant now = Instant.now();
        long secondsSinceLastActivity = now.getEpochSecond() - lastActivity.getEpochSecond();
        return secondsSinceLastActivity > INACTIVITY_TIMEOUT_SECONDS;
    }
    
    /**
     * Formate un timestamp en texte lisible indiquant le temps écoulé
     * @param timestamp le timestamp à formater
     * @return une chaîne formatée (ex: "il y a 5 minutes")
     */
    private String formatTimeAgo(Instant timestamp) {
        long secondsAgo = Instant.now().getEpochSecond() - timestamp.getEpochSecond();
        
        if (secondsAgo < 60) {
            return "à l'instant";
        } else if (secondsAgo < 3600) {
            long minutesAgo = secondsAgo / 60;
            return "il y a " + minutesAgo + (minutesAgo > 1 ? " minutes" : " minute");
        } else if (secondsAgo < 86400) {
            long hoursAgo = secondsAgo / 3600;
            return "il y a " + hoursAgo + (hoursAgo > 1 ? " heures" : " heure");
        } else {
            long daysAgo = secondsAgo / 86400;
            return "il y a " + daysAgo + (daysAgo > 1 ? " jours" : " jour");
        }
    }
    
    /**
     * Formate la durée depuis un timestamp jusqu'à maintenant
     * @param startTime le timestamp de départ
     * @return une chaîne formatée (ex: "connecté depuis 5 minutes")
     */
    private String formatDuration(Instant startTime) {
        long secondsActive = Instant.now().getEpochSecond() - startTime.getEpochSecond();
        
        if (secondsActive < 60) {
            return "connecté depuis quelques secondes";
        } else if (secondsActive < 3600) {
            long minutesActive = secondsActive / 60;
            return "connecté depuis " + minutesActive + (minutesActive > 1 ? " minutes" : " minute");
        } else if (secondsActive < 86400) {
            long hoursActive = secondsActive / 3600;
            return "connecté depuis " + hoursActive + (hoursActive > 1 ? " heures" : " heure");
        } else {
            long daysActive = secondsActive / 86400;
            return "connecté depuis " + daysActive + (daysActive > 1 ? " jours" : " jour");
        }
    }

    /**
     * Met à jour les statistiques d'un utilisateur après une partie
     * Incrémente games_played pour tous les joueurs et victories pour le gagnant
     * @param username Nom d'utilisateur
     * @param winner True si l'utilisateur a gagné la partie
     * @throws RuntimeException si l'utilisateur n'est pas trouvé
     */
    @Override
    @Transactional
    public void updateUserStats(String username, boolean winner) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new RuntimeException("Utilisateur non trouvé: " + username));
        
        // Incrémenter le nombre de parties jouées
        if (user.getGamesPlayed() == null) {
            user.setGamesPlayed(1);
        } else {
            user.setGamesPlayed(user.getGamesPlayed() + 1);
        }
        
        // Si l'utilisateur a gagné, incrémenter le compteur de victoires
        if (winner) {
            if (user.getVictories() == null) {
                user.setVictories(1);
            } else {
                user.setVictories(user.getVictories() + 1);
            }
            logger.info("Victoire enregistrée pour l'utilisateur: {}", username);
        }
        
        userRepository.save(user);
        logger.info("Statistiques mises à jour pour l'utilisateur: {}, parties jouées: {}, victoires: {}", 
                username, user.getGamesPlayed(), user.getVictories());
    }
} 