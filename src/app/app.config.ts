import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideIonicAngular } from '@ionic/angular/provide';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { adminAuthInterceptor } from './core/api/admin-auth-api';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideIonicAngular(),
    provideHttpClient(withInterceptors([adminAuthInterceptor])),
    provideRouter(routes),
  ],
};
