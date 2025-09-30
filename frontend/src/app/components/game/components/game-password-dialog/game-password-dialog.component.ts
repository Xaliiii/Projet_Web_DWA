import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-game-password-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="modal-backdrop" *ngIf="show" (click)="closeOnBackdrop($event)">
      <div class="modal-dialog">
        <div class="modal-content">
          <div class="modal-header">
            <h4 class="modal-title">Partie protégée par mot de passe</h4>
            <button type="button" class="btn-close" (click)="cancel()">×</button>
          </div>
          <div class="modal-body">
            <div class="game-info">
              <div class="lock-icon">
                <div class="lock-body"></div>
                <div class="lock-shackle"></div>
                <div class="lock-keyhole"></div>
              </div>
              <p class="intro-text">Cette partie est protégée par mot de passe. Veuillez le saisir pour continuer.</p>
            </div>
            <div class="form-group">
              <label for="gamePassword">Mot de passe :</label>
              <div class="password-input-wrapper">
                <input 
                  type="password" 
                  class="form-control" 
                  id="gamePassword" 
                  [(ngModel)]="password" 
                  autocomplete="off"
                  placeholder="Saisissez le mot de passe"
                  (keyup.enter)="password ? confirm() : null"
                >
              </div>
            </div>
            <div *ngIf="error" class="alert alert-danger">
              {{ error }}
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline-secondary" (click)="cancel()">Annuler</button>
            <button type="button" class="btn btn-success" (click)="confirm()" [disabled]="!password">Continuer</button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    @keyframes slideIn {
      from { transform: translateY(-50px); opacity: 0; }
      to { transform: translateY(0); opacity: 1; }
    }
    
    @keyframes lockWiggle {
      0%, 100% { transform: rotate(0deg); }
      25% { transform: rotate(-2deg); }
      75% { transform: rotate(2deg); }
    }
    
    @keyframes shine {
      0% { transform: translateX(-100%) rotate(-45deg); }
      100% { transform: translateX(100%) rotate(-45deg); }
    }
    
    .modal-backdrop {
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background-color: rgba(0, 0, 0, 0.7);
      display: flex;
      justify-content: center;
      align-items: center;
      z-index: 1050;
    }
    
    .modal-dialog {
      width: 100%;
      max-width: 500px;
      margin: 1.75rem auto;
      pointer-events: auto;
      animation: slideIn 0.3s ease-out;
    }
    
    .modal-content {
      position: relative;
      display: flex;
      flex-direction: column;
      background-color: #F2F0E6;
      border: 3px solid #000;
      border-radius: 0;
      box-shadow: 5px 5px 0px rgba(0,0,0,0.8);
      overflow: hidden;
      transform: rotate(-0.5deg);
    }
    
    .modal-header {
      background-color: #FF2266;
      color: #FFFFFF;
      padding: 1.25rem 1.75rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 1px;
      border-bottom: 3px solid #000;
      border-radius: 0;
    }
    
    .modal-title {
      margin: 0;
      font-size: 1.5rem;
      font-weight: 900;
      color: #FFFFFF;
      text-shadow: 3px 3px 0 rgba(0,0,0,0.5);
      text-transform: uppercase;
      letter-spacing: 2px;
      font-family: 'Impact', 'Haettenschweiler', 'Arial Narrow Bold', sans-serif;
    }
    
    .modal-body {
      padding: 1.75rem;
      background-color: #F2F0E6;
      position: relative;
    }
    
    .game-info {
      background-color: #FFF;
      border: 3px solid #000;
      box-shadow: 4px 4px 0px rgba(0,0,0,0.5);
      padding: 20px 25px;
      margin-bottom: 25px;
      border-radius: 0;
      transform: rotate(-0.5deg);
      text-align: center;
    }
    
    .intro-text {
      margin: 15px 0 0 0;
      font-weight: 700;
      font-size: 1.1rem;
      color: #111;
    }
    
    .lock-icon {
      margin: 0 auto 15px;
      width: 80px;
      height: 80px;
      background-color: #FFD100;
      border: 3px solid #000;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 3px 3px 0px rgba(0,0,0,0.5);
      position: relative;
      overflow: hidden;
      animation: lockWiggle 3s ease-in-out infinite;
    }
    
    .lock-icon:after {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: linear-gradient(135deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.4) 50%, rgba(255,255,255,0) 100%);
      transform: translateX(-100%) rotate(-45deg);
      animation: shine 3s ease-in-out infinite;
    }
    
    .lock-body {
      position: absolute;
      width: 40px;
      height: 30px;
      background: #FF2266;
      border: 3px solid #000;
      border-radius: 6px;
      bottom: 15px;
      left: 50%;
      transform: translateX(-50%);
    }
    
    .lock-shackle {
      position: absolute;
      width: 30px;
      height: 18px;
      border: 3px solid #000;
      border-bottom: none;
      border-radius: 15px 15px 0 0;
      top: 15px;
      left: 50%;
      transform: translateX(-50%);
      background: #FF2266;
    }
    
    .lock-keyhole {
      position: absolute;
      width: 12px;
      height: 12px;
      background: black;
      border-radius: 50%;
      bottom: 25px;
      left: 50%;
      transform: translateX(-50%);
    }
    
    .lock-keyhole:after {
      content: '';
      position: absolute;
      width: 4px;
      height: 6px;
      background: black;
      bottom: -5px;
      left: 50%;
      transform: translateX(-50%);
    }
    
    .form-group {
      margin-bottom: 1.5rem;
    }
    
    .form-group label {
      display: block;
      margin-bottom: 0.5rem;
      font-weight: 800;
      color: #111;
      text-transform: uppercase;
      font-size: 1.1rem;
      letter-spacing: 1px;
    }
    
    .password-input-wrapper {
      position: relative;
    }
    
    .form-control {
      display: block;
      width: 100%;
      padding: 12px 15px;
      font-size: 1.1rem;
      line-height: 1.5;
      color: #111;
      background-color: #FFF;
      border: 3px solid #000;
      border-radius: 0;
      box-shadow: 4px 4px 0px rgba(0,0,0,0.5);
      transition: all 0.2s;
    }
    
    .form-control:focus {
      outline: none;
      box-shadow: 6px 6px 0px rgba(0,0,0,0.5);
      transform: translateY(-2px);
    }
    
    .modal-footer {
      background: #F2F0E6;
      border-top: 3px solid #000;
      padding: 1.25rem 1.75rem;
      border-radius: 0;
      display: flex;
      justify-content: flex-end;
      gap: 15px;
    }
    
    .btn {
      padding: 12px 28px;
      font-size: 1.1rem;
      font-weight: 800;
      text-transform: uppercase;
      border: 3px solid #000;
      border-radius: 0;
      box-shadow: 5px 5px 0px rgba(0,0,0,0.7);
      cursor: pointer;
      transition: all 0.2s;
      letter-spacing: 1px;
    }
    
    .btn-success {
      background-color: #00E676;
      color: #fff;
    }
    
    .btn-success:hover {
      background-color: #00C853;
      transform: rotate(1deg) translateY(-2px);
      box-shadow: 7px 7px 0px rgba(0,0,0,0.8);
    }
    
    .btn-outline-secondary {
      background-color: #FFD100;
      color: #111;
    }
    
    .btn-outline-secondary:hover {
      background-color: #FFFBEB;
      color: #111;
      transform: rotate(-1deg) translateY(-2px);
      box-shadow: 7px 7px 0px rgba(0,0,0,0.8);
    }
    
    .btn:disabled {
      opacity: 0.6;
      cursor: not-allowed;
      background: #BBBBBB;
      color: #fff;
      transform: none;
      box-shadow: 5px 5px 0px rgba(0,0,0,0.5);
    }
    
    .alert {
      border: 3px solid #000;
      box-shadow: 4px 4px 0px rgba(0,0,0,0.3);
      font-weight: 700;
      border-radius: 0;
      padding: 1rem 1.5rem;
      margin-top: 1rem;
      font-size: 1.1rem;
      letter-spacing: 1px;
    }
    
    .alert-danger {
      background-color: #FFF0F0;
      color: #FF2266;
    }
    
    .btn-close {
      background: transparent;
      border: 0;
      font-size: 2rem;
      font-weight: 700;
      line-height: 1;
      color: #FFFFFF;
      text-shadow: 2px 2px 0 rgba(0,0,0,0.5);
      padding: 0;
      margin: 0;
      cursor: pointer;
    }
    
    .btn-close:hover {
      color: #FFD100;
    }
    
    @media (max-width: 768px) {
      .modal-dialog {
        max-width: 90%;
        margin: 1rem;
      }
      
      .btn {
        padding: 10px 20px;
        font-size: 1rem;
      }
    }
  `]
})
export class GamePasswordDialogComponent {
  @Input() show = false;
  @Input() gameId: number | null = null;
  @Output() onConfirm = new EventEmitter<string>();
  @Output() onCancel = new EventEmitter<void>();
  
  password: string = '';
  error: string = '';
  
  confirm(): void {
    if (!this.password) {
      this.error = 'Veuillez saisir un mot de passe';
      return;
    }
    
    this.error = '';
    this.onConfirm.emit(this.password);
  }
  
  cancel(): void {
    this.password = '';
    this.error = '';
    this.onCancel.emit();
  }
  
  closeOnBackdrop(event: MouseEvent): void {
    if ((event.target as HTMLElement).className === 'modal-backdrop') {
      this.cancel();
    }
  }
} 