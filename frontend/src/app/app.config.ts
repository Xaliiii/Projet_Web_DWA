/**
 * Configuration de l'application
 * Contient les paramètres de configuration globale pour l'application
 */
import { ApplicationConfig, importProvidersFrom } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideAnimations } from '@angular/platform-browser/animations';
import { ToastrModule } from 'ngx-toastr';
import { GridEditorService } from './services/grid-editor/grid-editor.service';
import { DragDropService } from './services/grid-editor/drag-drop.service';
import { provideIcons } from '@ng-icons/core';
import { 
  heroUserCircle, 
  heroEllipsisHorizontalCircle, 
  heroUserPlus, 
  heroUsers, 
  heroArrowRightOnRectangle, 
  heroCodeBracketSquare, 
  heroArrowUturnLeft 
} from '@ng-icons/heroicons/outline';

import { routes } from './app.routes';

/**
 * Objet de configuration de l'application
 * Fournit les providers nécessaires pour l'application
 */
export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideHttpClient(),
    provideAnimations(),
    GridEditorService,
    DragDropService,
    // Configuration des icônes pour toute l'application
    provideIcons({
      heroUserCircle, 
      heroEllipsisHorizontalCircle, 
      heroUserPlus, 
      heroUsers, 
      heroArrowRightOnRectangle, 
      heroCodeBracketSquare, 
      heroArrowUturnLeft 
    }),
    importProvidersFrom(
      ToastrModule.forRoot({
        timeOut: 5000,
        positionClass: 'toast-top-center',
        preventDuplicates: false,
        progressBar: true,
        closeButton: true,
        tapToDismiss: true,
        newestOnTop: true,
        maxOpened: 3,
        autoDismiss: true,
        titleClass: 'toast-title',
        messageClass: 'toast-message',
        toastClass: 'ngx-toastr',
        iconClasses: {
          error: 'toast-error',
          info: 'toast-info',
          success: 'toast-success',
          warning: 'toast-warning'
        }
      })
    )
  ]
};
