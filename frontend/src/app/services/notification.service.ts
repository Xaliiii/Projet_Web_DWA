import { Injectable } from '@angular/core';
import { ToastrService } from 'ngx-toastr';

@Injectable({
  providedIn: 'root'
})
export class NotificationService {

  constructor(private toastr: ToastrService) { }

  /**
   * Affiche une notification de succès
   */
  showSuccess(message: string, title?: string): void {
    this.toastr.success(message, title);
  }

  /**
   * Affiche une notification d'erreur
   */
  showError(message: string, title?: string): void {
    this.toastr.error(message, title);
  }

  /**
   * Affiche une notification d'information
   */
  showInfo(message: string, title?: string): void {
    this.toastr.info(message, title);
  }

  /**
   * Affiche une notification d'avertissement
   */
  showWarning(message: string, title?: string): void {
    this.toastr.warning(message, title);
  }

  /**
   * Affiche une notification générique
   */
  show(message: string, type: 'success' | 'error' | 'warning' | 'info'): void {
    switch (type) {
      case 'success':
        this.showSuccess(message);
        break;
      case 'error':
        this.showError(message);
        break;
      case 'warning':
        this.showWarning(message);
        break;
      case 'info':
        this.showInfo(message);
        break;
    }
  }

  /**
   * Alias pour showSuccess
   */
  success(message: string): void {
    this.showSuccess(message);
  }

  /**
   * Alias pour showError
   */
  error(message: string): void {
    this.showError(message);
  }
} 