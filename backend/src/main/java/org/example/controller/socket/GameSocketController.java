package org.example.controller.socket;

import org.example.dto.game.GameDTO;
import org.example.dto.game.GameListDTO;
import org.example.model.Game;
import org.example.repository.GameRepository;
import org.example.service.game.impl.GameServiceImpl;
import org.example.event.GameEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.CrossOrigin;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Contrôleur WebSocket pour la gestion des parties en temps réel
 */
@Controller
@CrossOrigin(origins = "${spring.web.cors.allowed-origins}")
public class GameSocketController {

    private static final Logger logger = LoggerFactory.getLogger(GameSocketController.class);
    
    // Constantes pour les destinations WebSocket
    private static final String TOPIC_GAMES_LIST = "/topic/games/list";
    private static final String TOPIC_GAME_DETAIL = "/topic/games/%d";
    private static final String APP_GAMES_LIST_REQUEST = "/games.list.request";
    private static final String APP_GAME_JOIN = "/games.join";
    private static final String APP_GAME_LEAVE = "/games.leave";
    
    private final GameServiceImpl gameService;
    private final GameRepository gameRepository;
    private final SimpMessagingTemplate messagingTemplate;
    private final ObjectMapper objectMapper;
    
    @Autowired
    public GameSocketController(
            SimpMessagingTemplate messagingTemplate,
            GameServiceImpl gameService,
            GameRepository gameRepository,
            ObjectMapper objectMapper) {
        this.messagingTemplate = messagingTemplate;
        this.gameService = gameService;
        this.gameRepository = gameRepository;
        this.objectMapper = objectMapper;
    }
    
    /**
     * Convertit une liste de parties en DTO de manière sécurisée sans utiliser de collections lazy
     * @param games Liste des parties à convertir
     * @return GameListDTO contenant les parties converties
     */
    private GameListDTO convertToGameListDTOSafely(List<Game> games) {
        if (games == null) {
            return new GameListDTO(new ArrayList<>(), 0);
        }
        
        List<GameDTO> gameDTOs = new ArrayList<>();
        
        for (Game game : games) {
            GameDTO dto = new GameDTO();
            dto.setId(game.getId());
            dto.setName(game.getName());
            dto.setNumRounds(game.getNumRounds());
            dto.setNumTurns(game.getNumTurns());
            
            if (game.getGrid() != null) {
                dto.setGridId(game.getGrid().getId().intValue());
                dto.setGridName(game.getGrid().getName());
            }
            
            dto.setIsPrivate(game.getIsPrivate());
            
            // Récupérer le nom du créateur de manière sécurisée
            String creatorUsername = gameRepository.findCreatorUsernameForGame(game.getId());
            dto.setCreatorUsername(creatorUsername);
            
            dto.setCreationDate(game.getCreationDate());
            
            // Récupérer les noms d'utilisateurs directement via une requête JPQL
            List<String> usernames = gameRepository.findUsernamesForGame(game.getId());
            dto.setPlayers(usernames);
            
            dto.setStatus(game.getStatus());
            
            gameDTOs.add(dto);
        }
        
        return new GameListDTO(gameDTOs, gameDTOs.size());
    }
    
    /**
     * Envoie une mise à jour de la liste des parties aux clients connectés
     */
    @Transactional
    public void sendGamesListUpdate() {
        try {
            List<Game> games = gameService.getAllWaitingGames();
            logger.info("Jeux récupérés: {}, conversion en DTO de manière sécurisée...", games.size());
            
            // Convertir les parties en DTO de manière sécurisée
            GameListDTO gamesResponse = convertToGameListDTOSafely(games);
            
            logger.info("Envoi WebSocket de la liste des parties: {} parties au total", games.size());
            messagingTemplate.convertAndSend(TOPIC_GAMES_LIST, gamesResponse);
            
            // Log détaillé des parties envoyées
            if (games.isEmpty()) {
                logger.info("Aucune partie en attente à envoyer");
            } else {
                logger.info("Détails des parties envoyées:");
                games.forEach(game -> {
                    logger.info("ID: {}, Nom: {}, Créateur: {}, Status: {}, Privée: {}", 
                        game.getId(), 
                        game.getName(), 
                        game.getCreator() != null ? game.getCreator().getUsername() : "unknown", 
                        game.getStatus(), 
                        game.getIsPrivate());
                });
            }
        } catch (Exception e) {
            logger.error("Erreur lors de l'envoi de la liste des parties via WebSocket", e);
            // Log détaillé pour faciliter le débogage
            if (e.getCause() != null) {
                logger.error("Cause: {}", e.getCause().getMessage(), e.getCause());
            }
        }
    }
    
    /**
     * Envoie les détails mis à jour d'une partie spécifique
     * @param gameId L'ID de la partie
     */
    @Transactional
    public void sendGameUpdate(Long gameId) {
        try {
            gameService.getGameById(gameId).ifPresent(game -> {
                // Créer le DTO en évitant les collections lazy
                GameDTO dto = new GameDTO();
                dto.setId(game.getId());
                dto.setName(game.getName());
                dto.setNumRounds(game.getNumRounds());
                dto.setNumTurns(game.getNumTurns());
                
                if (game.getGrid() != null) {
                    dto.setGridId(game.getGrid().getId().intValue());
                    dto.setGridName(game.getGrid().getName());
                }
                
                dto.setIsPrivate(game.getIsPrivate());
                
                // Récupérer le nom du créateur de manière sécurisée
                String creatorUsername = gameRepository.findCreatorUsernameForGame(game.getId());
                dto.setCreatorUsername(creatorUsername);
                
                dto.setCreationDate(game.getCreationDate());
                
                // Récupérer les noms d'utilisateurs directement via une requête JPQL
                List<String> usernames = gameRepository.findUsernamesForGame(game.getId());
                dto.setPlayers(usernames);
                
                dto.setStatus(game.getStatus());
                
                String destination = String.format(TOPIC_GAME_DETAIL, gameId);
                
                messagingTemplate.convertAndSend(destination, dto);
                logger.debug("Mise à jour de la partie {} envoyée via WebSocket", gameId);
            });
        } catch (Exception e) {
            logger.error("Erreur lors de l'envoi des détails de la partie {} via WebSocket", gameId, e);
        }
    }
    
    /**
     * Point d'entrée pour les clients qui demandent explicitement la liste des parties
     */
    @MessageMapping(APP_GAMES_LIST_REQUEST)
    @Transactional
    public void handleGamesListRequest() {
        sendGamesListUpdate();
    }
    
    /**
     * Point d'entrée pour les clients qui rejoignent une partie
     * @param joinRequest Les données de la demande de rejoindre une partie
     */
    @MessageMapping(APP_GAME_JOIN)
    public void handleGameJoin(Object joinRequest) {
        // Implémentation à venir dans une future mise à jour
        logger.debug("Demande de rejoindre une partie reçue: {}", joinRequest);
        // Logique pour rejoindre une partie sera ajoutée ici
    }
    
    /**
     * Point d'entrée pour les clients qui quittent une partie
     * @param leaveRequest Les données de la demande de quitter une partie
     */
    @MessageMapping(APP_GAME_LEAVE)
    public void handleGameLeave(Object leaveRequest) {
        // Implémentation à venir dans une future mise à jour
        logger.debug("Demande de quitter une partie reçue: {}", leaveRequest);
        // Logique pour quitter une partie sera ajoutée ici
    }
    
    /**
     * Écouteur d'événements pour la création d'une partie
     * @param event L'événement contenant la partie créée
     */
    @EventListener
    @Transactional
    public void handleGameCreated(GameEvent.GameCreatedEvent event) {
        Game createdGame = event.getGame();
        logger.info("Événement de création de partie reçu pour la partie ID: {}", createdGame.getId());
        
        sendGamesListUpdate(); // Met à jour la liste des parties pour tous les utilisateurs
        sendGameUpdate(createdGame.getId()); // Envoie les détails de la partie créée
    }
    
    /**
     * Écouteur d'événements pour la mise à jour du statut d'une partie
     * @param event L'événement contenant la partie mise à jour
     */
    @EventListener
    @Transactional
    public void handleGameStatusUpdated(GameEvent.GameStatusUpdatedEvent event) {
        Game updatedGame = event.getGame();
        logger.info("Événement de mise à jour de statut reçu pour la partie ID: {}", updatedGame.getId());
        
        sendGamesListUpdate(); // Met à jour la liste des parties pour tous les utilisateurs
        sendGameUpdate(updatedGame.getId()); // Envoie les détails de la partie mise à jour
    }
    
    /**
     * \brief Point d'entrée WebSocket pour le chat en temps réel dans une partie.
     * \details Reçoit un message de chat, extrait le gameId, et le republie sur le topic de la partie.
     * @param chatMessage Le message de chat reçu (doit contenir user, text, gameId, timestamp)
     */
    @MessageMapping("/games.play.chat")
    public void handleGameChatMessage(Map<String, Object> chatMessage) {
        try {
            Object gameIdObj = chatMessage.get("gameId");
            if (gameIdObj == null) {
                logger.warn("[Chat] gameId manquant dans le message de chat: {}", chatMessage);
                return;
            }
            String gameId = gameIdObj.toString();
            String topic = "/topic/games/play/" + gameId + "/chat";
            logger.info("[Chat] Message reçu pour la partie {}: {}", gameId, chatMessage);
            
            // Vérifier si c'est un message de statut "prêt"
            if (chatMessage.containsKey("isPlayerReady") && Boolean.TRUE.equals(chatMessage.get("isPlayerReady"))) {
                logger.info("[Chat] Message de statut 'prêt' détecté, rediffusion supplémentaire sur le canal de statut");
                
                // Rediffuser aussi sur le canal de statut
                String statusTopic = "/topic/games/play/" + gameId + "/status";
                messagingTemplate.convertAndSend(statusTopic, chatMessage);
            }
            
            // Rediffuser normalement sur le canal de chat
            logger.info("[Chat] Republie sur {} : {}", topic, chatMessage);
            messagingTemplate.convertAndSend(topic, chatMessage);
        } catch (Exception e) {
            logger.error("[Chat] Erreur lors du traitement du message de chat: {}", e.getMessage(), e);
        }
    }
    
    /**
     * \brief Gère les mises à jour de statut d'un joueur (prêt ou non)
     * \details Reçoit un message de statut, extrait le gameId, et le republie sur le topic de la partie.
     * @param message Le message brut reçu
     */
    @MessageMapping("/games.play.status")
    public void handlePlayerStatus(org.springframework.messaging.Message<?> message) {
        try {
            // Obtenir le payload comme un Object
            Object payload = message.getPayload();
            Map<String, Object> statusMap;
            
            // Convertir le payload en Map selon son type
            if (payload instanceof String) {
                // Si c'est une chaîne JSON, la parser
                statusMap = objectMapper.readValue((String) payload, new com.fasterxml.jackson.core.type.TypeReference<Map<String, Object>>() {});
            } else if (payload instanceof Map) {
                // Si c'est déjà une Map, l'utiliser directement
                @SuppressWarnings("unchecked")
                Map<String, Object> castedMap = (Map<String, Object>) payload;
                statusMap = castedMap;
            } else {
                // Sinon, tenter de convertir via l'ObjectMapper
                statusMap = objectMapper.convertValue(payload, new com.fasterxml.jackson.core.type.TypeReference<Map<String, Object>>() {});
            }
            
            // Extraire le gameId
            String gameId = statusMap.containsKey("gameId") ? statusMap.get("gameId").toString() : null;
            
            if (gameId != null) {
                String destination = "/topic/games/play/" + gameId + "/status";
                logger.info("[Status] Mise à jour de statut reçue pour la partie #{}, rediffusion vers {}", gameId, destination);
                
                // Rediffuser la Map sous forme de message
                messagingTemplate.convertAndSend(destination, statusMap);
            } else {
                logger.warn("[Status] Statut reçu sans gameId, impossible de rediffuser");
            }
        } catch (Exception e) {
            logger.error("[Status] Erreur lors du traitement d'un statut de joueur: {}", e.getMessage(), e);
        }
    }
    
    /**
     * \brief Méthode alternative pour gérer les mises à jour de statut d'un joueur
     * \details Cette méthode utilise un nom différent pour éviter les conflits
     * @param message Le message brut reçu
     */
    @MessageMapping("/games.player.ready")
    public void handlePlayerReadyStatus(org.springframework.messaging.Message<?> message) {
        try {
            // Obtenir le payload comme un Object
            Object payload = message.getPayload();
            Map<String, Object> statusMap;
            
            // Convertir le payload en Map selon son type
            if (payload instanceof String) {
                // Si c'est une chaîne JSON, la parser
                statusMap = objectMapper.readValue((String) payload, new com.fasterxml.jackson.core.type.TypeReference<Map<String, Object>>() {});
            } else if (payload instanceof Map) {
                // Si c'est déjà une Map, l'utiliser directement
                @SuppressWarnings("unchecked")
                Map<String, Object> castedMap = (Map<String, Object>) payload;
                statusMap = castedMap;
            } else {
                // Sinon, tenter de convertir via l'ObjectMapper
                statusMap = objectMapper.convertValue(payload, new com.fasterxml.jackson.core.type.TypeReference<Map<String, Object>>() {});
            }
            
            // Extraire le gameId
            String gameId = statusMap.containsKey("gameId") ? statusMap.get("gameId").toString() : null;
            
            if (gameId != null) {
                String destination = "/topic/games/play/" + gameId + "/status";
                logger.info("[Status Alt] Mise à jour de statut reçue pour la partie #{}, rediffusion vers {}", gameId, destination);
                
                // Rediffuser la Map sous forme de message
                messagingTemplate.convertAndSend(destination, statusMap);
            } else {
                logger.warn("[Status Alt] Statut reçu sans gameId, impossible de rediffuser");
            }
        } catch (Exception e) {
            logger.error("[Status Alt] Erreur lors du traitement d'un statut de joueur: {}", e.getMessage(), e);
        }
    }
} 