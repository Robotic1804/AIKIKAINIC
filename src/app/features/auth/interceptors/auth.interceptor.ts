// src/app/features/auth/interceptors/auth.interceptor.ts
import { inject } from '@angular/core';
import {
  HttpErrorResponse,
  HttpInterceptorFn,
  HttpRequest,
} from '@angular/common/http';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService, SKIP_AUTH } from '../services/auth.service';
import { environment } from '../../../../environments/environment';

const conToken = <T>(req: HttpRequest<T>, token: string | null) =>
  token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

/**
 * - Agrega el access token SOLO a peticiones hacia nuestra API (nunca a
 *   terceros como Cloudinary).
 * - Ante un 401, refresca el token una sola vez (compartido entre peticiones
 *   simultáneas) y reintenta. Si el refresh falla, cierra la sesión avisando.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.apiUrl) || req.context.get(SKIP_AUTH)) {
    return next(req);
  }

  const authService = inject(AuthService);
  const token = authService.obtenerToken();

  return next(conToken(req, token)).pipe(
    catchError((error: unknown) => {
      const esTokenExpirado =
        error instanceof HttpErrorResponse && error.status === 401 && !!token;

      if (!esTokenExpirado) {
        return throwError(() => error);
      }

      if (!authService.tieneRefreshToken()) {
        authService.expirarSesion();
        return throwError(() => error);
      }

      return authService.refrescarToken().pipe(
        catchError(() => {
          authService.expirarSesion();
          return throwError(() => error);
        }),
        switchMap((nuevoToken) => next(conToken(req, nuevoToken)))
      );
    })
  );
};
