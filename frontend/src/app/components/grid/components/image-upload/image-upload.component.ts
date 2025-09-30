import { Component, ElementRef, EventEmitter, Input, Output, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GridService } from '../../../../services/grid.service';
import { NotificationService } from '../../../../services/notification.service';
import { Image } from '../../../../models/game.model';

@Component({
  selector: 'app-image-upload',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './image-upload.component.html',
  styleUrls: ['./image-upload.component.css']
})
export class ImageUploadComponent implements OnInit {
  @Output() imageUploaded = new EventEmitter<Image>();
  @Output() categoryAdded = new EventEmitter<string>();
  @Input() defaultCategory: string = 'personnalisees';
  @ViewChild('fileInput') fileInput!: ElementRef;

  imageName: string = '';
  imageCategory: string = 'personnalisees';
  selectedFile: File | null = null;
  previewUrl: string | ArrayBuffer | null = null;

  categories: string[] = [];
  loading: boolean = false;
  newCategory: string = '';

  constructor(
    private gridService: GridService,
    private notificationService: NotificationService
  ) { }

  ngOnInit() {
    // Utiliser la catégorie par défaut fournie ou 'personnalisees'
    this.imageCategory = this.defaultCategory || 'personnalisees';
    this.loadCategories();
  }

  /**
   * Charge les catégories disponibles
   */
  loadCategories(): void {
    this.loading = true;
    this.gridService.getAllCategories().subscribe({
      next: (categories) => {
        // Filtrer les catégories par défaut
        const defaultCategories = ['sport', 'esport', 'nintendo']; // Catégories par défaut rajouter si nécessaire
        this.categories = categories.filter(cat => !defaultCategories.includes(cat.toLowerCase()));
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.notificationService.showError('Impossible de charger les catégories', 'Erreur');
      }
    });
  }

  /**
   * Gère la création d'une nouvelle catégorie
   */
  addCategory(): void {
    if (!this.newCategory || this.newCategory.trim() === '') {
      this.notificationService.showWarning('Veuillez entrer un nom de catégorie', 'Catégorie invalide');
      return;
    }

    // Vérifier si la catégorie existe déjà
    if (this.categories.includes(this.newCategory)) {
      this.notificationService.showWarning('Cette catégorie existe déjà', 'Catégorie existante');
      return;
    }

    this.loading = true;
    this.gridService.createCategory(this.newCategory).subscribe({
      next: () => {
        // Ajouter la catégorie à la liste
        this.categories.push(this.newCategory);
        this.imageCategory = this.newCategory;
        this.newCategory = '';
        this.loading = false;
        this.notificationService.showSuccess('Catégorie créée avec succès', 'Nouvelle catégorie');
      },
      error: () => {
        this.loading = false;
      }
    });
  }

  /**
   * Ouvre le sélecteur de fichier
   */
  triggerFileInput() {
    if (this.fileInput) {
      this.fileInput.nativeElement.click();
    }
  }

  /**
   * Gère la sélection de fichier
   */
  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;

    if (input.files && input.files.length > 0) {
      this.selectedFile = input.files[0];

      // Générer un aperçu
      const reader = new FileReader();
      reader.onload = () => {
        this.previewUrl = reader.result;
      };
      reader.readAsDataURL(this.selectedFile);

      // Préremplir le nom si vide
      if (!this.imageName) {
        // Extraire le nom du fichier sans l'extension
        const fileName = this.selectedFile.name.split('.')[0];
        this.imageName = fileName;
      }
    }
  }

  /**
   * Vérifie si le formulaire est valide
   */
  isFormValid(): boolean {
    return !!this.selectedFile && !!this.imageName.trim();
  }

  /**
   * Télécharge l'image
   */
  uploadImage() {
    if (!this.isFormValid()) {
      this.notificationService.showWarning('Veuillez sélectionner un fichier et donner un nom à l\'image', 'Champs requis');
      return;
    }

    if (this.selectedFile) {
      this.gridService.uploadGridImage(this.selectedFile, this.imageName, this.imageCategory)
        .subscribe({
          next: (uploadedImage) => {
            if (!uploadedImage || !uploadedImage.imageUrl) {
              this.notificationService.showError('L\'image a été téléchargée mais la réponse du serveur est incorrecte', 'Erreur');
              return;
            }

            // Mettre à jour la catégorie de l'image téléchargée si c'est 'custom'
            if (uploadedImage.category === 'custom') {
              uploadedImage.category = 'personnalisées';
            }

            this.notificationService.showSuccess('Image téléchargée avec succès', 'Succès');
            this.resetForm();
            this.imageUploaded.emit(uploadedImage);
          },
          error: (error) => {
            let errorMessage = 'Erreur lors du téléchargement de l\'image';

            if (error.error && error.error.message) {
              errorMessage = error.error.message;
            }

            this.notificationService.showError(errorMessage);
          }
        });
    }
  }

  /**
   * Réinitialise le formulaire
   */
  resetForm() {
    this.imageName = '';
    this.selectedFile = null;
    this.previewUrl = null;

    // Réinitialiser le champ de fichier
    if (this.fileInput && this.fileInput.nativeElement) {
      this.fileInput.nativeElement.value = '';
    }
  }
} 