package org.example.payload.request;

/**
 * Requête pour la vérification du mot de passe d'une partie
 */
public class PasswordVerificationRequest {
    
    private String password;
    
    /**
     * Constructeur par défaut pour Jackson
     */
    public PasswordVerificationRequest() {
    }
    
    /**
     * Constructeur avec mot de passe
     * @param password Le mot de passe à vérifier
     */
    public PasswordVerificationRequest(String password) {
        this.password = password;
    }
    
    public String getPassword() {
        return password;
    }
    
    public void setPassword(String password) {
        this.password = password;
    }
} 