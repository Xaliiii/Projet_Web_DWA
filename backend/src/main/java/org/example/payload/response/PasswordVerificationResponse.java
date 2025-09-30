package org.example.payload.response;

/**
 * Réponse pour la vérification de mot de passe d'une partie
 */
public class PasswordVerificationResponse {
    
    private boolean valid;
    private String message;
    
    /**
     * Constructeur avec validité uniquement
     * @param valid Indique si le mot de passe est valide
     */
    public PasswordVerificationResponse(boolean valid) {
        this.valid = valid;
        this.message = valid ? "Mot de passe valide" : "Mot de passe invalide";
    }
    
    /**
     * Constructeur avec validité et message personnalisé
     * @param valid Indique si le mot de passe est valide
     * @param message Message explicatif
     */
    public PasswordVerificationResponse(boolean valid, String message) {
        this.valid = valid;
        this.message = message;
    }
    
    /**
     * Constructeur par défaut pour Jackson
     */
    public PasswordVerificationResponse() {
    }
    
    public boolean isValid() {
        return valid;
    }
    
    public void setValid(boolean valid) {
        this.valid = valid;
    }
    
    public String getMessage() {
        return message;
    }
    
    public void setMessage(String message) {
        this.message = message;
    }
} 