package org.example.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;
import org.springframework.messaging.handler.annotation.DestinationVariable;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;
import java.util.Arrays;
import java.util.Set;

import org.example.model.User;
import org.example.service.game.GameService;
import org.example.service.user.UserService;
import org.example.dto.game.WaitingRoomRequest;
import org.example.dto.game.WaitingRoomResponse;
import org.example.dto.game.JoinWaitingRoomRequest;
import org.example.dto.user.UserDTO;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.example.dto.game.GameWaitingRoomResponse;

/**
 * Contrôleur pour gérer les communications WebSocket des salles d'attente de jeu
 * Version simplifiée avec gestion directe des utilisateurs
 */
@Controller
public class GameWaitingRoomController {
    private static final Logger logger = LoggerFactory.getLogger(GameWaitingRoomController.class);

    @Autowired
    private SimpMessagingTemplate messagingTemplate;

    @Autowired
    private GameService gameService;

    @Autowired
    private UserService userService;

    // Map pour stocker les utilisateurs dans les salles d'attente (thread-safe)
    private final Map<String, List<User>> waitingRoomUsers = new ConcurrentHashMap<>();

    // Map pour stocker les utilisateurs qui ont récemment quitté une partie (pour éviter leur réapparition)
    private final Map<String, Set<Long>> recentlyLeftUsers = new ConcurrentHashMap<>();

    /**
     * Point d'entrée unique pour toutes les actions liées aux salles d'attente
     * Cette méthode centralise toutes les opérations pour éviter les problèmes de synchronisation
     */
    @MessageMapping("/games.waiting.action")
    public void handleWaitingRoomAction(WaitingRoomRequest request) {
        if (request == null) {
            logger.error("Requête nulle reçue");
            return;
        }

        String action = request.getAction();
        String gameId = request.getGameId();
        Long userId = request.getUserId();
        String username = request.getUsername();

        logger.info("Action '{}' reçue pour la partie {} de l'utilisateur {} (ID: {})", 
                  action, gameId, username, userId);

        if (gameId == null || gameId.isEmpty()) {
            logger.error("Game ID manquant dans la requête");
            return;
        }

        // Pour certaines actions, l'ID utilisateur peut être optionnel
        if (userId == null && !action.equals("start")) {
            logger.error("User ID manquant dans la requête");
            return;
        }

        // Récupérer l'utilisateur complet depuis la base de données si nécessaire
        User user = null;
        if (userId != null) {
            user = userService.findById(userId);
            if (user == null) {
                logger.error("Utilisateur avec ID {} non trouvé", userId);
                return;
            }
        }

        // Traiter l'action demandée
        synchronized (waitingRoomUsers) {
            switch (action) {
                case "join":
                    JoinWaitingRoomRequest joinRequest = new JoinWaitingRoomRequest();
                    joinRequest.setGameId(gameId);
                    joinRequest.setUserId(userId != null ? userId.toString() : null);
                    joinRequest.setUsername(username);
                    handleJoinAction(Long.parseLong(gameId), joinRequest);
                    break;
                case "leave":
                    handleLeaveAction(gameId, user);
                    break;
                case "getUsers":
                    handleGetUsersAction(gameId, user);
                    break;
                case "debug":
                    handleDebugAction();
                    break;
                case "start":
                    handleStartAction(gameId);
                    break;
                default:
                    logger.warn("Action non reconnue: {}", action);
            }
        }
    }

    /**
     * Gérer l'action de rejoindre une salle d'attente via le point d'entrée principal
     */
    @MessageMapping("/games/waiting/{gameId}/join")
    @SendTo("/topic/games/waiting/{gameId}/users")
    public GameWaitingRoomResponse handleJoinAction(
            @DestinationVariable Long gameId,
            @Payload JoinWaitingRoomRequest request) {
        logger.info("Tentative de rejoindre la salle d'attente - GameId: {}, UserId: {}, Username: {}", 
                gameId, request.getUserId(), request.getUsername());

        try {
            // Vérifier si la salle existe, sinon la créer
            String gameIdStr = String.valueOf(gameId);
            waitingRoomUsers.putIfAbsent(gameIdStr, new ArrayList<>());
            List<User> users = waitingRoomUsers.get(gameIdStr);

            // Convertir l'ID utilisateur en Long
            Long userId;
            try {
                userId = Long.parseLong(request.getUserId());
            } catch (Exception e) {
                logger.error("Impossible de convertir l'ID utilisateur: {}", request.getUserId());
                throw new RuntimeException("ID utilisateur invalide", e);
            }

            // Vérifier si l'utilisateur est déjà dans la salle
            boolean alreadyInRoom = users.stream().anyMatch(u -> u.getId().equals(userId));
            if (alreadyInRoom) {
                logger.info("L'utilisateur {} est déjà dans la salle d'attente {}", request.getUsername(), gameId);
                
                // RENFORCEMENT: Vérifier quand même si la limite de 2 est dépassée et ajuster la liste si nécessaire
                if (users.size() > 2) {
                    logger.warn("La salle d'attente {} contient trop de joueurs ({}). Limitation à 2 joueurs.", 
                        gameId, users.size());
                    
                    // Garder uniquement le créateur et le premier joueur
                    if (users.size() > 2) {
                        User creator = users.get(0); // Supposons que le créateur est le premier utilisateur
                        List<User> newUsers = new ArrayList<>();
                        newUsers.add(creator);
                        
                        // Ajouter un seul autre joueur (le premier qui n'est pas le créateur)
                        for (int i = 1; i < users.size(); i++) {
                            if (!users.get(i).getId().equals(creator.getId())) {
                                newUsers.add(users.get(i));
                                break;
                            }
                        }
                        
                        // Mettre à jour la liste des utilisateurs
                        waitingRoomUsers.put(gameIdStr, newUsers);
                        users = newUsers;
                        
                        logger.info("Liste des joueurs ajustée pour respecter la limite de 2 joueurs: {}", 
                            users.stream().map(User::getUsername).collect(Collectors.joining(", ")));
                    }
                }
                
                return createResponse(gameId, users);
            }
            
            // Limiter à 2 joueurs maximum (créateur inclus)
            if (users.size() >= 2) {
                logger.warn("Tentative de rejoindre une salle d'attente pleine: {} (maximum 2 joueurs)", gameId);
                
                // Créer une réponse d'erreur
                GameWaitingRoomResponse errorResponse = createResponse(gameId, users);
                errorResponse.setSuccess(false);
                errorResponse.setMessage("La salle d'attente est pleine (maximum 2 joueurs)");
                
                // Envoyer une erreur privée à l'utilisateur qui essaie de rejoindre
                Map<String, Object> privateErrorMessage = new HashMap<>();
                privateErrorMessage.put("gameId", gameId);
                privateErrorMessage.put("message", "La salle d'attente est pleine (maximum 2 joueurs)");
                privateErrorMessage.put("success", false);
                privateErrorMessage.put("timestamp", System.currentTimeMillis());
                
                // Envoyer le message d'erreur sur 4 canaux différents pour s'assurer qu'il est reçu
                // 1. Via le canal d'erreur standard
                messagingTemplate.convertAndSendToUser(
                    request.getUsername(),
                    "/queue/errors",
                    privateErrorMessage
                );
                
                // 2. Via un topic d'erreur spécifique à cette partie
                messagingTemplate.convertAndSend(
                    "/topic/games/waiting/" + gameId + "/errors",
                    privateErrorMessage
                );
                
                // 3. Via un topic d'erreur global
                messagingTemplate.convertAndSend(
                    "/topic/games/errors",
                    privateErrorMessage
                );
                
                // 4. Via un message direct (pour le client Angular)
                messagingTemplate.convertAndSend(
                    "/user/" + request.getUsername() + "/queue/errors",
                    privateErrorMessage
                );
                
                logger.info("Messages d'erreur envoyés à l'utilisateur {} pour la partie pleine {}", 
                        request.getUsername(), gameId);
                
                return errorResponse;
            }

            // Ajouter l'utilisateur à la salle d'attente
            User user = userService.findById(userId);
            if (user == null) {
                user = new User();
                user.setId(userId);
                user.setUsername(request.getUsername());
            }
            users.add(user);
            logger.info("Utilisateur {} ajouté à la salle d'attente {}", request.getUsername(), gameId);

            // Marquer l'utilisateur comme actif dans le jeu
            userService.markUserAsActive(request.getUsername());
            logger.info("Utilisateur {} marqué comme actif dans le jeu {}", request.getUsername(), gameId);

            logger.info("Liste des utilisateurs dans la salle d'attente {}: {}", gameId, 
                    users.stream().map(User::getUsername).collect(Collectors.joining(", ")));

            // Créer et envoyer la réponse
            GameWaitingRoomResponse response = createResponse(gameId, users);
            
            // Envoyer une notification sur le topic principal
            messagingTemplate.convertAndSend(
                "/topic/games/waiting/" + gameId + "/users",
                response
            );
            logger.info("Notification envoyée sur /topic/games/waiting/{}/users", gameId);

            return response;
        } catch (Exception e) {
            logger.error("Erreur lors de la gestion de la demande de rejoindre la salle d'attente", e);
            throw new RuntimeException("Erreur lors de la gestion de la demande de rejoindre la salle d'attente", e);
        }
    }

    /**
     * Crée une réponse GameWaitingRoomResponse à partir d'un gameId et d'une liste d'utilisateurs
     */
    private GameWaitingRoomResponse createResponse(Long gameId, List<User> users) {
        List<UserDTO> userDTOs = users.stream()
            .map(u -> new UserDTO(u.getId(), u.getUsername()))
            .collect(Collectors.toList());
        return new GameWaitingRoomResponse(gameId, userDTOs, true, System.currentTimeMillis());
    }

    /**
     * Envoie la liste des utilisateurs à un topic spécifique pour cette partie
     */
    private void broadcastToGameSpecificTopic(String gameId) {
        List<User> users = waitingRoomUsers.getOrDefault(gameId, new ArrayList<>());
        
        logger.info("Envoi vers topic spécifique pour la partie {}: {} utilisateurs", gameId, users.size());
        
        // Convertir en DTO pour éviter les problèmes de lazy loading
        List<UserDTO> userDTOs = users.stream()
            .map(user -> new UserDTO(user.getId(), user.getUsername()))
            .collect(Collectors.toList());
        
        // Créer la réponse
        Map<String, Object> response = new HashMap<>();
        response.put("gameId", gameId);
        response.put("users", userDTOs); // Utiliser les DTOs au lieu des entités
        response.put("timestamp", System.currentTimeMillis());
        response.put("success", true);
        
        // Envoyer au topic spécifique
        try {
            String destination = "/topic/gameSpecificUsers/" + gameId;
            logger.info("Envoi vers topic spécifique: {}", destination);
            messagingTemplate.convertAndSend(destination, response);
            logger.info("Message envoyé avec succès au topic spécifique");
        } catch (Exception e) {
            logger.error("Erreur lors de l'envoi au topic spécifique: {}", e.getMessage());
        }
    }

    /**
     * Gérer l'action de quitter une salle d'attente
     */
    private void handleLeaveAction(String gameId, User user) {
        logger.info("Traitement de l'action LEAVE pour {} (ID: {}) dans la partie {}", user.getUsername(), user.getId(), gameId);

        // Journaliser l'état actuel de la salle d'attente
        logWaitingRoomState(gameId);

        if (!waitingRoomUsers.containsKey(gameId)) {
            logger.warn("Salle d'attente non trouvée pour la partie {}", gameId);
            // Envoyer quand même une notification pour assurer la cohérence côté client
            sendUserLeftNotification(gameId, user);
            return;
        }

        List<User> users = waitingRoomUsers.get(gameId);
        
        // Double vérification pour s'assurer que l'utilisateur est définitivement retiré
        // Supprimer d'abord par ID pour être sûr
        users.removeIf(u -> u.getId().equals(user.getId()));
        
        // Vérifier aussi par username comme fallback (au cas où l'ID aurait été modifié)
        users.removeIf(u -> u.getUsername() != null && u.getUsername().equals(user.getUsername()));
        
        logger.info("Utilisateur {} (ID: {}) retiré de la salle, il reste {} utilisateurs", 
                    user.getUsername(), user.getId(), users.size());

        // Ajouter cet utilisateur à une liste de "récemment partis" pour éviter qu'il ne soit réajouté
        addToRecentlyLeftUsers(gameId, user.getId());
        
        // Envoyer les notifications de départ
        sendUserLeftNotification(gameId, user);
        
        // Diffuser la liste mise à jour des utilisateurs
        broadcastUsersList(gameId);
        
        // Envoyer la liste une deuxième fois après un court délai
        // pour s'assurer que tous les clients reçoivent la mise à jour
        try {
            Thread.sleep(100);
            broadcastUsersList(gameId);
            
            // Envoyer également vers le topic spécifique
            broadcastToGameSpecificTopic(gameId);
            
            // Troisième envoi pour s'assurer que tous les clients sont synchronisés
            Thread.sleep(200);
            broadcastUsersList(gameId);
            
            // Vérifier si la salle d'attente est vide
            if (users.isEmpty()) {
                waitingRoomUsers.remove(gameId);
                logger.info("Salle d'attente {} supprimée car vide", gameId);
                
                // Nettoyer aussi la liste des utilisateurs récemment partis
                recentlyLeftUsers.remove(gameId);
            }
            
            // Journaliser l'état final
            logWaitingRoomState(gameId);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            logger.error("Interruption lors de l'attente entre les broadcasts: {}", e.getMessage());
        }
    }
    
    /**
     * Envoyer des notifications qu'un utilisateur a quitté la salle
     */
    private void sendUserLeftNotification(String gameId, User user) {
        // Créer un DTO de l'utilisateur qui part
        UserDTO userDTO = new UserDTO(user.getId(), user.getUsername());
        
        // Créer la réponse de départ
        WaitingRoomResponse leaveResponse = new WaitingRoomResponse();
        leaveResponse.setGameId(gameId);
        leaveResponse.setUser(userDTO);
        leaveResponse.setSuccess(true);
        leaveResponse.setMessage("Utilisateur a quitté la salle d'attente");
        leaveResponse.setTimestamp(System.currentTimeMillis());
        
        try {
            // 1. Topic spécifique à cette partie
            String leaveSpecificTopic = "/topic/games/waiting/" + gameId + "/user-left";
            messagingTemplate.convertAndSend(leaveSpecificTopic, leaveResponse);
            logger.info("Notification de départ envoyée sur le topic spécifique: {}", leaveSpecificTopic);
            
            // 2. Topic général
            messagingTemplate.convertAndSend("/topic/games/waiting/user-left", leaveResponse);
            logger.info("Notification de départ envoyée sur le topic général");
            
            // 3. Topic spécifique pour le client Angular
            messagingTemplate.convertAndSend("/topic/gameSpecificUsers/" + gameId + "/user-left", leaveResponse);
            logger.info("Notification de départ envoyée sur le topic gameSpecificUsers");
            
            // 4. Ajouter un topic supplémentaire pour la compatibilité avec le format JSON
            Map<String, Object> jsonCompatResponse = new HashMap<>();
            jsonCompatResponse.put("gameId", gameId);
            jsonCompatResponse.put("userId", user.getId());
            jsonCompatResponse.put("username", user.getUsername());
            jsonCompatResponse.put("user", userDTO);
            jsonCompatResponse.put("success", true);
            jsonCompatResponse.put("timestamp", System.currentTimeMillis());
            
            messagingTemplate.convertAndSend("/topic/users/game/" + gameId + "/left", jsonCompatResponse);
            logger.info("Notification de départ envoyée sur le topic /topic/users/game/{}/left", gameId);
        } catch (Exception e) {
            logger.error("Erreur lors de l'envoi des notifications de départ: {}", e.getMessage());
        }
    }

    /**
     * Gérer l'action de récupération de la liste des utilisateurs
     */
    private void handleGetUsersAction(String gameId, User user) {
        logger.info("Traitement de l'action GET_USERS pour {} (ID: {}) dans la partie {}", 
                  user.getUsername(), user.getId(), gameId);

        // S'assurer que la liste existe pour ce gameId
        if (!waitingRoomUsers.containsKey(gameId)) {
            waitingRoomUsers.put(gameId, new ArrayList<>());
            logger.info("Création d'une nouvelle salle d'attente pour la partie {}", gameId);
        }
        
        broadcastUsersList(gameId);
    }

    /**
     * Gérer l'action de débogage
     */
    private void handleDebugAction() {
        logger.info("Traitement de l'action DEBUG");
        
        // Créer une liste de toutes les parties et de leurs utilisateurs
        Map<String, Object> debugInfo = new HashMap<>();
        Map<String, List<String>> gameInfos = new HashMap<>();
        
        for (Map.Entry<String, List<User>> entry : waitingRoomUsers.entrySet()) {
            String gameId = entry.getKey();
            List<User> users = entry.getValue();
            
            List<String> usernames = users.stream()
                    .map(User::getUsername)
                    .collect(java.util.stream.Collectors.toList());
            
            gameInfos.put(gameId, usernames);
        }
        
        debugInfo.put("games", gameInfos);
        debugInfo.put("totalUsers", waitingRoomUsers.values().stream().mapToInt(List::size).sum());
        debugInfo.put("totalGames", waitingRoomUsers.size());
        debugInfo.put("timestamp", System.currentTimeMillis());
        
        messagingTemplate.convertAndSend("/topic/games/waiting/debug", debugInfo);
        logger.info("Information de débogage envoyée");
    }

    /**
     * Gérer l'action de démarrage de partie
     */
    private void handleStartAction(String gameId) {
        logger.info("Traitement de l'action START pour la partie {}", gameId);
        
        if (!waitingRoomUsers.containsKey(gameId)) {
            logger.warn("Salle d'attente non trouvée pour la partie {}", gameId);
            return;
        }
        
        List<User> users = waitingRoomUsers.get(gameId);
        
        // Vérifier s'il y a assez de joueurs pour démarrer
        int minRequiredPlayers = 2; // À ajuster selon les règles du jeu
        if (users.size() < minRequiredPlayers) {
            logger.warn("Pas assez de joueurs pour démarrer la partie {}: {}", gameId, users.size());
            
            Map<String, Object> errorResponse = new HashMap<>();
            errorResponse.put("gameId", gameId);
            errorResponse.put("success", false);
            errorResponse.put("message", "Pas assez de joueurs pour démarrer la partie");
            errorResponse.put("timestamp", System.currentTimeMillis());
            
            messagingTemplate.convertAndSend("/topic/games/waiting/" + gameId + "/start", errorResponse);
            return;
        }
        
        // Logique pour démarrer le jeu
        boolean gameStarted = gameService.startGame(Long.parseLong(gameId));
        
        if (gameStarted) {
            logger.info("Partie {} démarrée avec succès", gameId);
            
            // Convertir en DTO pour éviter les problèmes de lazy loading
            List<UserDTO> userDTOs = users.stream()
                .map(user -> new UserDTO(user.getId(), user.getUsername()))
                .collect(Collectors.toList());
            
            Map<String, Object> startResponse = new HashMap<>();
            startResponse.put("gameId", gameId);
            startResponse.put("success", true);
            startResponse.put("users", userDTOs); // Utiliser les DTOs au lieu des entités
            startResponse.put("message", "Partie démarrée");
            startResponse.put("timestamp", System.currentTimeMillis());
            
            // Envoyer la notification sur plusieurs canaux pour s'assurer qu'elle est reçue
            messagingTemplate.convertAndSend("/topic/games/waiting/" + gameId + "/start", startResponse);
            messagingTemplate.convertAndSend("/topic/games/start", startResponse);
            
            // On peut aussi nettoyer la salle d'attente puisque la partie a démarré
            waitingRoomUsers.remove(gameId);
            logger.info("Salle d'attente pour la partie {} supprimée", gameId);
        } else {
            logger.error("Échec du démarrage de la partie {}", gameId);
            
            Map<String, Object> errorResponse = new HashMap<>();
            errorResponse.put("gameId", gameId);
            errorResponse.put("success", false);
            errorResponse.put("message", "Erreur lors du démarrage de la partie");
            errorResponse.put("timestamp", System.currentTimeMillis());
            
            messagingTemplate.convertAndSend("/topic/games/waiting/" + gameId + "/start", errorResponse);
        }
    }

    /**
     * Envoie la liste des utilisateurs présents dans une salle d'attente à tous les clients connectés
     * Convertit les utilisateurs en DTO pour éviter les problèmes de chargement paresseux (lazy loading)
     * 
     * @param gameId L'identifiant de la partie
     */
    private void broadcastUsersList(String gameId) {
        // Récupérer la liste à jour des utilisateurs (ou une liste vide si la salle n'existe pas)
        List<User> users = waitingRoomUsers.getOrDefault(gameId, new ArrayList<>());
        
        // Supprimer toute entrée null ou invalide qui pourrait causer des problèmes
        users.removeIf(u -> u == null || u.getId() == null || u.getUsername() == null);
        
        logger.info("Diffusion de la liste des utilisateurs pour la partie {}: {} utilisateurs", gameId, users.size());
        
        // Convertir les entités User en UserDTO pour éviter les problèmes de lazy loading
        List<UserDTO> userDTOs = users.stream()
            .map(user -> new UserDTO(user.getId(), user.getUsername()))
            .collect(Collectors.toList());
        
        // Créer la réponse
        Map<String, Object> response = new HashMap<>();
        response.put("gameId", gameId);
        response.put("users", userDTOs); // Utiliser les DTOs au lieu des entités
        response.put("timestamp", System.currentTimeMillis());
        response.put("success", true);
        
        try {
            // Envoyer la liste sur tous les topics pertinents
            List<String> topics = Arrays.asList(
                "/topic/games/waiting/users", // Topic général
                "/topic/games/waiting/" + gameId + "/users", // Topic spécifique à cette partie
                "/topic/users/game/" + gameId, // Topic des utilisateurs en jeu
                "/topic/gameSpecificUsers/" + gameId // Topic pour le client Angular
            );
            
            for (String topic : topics) {
                try {
                    messagingTemplate.convertAndSend(topic, response);
                    logger.info("Liste des utilisateurs envoyée sur {}", topic);
                } catch (Exception e) {
                    logger.error("Erreur lors de l'envoi sur {}: {}", topic, e.getMessage());
                }
            }
            
            // Log des utilisateurs envoyés
            if (userDTOs.isEmpty()) {
                logger.info("Aucun utilisateur dans la salle d'attente pour la partie {}", gameId);
            } else {
                logger.info("Liste des utilisateurs envoyés pour la partie {}:", gameId);
                for (UserDTO userDTO : userDTOs) {
                    logger.info("  - {} (ID: {})", userDTO.getUsername(), userDTO.getId());
                }
            }
        } catch (Exception e) {
            logger.error("Erreur lors de la diffusion de la liste des utilisateurs: {}", e.getMessage(), e);
        }
    }
    
    /**
     * Point d'entrée legacy pour la compatibilité
     */
    @MessageMapping("/waiting-room/join")
    public void handleJoinWaitingRoom(JoinWaitingRoomRequest request) {
        if (request == null) {
            logger.error("Requête de jointure nulle reçue");
            return;
        }
        
        String gameId = request.getGameId();
        String userId = request.getUserId();
        String username = request.getUsername();
        
        logger.info("Legacy join request received: game={}, user={} (ID={})", gameId, username, userId);
        
        if (gameId == null || gameId.isEmpty()) {
            logger.error("Game ID manquant dans la requête legacy");
            return;
        }
        
        if (userId == null || userId.isEmpty()) {
            logger.error("User ID manquant dans la requête legacy");
            return;
        }
        
        // Convertir userId en Long
        Long userIdLong;
        try {
            userIdLong = Long.parseLong(userId);
        } catch (NumberFormatException e) {
            logger.error("Format d'ID utilisateur invalide: {}", userId);
            return;
        }
        
        // Créer une requête au format actuel
        WaitingRoomRequest newRequest = new WaitingRoomRequest();
        newRequest.setGameId(gameId);
        newRequest.setUserId(userIdLong);
        newRequest.setUsername(username);
        newRequest.setAction("join");
        
        // Traiter avec la méthode actuelle
        handleWaitingRoomAction(newRequest);
    }

    /**
     * Point d'entrée spécifique pour quitter une salle d'attente (endpoint alternatif)
     */
    @MessageMapping("/games/{gameId}/leave")
    public void handleGameLeave(Map<String, Object> request, @org.springframework.messaging.handler.annotation.DestinationVariable String gameId) {
        logger.info("Requête de départ reçue via /games/{}/leave pour la partie {}", gameId, gameId);
        
        if (request == null) {
            logger.error("Requête de départ nulle reçue");
            return;
        }
        
        // Extraire les données de la requête
        Object userIdObj = request.get("userId");
        
        if (userIdObj == null) {
            logger.error("User ID manquant dans la requête de départ");
            return;
        }
        
        // Convertir userId en Long
        Long userId;
        try {
            if (userIdObj instanceof Number) {
                userId = ((Number) userIdObj).longValue();
            } else if (userIdObj instanceof String) {
                userId = Long.parseLong((String) userIdObj);
            } else {
                logger.error("Format d'ID utilisateur non reconnu: {}", userIdObj);
                return;
            }
        } catch (NumberFormatException e) {
            logger.error("Format d'ID utilisateur invalide: {}", userIdObj);
            return;
        }
        
        // Récupérer l'utilisateur complet
        User user = userService.findById(userId);
        if (user == null) {
            logger.error("Utilisateur avec ID {} non trouvé", userId);
            return;
        }
        
        // Traiter le départ avec la méthode actuelle
        synchronized (waitingRoomUsers) {
            handleLeaveAction(gameId, user);
        }
    }
    
    /**
     * Méthode utilitaire pour journaliser l'état actuel d'une salle d'attente
     */
    private void logWaitingRoomState(String gameId) {
        if (!waitingRoomUsers.containsKey(gameId)) {
            logger.info("Salle d'attente {} inexistante", gameId);
            return;
        }
        
        List<User> users = waitingRoomUsers.get(gameId);
        logger.info("État de la salle d'attente {}: {} utilisateurs", gameId, users.size());
        for (User user : users) {
            logger.info("  - {} (ID: {})", user.getUsername(), user.getId());
        }
    }

    /**
     * Ajoute un utilisateur à la liste des utilisateurs récemment partis
     * @param gameId L'ID de la partie
     * @param userId L'ID de l'utilisateur
     */
    private void addToRecentlyLeftUsers(String gameId, Long userId) {
        recentlyLeftUsers.computeIfAbsent(gameId, k -> ConcurrentHashMap.newKeySet()).add(userId);
        
        // Programme un nettoyage de cette entrée après un délai
        scheduleCleanupForUser(gameId, userId);
    }
    
    /**
     * Programme la suppression d'un utilisateur de la liste des récemment partis après un délai
     */
    private void scheduleCleanupForUser(String gameId, Long userId) {
        new Thread(() -> {
            try {
                // Attendre 30 secondes avant de nettoyer
                Thread.sleep(30000);
                
                // Retirer l'utilisateur de la liste des récemment partis
                Set<Long> users = recentlyLeftUsers.get(gameId);
                if (users != null) {
                    users.remove(userId);
                    logger.info("Utilisateur {} retiré de la liste des récemment partis pour la partie {}", userId, gameId);
                    
                    // Si la liste est vide, la supprimer complètement
                    if (users.isEmpty()) {
                        recentlyLeftUsers.remove(gameId);
                    }
                }
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }).start();
    }
} 