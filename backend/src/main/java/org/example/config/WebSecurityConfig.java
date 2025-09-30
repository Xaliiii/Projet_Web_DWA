package org.example.config;

import lombok.RequiredArgsConstructor;
import org.example.security.jwt.AuthEntryPointJwt;
import org.example.security.jwt.AuthTokenFilter;
import org.example.security.jwt.PasswordVerificationFilter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
//import java.util.List;

/**
 * @brief Configuration de sécurité pour Spring Security
 * 
 * Cette classe configure Spring Security, l'authentification, l'autorisation,
 * les paramètres CORS, l'encodage des mots de passe et le filtrage JWT.
 */
@Configuration
@EnableWebSecurity
@EnableMethodSecurity
@RequiredArgsConstructor
public class WebSecurityConfig {

    private final UserDetailsService userDetailsService;
    private final AuthEntryPointJwt unauthorizedHandler;
    private final AuthTokenFilter authenticationJwtTokenFilter;
    private final PasswordVerificationFilter passwordVerificationFilter;
    
    @Value("${spring.web.cors.allowed-origins}")
    private String allowedOrigins;
    
    @Value("${spring.web.cors.allowed-methods:GET,POST,PUT,DELETE}")
    private String allowedMethods;

    /**
     * @brief Crée un fournisseur d'authentification
     * 
     * Configure le fournisseur d'authentification avec le service de détails 
     * utilisateur et l'encodeur de mot de passe.
     * 
     * @return Fournisseur d'authentification configuré
     */
    @Bean
    public DaoAuthenticationProvider authenticationProvider() {
        DaoAuthenticationProvider authProvider = new DaoAuthenticationProvider();
        
        authProvider.setUserDetailsService(userDetailsService);
        authProvider.setPasswordEncoder(passwordEncoder());
        
        return authProvider;
    }

    /**
     * @brief Crée un gestionnaire d'authentification
     * 
     * @param authConfig La configuration d'authentification
     * @return Gestionnaire d'authentification
     * @throws Exception Si la configuration échoue
     */
    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration authConfig) throws Exception {
        return authConfig.getAuthenticationManager();
    }

    /**
     * @brief Crée un encodeur de mot de passe
     * 
     * @return Encodeur de mot de passe BCrypt
     */
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    /**
     * @brief Configure la chaîne de filtres de sécurité
     * 
     * Configure le CSRF, CORS, la gestion des sessions, les règles d'autorisation,
     * le fournisseur d'authentification et le filtrage JWT.
     * 
     * @param http Constructeur de sécurité HTTP
     * @return Chaîne de filtres de sécurité configurée
     * @throws Exception Si la configuration échoue
     */
    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            .csrf(AbstractHttpConfigurer::disable)
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            .exceptionHandling(exception -> exception.authenticationEntryPoint(unauthorizedHandler))
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> 
                auth.requestMatchers("/api/auth/**").permitAll()
                    .requestMatchers("/api/public/**").permitAll()
                    .requestMatchers("/api/games/grids/**").permitAll()
                    .requestMatchers("/api/games/public").permitAll()
                    .requestMatchers("/api/games/*/verify-password").permitAll()
                    .requestMatchers("/api/games/*/public-info").permitAll()
                    .requestMatchers("/api/games/*/direct").permitAll()
                    .requestMatchers("/api/games/*").permitAll()
                    .requestMatchers("/api").permitAll()
                    .requestMatchers("/ws/**").permitAll()
                    .requestMatchers("/topic/**").permitAll()
                    .requestMatchers("/app/**").permitAll()
                    .requestMatchers("/api/info/**").permitAll()
                    .requestMatchers("/api/images/**").permitAll()
                    .requestMatchers("/api/images/personnalisees/**").permitAll()
                    .requestMatchers("/api/images/default/**").permitAll()
                    .requestMatchers("/api/images/search/**").permitAll()
                    .requestMatchers("/api/grids/**").permitAll()
                    .requestMatchers("/api/stats/update").permitAll()
                    .anyRequest().authenticated()
            );
        
        http.authenticationProvider(authenticationProvider());
        http.addFilterBefore(passwordVerificationFilter, UsernamePasswordAuthenticationFilter.class);
        http.addFilterBefore(authenticationJwtTokenFilter, UsernamePasswordAuthenticationFilter.class);
        
        return http.build();
    }
    
    /**
     * @brief Configure les paramètres CORS
     * 
     * Crée une configuration CORS qui autorise les origines spécifiées,
     * les méthodes et les en-têtes avec prise en charge des identifiants.
     * 
     * @return Source de configuration CORS
     */
    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOrigins(Arrays.asList(allowedOrigins.split(",")));
        configuration.setAllowedMethods(Arrays.asList(allowedMethods.split(",")));
        configuration.setAllowedHeaders(Arrays.asList("*"));
        configuration.setAllowCredentials(true);
        
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }
} 