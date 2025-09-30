package org.example.service.game.impl;

import lombok.RequiredArgsConstructor;
import org.example.dto.game.GameCreationDTO;
import org.example.event.GameEvent;
import org.example.model.Game;
import org.example.model.Grid;
import org.example.model.User;
import org.example.model.enums.GameStatus;
import org.example.repository.GameRepository;
import org.example.service.game.GameService;
import org.example.service.grid.impl.GridServiceImpl;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

/**
 * Implémentation du service de gestion des parties
 */
@Service
@RequiredArgsConstructor
public class GameServiceImpl implements GameService {

    private static final Logger logger = LoggerFactory.getLogger(GameServiceImpl.class);
    
    private final GameRepository gameRepository;
    private final GridServiceImpl gridService;
    private final ApplicationEventPublisher eventPublisher;

    @Override
    @Transactional
    public Game createGame(GameCreationDTO gameCreationRequest, User creator) {
        logger.info("Création d'une nouvelle partie pour l'utilisateur: {}", creator.getUsername());
        
        // Récupérer la grille via le GridService
        Grid grid = gridService.getOrCreateGrid(gameCreationRequest.getGridId());
        
        // Créer la nouvelle partie
        Game game = new Game();
        game.setNumRounds(gameCreationRequest.getRounds());
        game.setNumTurns(gameCreationRequest.getTurns());
        game.setIsPrivate(gameCreationRequest.getIsPrivate());
        game.setName(gameCreationRequest.getName());
        
        // Si la partie est privée, définir le mot de passe
        if (gameCreationRequest.getIsPrivate() && gameCreationRequest.getGamePassword() != null) {
            game.setGamePassword(gameCreationRequest.getGamePassword());
        }
        
        // Définir les autres propriétés
        game.setStatus(GameStatus.WAITING);
        game.setCreationDate(LocalDateTime.now());
        game.setCreator(creator);
        game.setGrid(grid);
        
        // Sauvegarder la partie
        Game createdGame = gameRepository.save(game);
        
        // Publier l'événement de création de partie
        try {
            eventPublisher.publishEvent(new GameEvent.GameCreatedEvent(createdGame));
            logger.info("Événement de création de partie publié pour la partie: {}", createdGame.getId());
        } catch (Exception e) {
            logger.error("Erreur lors de la publication de l'événement de création de partie", e);
            // Ne pas propager l'exception pour éviter d'interrompre la création de la partie
        }
        
        return createdGame;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Game> getGameById(Long id) {
        return gameRepository.findGameByIdWithParticipations(id);
    }

    @Override
    public List<Game> getGamesByCreator(User creator) {
        return gameRepository.findByCreator(creator);
    }

    @Override
    public List<Game> getPublicWaitingGames() {
        return gameRepository.findPublicWaitingGames();
    }

    @Override
    @Transactional(readOnly = true)
    public List<Game> getAllWaitingGames() {
        return gameRepository.findAllWaitingGames();
    }

    @Override
    @Transactional
    public Game updateGameStatus(Long gameId, String newStatus) {
        logger.info("Mise à jour du statut de la partie {}: {}", gameId, newStatus);
        
        Game game = gameRepository.findById(gameId)
                .orElseThrow(() -> new RuntimeException("Partie non trouvée avec l'ID: " + gameId));
        
        try {
            GameStatus status = GameStatus.valueOf(newStatus.toUpperCase());
            game.setStatus(status);
            Game updatedGame = gameRepository.save(game);
            
            // Publier l'événement de mise à jour de statut
            try {
                eventPublisher.publishEvent(new GameEvent.GameStatusUpdatedEvent(updatedGame));
                logger.info("Événement de mise à jour de statut publié pour la partie: {}", gameId);
            } catch (Exception e) {
                logger.error("Erreur lors de la publication de l'événement de mise à jour de statut", e);
            }
            
            return updatedGame;
        } catch (IllegalArgumentException e) {
            throw new RuntimeException("Statut de partie non valide: " + newStatus);
        }
    }

    @Override
    @Transactional
    public Game updateGameStatusWithAuth(Long gameId, String newStatus, Long userId) {
        logger.info("Mise à jour du statut de la partie {} à {} par l'utilisateur {}", gameId, newStatus, userId);
        
        Game game = gameRepository.findById(gameId)
                .orElseThrow(() -> new RuntimeException("Partie non trouvée avec l'ID: " + gameId));
        
        // Vérifier que l'utilisateur est le créateur de la partie
        if (!game.getCreator().getId().equals(userId)) {
            logger.warn("Tentative non autorisée de modification du statut de la partie {} par l'utilisateur {}", gameId, userId);
            throw new RuntimeException("Vous n'êtes pas autorisé à modifier cette partie");
        }
        
        return updateGameStatus(gameId, newStatus);
    }

    @Override
    @Transactional
    public boolean startGame(Long gameId) {
        logger.info("Démarrage de la partie avec ID: {}", gameId);
        
        try {
            Game game = gameRepository.findById(gameId)
                .orElseThrow(() -> new RuntimeException("Partie non trouvée avec l'ID: " + gameId));
            
            // Vérifier que la partie est en attente
            if (game.getStatus() != GameStatus.WAITING) {
                logger.warn("La partie {} n'est pas en attente, statut actuel: {}", gameId, game.getStatus());
                return false;
            }
            
            // Mettre à jour le statut de la partie
            game.setStatus(GameStatus.IN_PROGRESS);
            Game updatedGame = gameRepository.save(game);
            
            // Publier l'événement de démarrage de partie
            try {
                eventPublisher.publishEvent(new GameEvent.GameStartedEvent(updatedGame));
                logger.info("Événement de démarrage de partie publié pour la partie: {}", gameId);
            } catch (Exception e) {
                logger.error("Erreur lors de la publication de l'événement de démarrage de partie", e);
                // Ne pas propager l'exception pour éviter d'interrompre le démarrage de la partie
            }
            
            return true;
        } catch (Exception e) {
            logger.error("Erreur lors du démarrage de la partie {}: {}", gameId, e.getMessage());
            return false;
        }
    }

    @Override
    public boolean verifyGamePassword(Long gameId, String password) {
        logger.info("Vérification du mot de passe pour la partie: {}", gameId);
        
        Game game = getGameByIdOrThrow(gameId);
        
        // Si la partie n'est pas privée, pas besoin de mot de passe
        if (!game.getIsPrivate()) {
            logger.info("La partie {} n'est pas privée, pas de vérification de mot de passe nécessaire", gameId);
            return true;
        }
        
        // Si la partie est privée mais n'a pas de mot de passe défini, autoriser l'accès
        if (game.getGamePassword() == null || game.getGamePassword().isEmpty()) {
            logger.info("La partie {} est privée mais n'a pas de mot de passe défini", gameId);
            return true;
        }
        
        // Vérifier si le mot de passe fourni correspond au mot de passe de la partie
        boolean isPasswordValid = game.getGamePassword().equals(password);
        
        if (isPasswordValid) {
            logger.info("Mot de passe valide pour la partie: {}", gameId);
        } else {
            logger.warn("Mot de passe invalide pour la partie: {}", gameId);
        }
        
        return isPasswordValid;
    }

    /**
     * Récupère une partie par son ID et lance une exception si elle n'existe pas
     * @param gameId L'ID de la partie
     * @return La partie trouvée
     * @throws RuntimeException si la partie n'existe pas
     */
    @Override
    @Transactional(readOnly = true)
    public Game getGameByIdOrThrow(Long gameId) {
        return gameRepository.findGameByIdWithParticipations(gameId)
                .orElseThrow(() -> new RuntimeException("Partie non trouvée avec l'ID: " + gameId));
    }
} 