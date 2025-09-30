/**
 * Ce fichier inclut les polyfills nécessaires pour Angular et est chargé avant l'application.
 * Vous pouvez ajouter vos propres polyfills supplémentaires à ce fichier.
 */

// Polyfill pour global
(window as any).global = window;

/**
 * Zone JS est requis par Angular.
 */
import 'zone.js';  // Included with Angular CLI. 