// app.config.ts
import { ApplicationConfig, inject, provideAppInitializer } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { authInterceptor } from './app/features/auth/interceptors/auth.interceptor';
import { AuthService } from './app/features/auth/services/auth.service';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideHttpClient(withInterceptors([authInterceptor])),
    // Valida la sesión restaurada en segundo plano (no bloquea el arranque)
    provideAppInitializer(() => inject(AuthService).validarSesionGuardada()),
  ],
};
