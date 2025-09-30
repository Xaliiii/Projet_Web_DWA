import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-items-list',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './items-list.component.html',
  styleUrls: ['./items-list.component.css']
})
export class ItemsListComponent {
  @Input() items: any[] = [];
  @Input() totalCount: number = 0;
  @Input() onlineCount?: number = 0;
  @Input() loading: boolean = false;
  @Input() error: string = '';
  @Input() currentId: string = '';
  @Input() title: string = 'Éléments';
  @Input() onlineText: string = 'éléments actifs';
  @Input() itemType: 'user' | 'game' = 'user';
  @Input() searchPlaceholder: string = 'Rechercher...';
  @Input() emptyMessage: string = 'Aucun élément trouvé';
  @Input() routePrefix: string = '/';

  @Output() refreshItems = new EventEmitter<void>();
  @Output() joinGameEvent = new EventEmitter<any>();

  // État interne du composant
  isListCollapsed = false;
  searchTerm = '';
  itemsPerPage = 5;
  currentPage = 1;
  refreshIconRotating = false;

  constructor(private router: Router) {
    // Récupérer l'état du collapse toggle depuis localStorage
    const savedState = localStorage.getItem(`is${this.itemType}ListCollapsed`);
    if (savedState !== null) {
      this.isListCollapsed = savedState === 'true';
    }
  }

  /**
   * Recherche des éléments par terme de recherche
   */
  get filteredItems(): any[] {
    if (!this.searchTerm.trim()) {
      return this.items;
    }

    const term = this.searchTerm.toLowerCase();
    return this.items.filter(item => {
      if (this.itemType === 'user') {
        return item.username.toLowerCase().includes(term);
      } else if (this.itemType === 'game') {
        return item.name.toLowerCase().includes(term) ||
          (item.creatorUsername && item.creatorUsername.toLowerCase().includes(term));
      }
      return false;
    });
  }

  /**
   * Retourne les éléments pour la page actuelle
   */
  get paginatedItems(): any[] {
    const startIndex = (this.currentPage - 1) * this.itemsPerPage;
    return this.filteredItems.slice(startIndex, startIndex + this.itemsPerPage);
  }

  /**
   * Calcule le nombre total de pages
   */
  get totalPages(): number {
    return Math.ceil(this.filteredItems.length / this.itemsPerPage);
  }

  /**
   * Génère un tableau de numéros de page à afficher
   */
  get pages(): number[] {
    const totalPages = this.totalPages;
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    // Sinon, afficher 5 pages à la fois, centrées sur la page actuelle si possible
    const middlePages = Array.from({ length: 3 }, (_, i) => {
      const pageNum = this.currentPage - 1 + i;
      return pageNum <= 0 ? i + 1 : pageNum > totalPages ? totalPages - 2 + i : pageNum;
    });

    return [1, ...middlePages, totalPages].filter((value, index, self) => {
      return self.indexOf(value) === index && value > 0 && value <= totalPages;
    });
  }

  /**
   * Navigue vers une page spécifique
   */
  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
    }
  }

  /**
   * Change le nombre d'éléments par page
   */
  changeItemsPerPage(count: number): void {
    this.itemsPerPage = count;
    this.currentPage = 1; // Réinitialiser à la page 1
  }

  /**
   * Bascule l'état de la liste d'éléments (collapse/expand)
   */
  toggleList(): void {
    this.isListCollapsed = !this.isListCollapsed;
    // Sauvegarder l'état dans localStorage
    localStorage.setItem(`is${this.itemType}ListCollapsed`, String(this.isListCollapsed));
  }

  /**
   * Efface le terme de recherche
   */
  clearSearch(): void {
    this.searchTerm = '';
    this.currentPage = 1;
  }

  /**
   * Rafraîchir la liste des éléments manuellement
   */
  refreshItemsManually(event?: MouseEvent): void {
    if (event) {
      event.stopPropagation(); // Empêche le clic de se propager au parent
    }

    this.refreshIconRotating = true;

    // Émettre l'événement pour rafraîchir les éléments
    this.refreshItems.emit();

    // Arrêter l'animation de rotation après 500ms
    setTimeout(() => {
      this.refreshIconRotating = false;
    }, 500);
  }

  /**
   * Retourne la valeur à afficher pour un élément
   */
  getItemDisplayValue(item: any, key: string): string {
    return item[key];
  }

  /**
   * Détermine si un élément est actif/en ligne
   */
  isItemActive(item: any): boolean {
    if (this.itemType === 'user') {
      return item.online;
    } else if (this.itemType === 'game') {
      return item.status === 'WAITING' || item.status === 'IN_PROGRESS';
    }
    return false;
  }

  /**
   * Détermine si un élément est le courant
   */
  isCurrentItem(item: any): boolean {
    if (this.itemType === 'user') {
      return item.username === this.currentId;
    } else if (this.itemType === 'game') {
      return item.id === this.currentId;
    }
    return false;
  }

  /**
   * Génère le lien de navigation pour un élément
   */
  getItemRoute(item: any): string[] {
    if (this.itemType === 'user') {
      return item.username === this.currentId
        ? ['/profile']
        : ['/profile', item.username];
    } else if (this.itemType === 'game') {
      return ['/game', item.id.toString()];
    }
    return ['/'];
  }

  /**
   * Gère le clic sur le bouton "Rejoindre la partie"
   */
  joinGame(game: any, event: Event): void {
    event.stopPropagation(); // Empêche la propagation au parent (qui pourrait naviguer vers la page du jeu)
    
    // Pour l'instant, naviguer directement vers la page d'attente
    this.router.navigate(['/game-waiting', game.id]);
    
    // On peut aussi émettre un événement pour le parent si besoin
    this.joinGameEvent.emit(game);
  }

  /**
   * Formate la date de manière sécurisée pour l'affichage
   * @param date La date à formater
   * @returns La date formatée sous forme de chaîne de caractères
   */
  formatDate(date: Date | string | number | any): string {
    if (!date) {
      console.log('[ItemsList] Date non disponible:', date);
      return 'Date non disponible';
    }
    
    try {
      console.log('[ItemsList] Tentative de formatage de date:', date, 'type:', typeof date);
      
      let dateObj: Date;
      
      // Si c'est un objet avec une structure LocalDateTime Java (2023-05-13T22:59:06.871)
      if (typeof date === 'object' && !Array.isArray(date) && date !== null) {
        console.log('[ItemsList] Traitement d\'un objet date complexe:', date);
        
        // Essayer de convertir en ISO string via JSON stringify puis parse
        try {
          const dateString = JSON.stringify(date);
          console.log('[ItemsList] String JSON de la date:', dateString);
          
          if (date.year !== undefined && date.monthValue !== undefined && date.dayOfMonth !== undefined) {
            // Format LocalDateTime de Java
            const year = date.year;
            const month = date.monthValue - 1; // Mois commence à 0 en JS
            const day = date.dayOfMonth;
            const hour = date.hour || 0;
            const minute = date.minute || 0;
            
            dateObj = new Date(year, month, day, hour, minute);
            console.log('[ItemsList] Date convertie depuis LocalDateTime Java:', dateObj);
          } else {
            // Essayer de traiter comme un objet Date JavaScript
            dateObj = new Date(date);
          }
        } catch (e) {
          console.error('[ItemsList] Erreur lors de la sérialisation JSON de la date:', e);
          return 'Format de date non reconnu';
        }
      }
      // Si c'est un tableau (format Java LocalDateTime serialisé)
      else if (Array.isArray(date)) {
        console.log('[ItemsList] Conversion d\'un tableau de date en objet Date:', date);
        // Format typique [année, mois, jour, heure, minute, seconde, nanoseconde]
        if (date.length >= 3) {
          // Attention: dans les tableaux de date Java, le mois est indexé à 1, mais en JS il est indexé à 0
          const year = date[0];
          const month = date[1] - 1; // Soustraire 1 car les mois JS commencent à 0
          const day = date[2];
          const hour = date.length > 3 ? date[3] : 0;
          const minute = date.length > 4 ? date[4] : 0;
          const second = date.length > 5 ? date[5] : 0;
          
          dateObj = new Date(year, month, day, hour, minute, second);
          console.log('[ItemsList] Date convertie depuis tableau:', dateObj);
        } else {
          console.error('[ItemsList] Format de tableau de date invalide:', date);
          return 'Format de date invalide';
        }
      } 
      // Si c'est déjà un objet Date
      else if (date instanceof Date) {
        dateObj = date;
      }
      // Si c'est une chaîne de caractères
      else if (typeof date === 'string') {
        dateObj = new Date(date);
        console.log('[ItemsList] Date convertie depuis string:', dateObj);
      }
      // Si c'est un timestamp (nombre)
      else if (typeof date === 'number') {
        dateObj = new Date(date);
      }
      // Autre format inconnu
      else {
        console.error('[ItemsList] Format de date non pris en charge:', date);
        return 'Format de date non supporté';
      }
      
      // Vérifier que la date est valide
      if (isNaN(dateObj.getTime())) {
        console.error('[ItemsList] Date invalide après conversion:', dateObj);
        return 'Date invalide';
      }
      
      // Formater la date manuellement pour éviter les problèmes de pipe
      const day = dateObj.getDate().toString().padStart(2, '0');
      const month = (dateObj.getMonth() + 1).toString().padStart(2, '0'); // +1 car les mois commencent à 0
      const year = dateObj.getFullYear();
      const hours = dateObj.getHours().toString().padStart(2, '0');
      const minutes = dateObj.getMinutes().toString().padStart(2, '0');
      
      return `${day}/${month}/${year} ${hours}:${minutes}`;
    } catch (error) {
      console.error('[ItemsList] Erreur lors du formatage de la date:', error, 'date originale:', date);
      return 'Erreur de date';
    }
  }
} 