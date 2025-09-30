package org.example.controller.socket;

import org.example.dto.status.UserStatusListDTO;
import org.example.service.user.impl.UserServiceImpl;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.CrossOrigin;

import java.util.Map;

/**
 * Contrôleur WebSocket pour la gestion des notifications en temps réel
 * concernant le statut des utilisateurs
 */
@Controller
@CrossOrigin(origins = "${spring.web.cors.allowed-origins}")
public class UserSocketController {

    private static final Logger logger = LoggerFactory.getLogger(UserSocketController.class);
    
    // Constantes pour les destinations WebSocket
    private static final String TOPIC_USER_STATUS = "/topic/users/status";
    private static final String APP_USER_STATUS_REQUEST = "/users.status.request";
    
    private final UserServiceImpl userService;
    private final SimpMessagingTemplate messagingTemplate;
    
    @Autowired
    public UserSocketController(
            SimpMessagingTemplate messagingTemplate,
            UserServiceImpl userService) {
        this.messagingTemplate = messagingTemplate;
        this.userService = userService;
    }
    
    /**
     * Envoie une mise à jour du statut des utilisateurs à tous les clients connectés
     */
    public void sendUserStatusUpdate() {
        try {
            UserStatusListDTO statusResponse = userService.getAllUsersWithStatus();
            messagingTemplate.convertAndSend(TOPIC_USER_STATUS, statusResponse);
            
            logger.debug("Statut des utilisateurs envoyé via WebSocket: {} utilisateurs, {} en ligne", 
                    statusResponse.getTotalCount(), statusResponse.getOnlineCount());
        } catch (Exception e) {
            logger.error("Erreur lors de l'envoi des statuts utilisateurs via WebSocket", e);
        }
    }
    
    /**
     * Point d'entrée pour les clients qui demandent explicitement une mise à jour du statut
     */
    @MessageMapping(APP_USER_STATUS_REQUEST)
    public void handleStatusRequest() {
        sendUserStatusUpdate();
    }

    /**
     * Gère les notifications concernant les utilisateurs qui rejoignent une salle d'attente
     * Pour s'assurer qu'ils sont considérés comme en ligne même en étant dans une salle
     * 
     * @param event L'événement contenant l'utilisateur et l'ID de la partie
     */
    @EventListener
    public void handleUserJoinedWaitingRoom(Object event) {
        try {
            // Extraire les informations pertinentes de l'événement
            Long userId = null;
            String username = null;
            String gameId = null;
            boolean isSync = false; // Pour les événements de synchronisation forcée
            
            // Tentative d'extraction des informations utilisateur selon le type d'événement
            if (event instanceof Map) {
                Map<?, ?> eventMap = (Map<?, ?>) event;
                userId = extractLongValue(eventMap.get("userId"));
                username = (String) eventMap.get("username");
                gameId = (String) eventMap.get("gameId");
                
                // Vérifier si c'est une demande de synchronisation
                if (eventMap.containsKey("_sync")) {
                    isSync = Boolean.TRUE.equals(eventMap.get("_sync"));
                }
            }
            
            logger.info("Notification de salle d'attente reçue - User: {} (ID: {}), Game: {}, Sync: {}", 
                      username, userId, gameId, isSync);
            
            // Capture des variables pour les lambdas (rendues "effectivement final")
            final String finalUsername = username;
            final Long finalUserId = userId;
            final boolean finalIsSync = isSync;
            
            if (finalUsername != null) {
                userService.markUserAsActive(finalUsername);
                logger.info("Utilisateur {} marqué comme actif via la salle d'attente", finalUsername);
                
                // Si c'est une synchronisation forcée, envoyer une mise à jour immédiate
                if (finalIsSync) {
                    sendUserStatusUpdate();
                    logger.info("Synchronisation forcée effectuée pour {}", finalUsername);
                }
            } else if (finalUserId != null) {
                // Si nous n'avons pas de nom d'utilisateur mais un ID, essayer de trouver l'utilisateur par ID
                userService.getUserById(finalUserId).ifPresent(user -> {
                    userService.markUserAsActive(user.getUsername());
                    logger.info("Utilisateur {} (trouvé par ID: {}) marqué comme actif", user.getUsername(), finalUserId);
                    
                    // Si c'est une synchronisation forcée, envoyer une mise à jour immédiate
                    if (finalIsSync) {
                        sendUserStatusUpdate();
                    }
                });
            }
            
            // Envoyer une mise à jour du statut des utilisateurs après un court délai
            // pour s'assurer que les changements sont répercutés
            new Thread(() -> {
                try {
                    Thread.sleep(500);
                    sendUserStatusUpdate();
                    logger.debug("Mise à jour différée du statut utilisateur envoyée");
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                }
            }).start();
        } catch (Exception e) {
            logger.error("Erreur lors du traitement d'un événement d'utilisateur en salle d'attente", e);
        }
    }
    
    /**
     * Extrait une valeur Long d'un objet qui pourrait être de différents types
     */
    private Long extractLongValue(Object value) {
        if (value == null) {
            return null;
        }
        
        if (value instanceof Long) {
            return (Long) value;
        } else if (value instanceof Integer) {
            return Long.valueOf((Integer) value);
        } else if (value instanceof String) {
            try {
                return Long.parseLong((String) value);
            } catch (NumberFormatException e) {
                logger.warn("Impossible de convertir la chaîne en Long: {}", value);
                return null;
            }
        }
        
        return null;
    }
} 