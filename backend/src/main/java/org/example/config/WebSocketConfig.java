package org.example.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.lang.NonNull;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;
import org.springframework.messaging.converter.MappingJackson2MessageConverter;
import org.springframework.messaging.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import java.util.List;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;

/**
 * Configuration des WebSockets pour l'application
 * Cette classe permet de configurer les WebSockets pour la communication en temps réel
 */
@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    @Value("${spring.web.cors.allowed-origins}")
    private String allowedOrigins;

    /**
     * Configure le message broker qui sera utilisé pour acheminer les messages entre clients et serveur
     * @param config le registre de configuration du broker
     */
    @Override
    public void configureMessageBroker(@NonNull MessageBrokerRegistry config) {
        // Préfixe pour les destinations qui transportent des messages vers la file d'attente des messages
        config.enableSimpleBroker("/topic");
        
        // Préfixe pour les destinations vers les contrôleurs annotés avec @MessageMapping
        config.setApplicationDestinationPrefixes("/app");
    }

    /**
     * Enregistre les endpoints STOMP pour la connexion des clients WebSocket
     * @param registry le registre des endpoints
     */
    @Override
    public void registerStompEndpoints(@NonNull StompEndpointRegistry registry) {
        // Utiliser les origines autorisées de la configuration
        String[] origins = allowedOrigins.split(",");
        
        // Endpoint où les clients se connecteront pour établir une connexion WebSocket
        registry.addEndpoint("/ws")
            .setAllowedOrigins(origins) // Utiliser les origines spécifiques de la configuration
            .setAllowedOriginPatterns("*") // Fallback pour le développement
            .withSockJS()
            .setSuppressCors(true) // S'assurer que CORS n'est pas supprimé
            .setSessionCookieNeeded(true) // Besoin des cookies de session
            .setHeartbeatTime(25000) // Augmenter le heartbeat pour éviter les déconnexions
            .setDisconnectDelay(5000); // Délai avant déconnexion
    }
    
    /**
     * Configure les convertisseurs de messages pour gérer correctement les types Java 8 comme LocalDateTime
     */
    @Override
    public boolean configureMessageConverters(List<MessageConverter> messageConverters) {
        MappingJackson2MessageConverter converter = new MappingJackson2MessageConverter();
        
        // Configurer l'ObjectMapper pour gérer les types de date/heure Java 8
        ObjectMapper objectMapper = new ObjectMapper();
        objectMapper.registerModule(new JavaTimeModule());
        objectMapper.disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
        
        // Configuration pour ignorer les propriétés inconnues (pour éviter les erreurs avec _sync)
        objectMapper.configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
        
        // Attacher l'ObjectMapper configuré au convertisseur
        converter.setObjectMapper(objectMapper);
        
        messageConverters.add(converter);
        return false; // Pour conserver les convertisseurs par défaut
    }
    
    /**
     * Bean pour configurer globalement Jackson pour l'application
     * Cela garantit que tous les ObjectMapper de l'application utilisent les mêmes paramètres
     */
    @Bean
    public ObjectMapper objectMapper() {
        ObjectMapper objectMapper = new ObjectMapper();
        objectMapper.registerModule(new JavaTimeModule());
        objectMapper.disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
        
        // Configuration pour ignorer les propriétés inconnues dans toute l'application
        objectMapper.configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
        
        return objectMapper;
    }
} 