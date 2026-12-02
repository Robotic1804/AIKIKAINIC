// src/app/features/auth/services/auth.service.ts
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpContext, HttpContextToken } from '@angular/common/http';
import { Observable, BehaviorSubject, throwError } from 'rxjs';
import { tap, map, finalize, shareReplay } from 'rxjs/operators';
import { Router } from '@angular/router';
import {
  Usuario,
  UserRole,
  PerfilResponse,
  UsuarioLista,
  CrearAdminResponse,
} from '../models/user.model';
import {
  ActualizarPerfilDatos,
  RespuestaActualizarPerfil,
  RespuestaAuth,
  RespuestaSesion,
} from '../models/auth.response.model';
import { LoginCredenciales } from '../models/login.request.model';
import { RegistroCredenciales } from '../models/register-request-model';
import {
  RespuestaReenvio,
  RespuestaSolicitudReset,
  RespuestaVerificacionToken,
  RespuestaResetPassword,
  SolicitudResetPassword,
  DatosResetPassword,
  VerificacionConLoginResponse,
} from '../models/email.model';
import { environment } from '../../../../environments/environment';
import { ModalService } from '../../../services/modal.service';
import { NotificationService } from '../../../services/notification.service';

/**
 * Marca una petición para que el interceptor NO le agregue token ni intente
 * refrescar (login, refresh, logout…).
 */
export const SKIP_AUTH = new HttpContextToken<boolean>(() => false);
const sinAuth = () => ({ context: new HttpContext().set(SKIP_AUTH, true) });

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly API_URL = `${environment.apiUrl}/auth`;
  private readonly ADMIN_URL = `${environment.apiUrl}/admin`;
  private readonly TOKEN_KEY = 'auth_token';
  private readonly USER_KEY = 'user_data';
  private readonly REFRESH_TOKEN_KEY = 'refresh_token';

  private http = inject(HttpClient);
  private router = inject(Router);
  private modalService = inject(ModalService);
  private notificationService = inject(NotificationService);

  // Se restaura de forma SÍNCRONA para que los guards funcionen al recargar
  private usuarioActual = new BehaviorSubject<Usuario | null>(
    this.restaurarUsuario()
  );
  public usuarioActual$ = this.usuarioActual.asObservable();

  private cargando = new BehaviorSubject<boolean>(false);
  public cargando$ = this.cargando.asObservable();

  /** Refresh en curso, compartido por todas las peticiones que reciban 401 */
  private refresh$: Observable<string> | null = null;

  constructor() {
    // Si se cierra sesión en otra pestaña, reflejarlo aquí
    window.addEventListener('storage', (event) => {
      if (event.key === this.TOKEN_KEY && event.newValue === null) {
        this.usuarioActual.next(null);
      }
    });
  }

  /**
   * Valida en segundo plano la sesión restaurada (se llama desde
   * provideAppInitializer). Si el access token expiró, el interceptor lo
   * refresca; si la sesión ya no es válida, se limpia.
   */
  validarSesionGuardada(): void {
    if (!this.usuarioActual.value) return;
    this.obtenerPerfil().subscribe({ error: () => undefined });
  }

  // ==========================================
  // LOGIN / REGISTRO / SESIÓN
  // ==========================================

  registrar(datos: RegistroCredenciales): Observable<RespuestaAuth> {
    return this.conCargando(
      this.http
        .post<RespuestaAuth>(`${this.API_URL}/registro`, datos, sinAuth())
        .pipe(tap((r) => this.guardarSesionSiCompleta(r)))
    );
  }

  login(credenciales: LoginCredenciales): Observable<RespuestaAuth> {
    return this.conCargando(
      this.http
        .post<RespuestaAuth>(`${this.API_URL}/login`, credenciales, sinAuth())
        .pipe(tap((r) => this.guardarSesionSiCompleta(r)))
    );
  }

  /**
   * Canjea el código de un solo uso que el backend envía tras verificar el
   * email por una sesión completa (access + refresh token).
   */
  canjearCodigoVerificacion(codigo: string): Observable<RespuestaSesion> {
    return this.conCargando(
      this.http
        .post<RespuestaSesion>(
          `${this.API_URL}/canjear-codigo`,
          { codigo },
          sinAuth()
        )
        .pipe(tap((r) => this.guardarSesion(r)))
    );
  }

  /** Cierre de sesión voluntario: revoca el refresh token en el servidor. */
  cerrarSesion(): void {
    const refreshToken = localStorage.getItem(this.REFRESH_TOKEN_KEY);
    if (refreshToken) {
      this.http
        .post(`${this.API_URL}/logout`, { refreshToken }, sinAuth())
        .subscribe({ error: () => undefined });
    }
    this.limpiarSesion();
    this.router.navigate(['/']);
  }

  /** La sesión caducó o fue revocada: avisar y pedir login de nuevo. */
  expirarSesion(): void {
    if (!this.usuarioActual.value && !this.obtenerToken()) return;
    this.limpiarSesion();
    this.notificationService.warning(
      'Tu sesión expiró. Inicia sesión de nuevo.'
    );
    this.router.navigate(['/']);
    this.modalService.abrirLoginModal();
  }

  /**
   * Obtiene un access token nuevo. Si varias peticiones lo piden a la vez,
   * todas comparten la misma llamada al servidor.
   */
  refrescarToken(): Observable<string> {
    if (this.refresh$) return this.refresh$;

    const refreshToken = localStorage.getItem(this.REFRESH_TOKEN_KEY);
    if (!refreshToken) {
      return throwError(() => new Error('No hay refresh token'));
    }

    this.refresh$ = this.http
      .post<RespuestaSesion>(
        `${this.API_URL}/refresh-token`,
        { refreshToken },
        sinAuth()
      )
      .pipe(
        tap((r) => this.guardarSesion(r)),
        map((r) => r.token),
        finalize(() => (this.refresh$ = null)),
        shareReplay(1)
      );

    return this.refresh$;
  }

  tieneRefreshToken(): boolean {
    return !!localStorage.getItem(this.REFRESH_TOKEN_KEY);
  }

  // ==========================================
  // EMAIL Y CONTRASEÑA
  // ==========================================

  verificarEmail(token: string): Observable<VerificacionConLoginResponse> {
    return this.conCargando(
      this.http
        .get<VerificacionConLoginResponse>(
          `${this.API_URL}/verificar-email/${token}`,
          sinAuth()
        )
        .pipe(tap((r) => this.guardarSesionSiCompleta(r)))
    );
  }

  reenviarVerificacion(email: string): Observable<RespuestaReenvio> {
    return this.conCargando(
      this.http.post<RespuestaReenvio>(
        `${this.API_URL}/reenviar-verificacion`,
        { email },
        sinAuth()
      )
    );
  }

  solicitarResetPassword(
    datos: SolicitudResetPassword
  ): Observable<RespuestaSolicitudReset> {
    return this.conCargando(
      this.http.post<RespuestaSolicitudReset>(
        `${this.API_URL}/solicitar-reset-password`,
        datos,
        sinAuth()
      )
    );
  }

  verificarTokenReset(token: string): Observable<RespuestaVerificacionToken> {
    return this.conCargando(
      this.http.get<RespuestaVerificacionToken>(
        `${this.API_URL}/verificar-token-reset/${token}`,
        sinAuth()
      )
    );
  }

  resetPassword(
    token: string,
    datos: DatosResetPassword
  ): Observable<RespuestaResetPassword> {
    return this.conCargando(
      this.http.post<RespuestaResetPassword>(
        `${this.API_URL}/reset-password/${token}`,
        datos,
        sinAuth()
      )
    );
  }

  // ==========================================
  // PERFIL
  // ==========================================

  obtenerPerfil(): Observable<PerfilResponse> {
    return this.http.get<PerfilResponse>(`${this.API_URL}/perfil`).pipe(
      tap((perfil) => {
        const actual = this.usuarioActual.value;
        if (!actual) return;

        this.actualizarUsuario({
          ...actual,
          id: perfil._id,
          name: perfil.name,
          email: perfil.email,
          role: perfil.role,
        });
      })
    );
  }

  /**
   * Actualiza el perfil (PATCH /auth/perfil). El email no se puede cambiar;
   * cambiar la contraseña exige `currentPassword` y el backend devuelve una
   * sesión nueva (las demás se cierran).
   */
  actualizarPerfil(
    datos: ActualizarPerfilDatos
  ): Observable<RespuestaActualizarPerfil> {
    return this.http
      .patch<RespuestaActualizarPerfil>(`${this.API_URL}/perfil`, datos)
      .pipe(
        tap((respuesta) => {
          if (respuesta.token) {
            localStorage.setItem(this.TOKEN_KEY, respuesta.token);
          }
          if (respuesta.refreshToken) {
            localStorage.setItem(this.REFRESH_TOKEN_KEY, respuesta.refreshToken);
          }

          const actual = this.usuarioActual.value;
          if (!actual) return;

          this.actualizarUsuario({
            ...actual,
            name: respuesta.usuario.name,
            phone: respuesta.usuario.phone,
            bio: respuesta.usuario.bio,
            avatar: respuesta.usuario.avatar ?? undefined,
          });
        })
      );
  }

  // ==========================================
  // ADMINISTRACIÓN
  // ==========================================

  crearUsuarioAdmin(datos: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
  }): Observable<CrearAdminResponse> {
    return this.http.post<CrearAdminResponse>(`${this.ADMIN_URL}/users`, datos);
  }

  obtenerUsuarios(): Observable<{ usuarios: UsuarioLista[] }> {
    return this.http.get<{ usuarios: UsuarioLista[] }>(
      `${this.ADMIN_URL}/users`
    );
  }

  // ==========================================
  // ESTADO
  // ==========================================

  estaAutenticado(): boolean {
    return !!this.obtenerToken() && !!this.usuarioActual.value;
  }

  esAdmin(): boolean {
    const role = this.usuarioActual.value?.role;
    return role === 'admin' || role === 'webmaster';
  }

  esWebmaster(): boolean {
    return this.usuarioActual.value?.role === 'webmaster';
  }

  obtenerUsuarioActual(): Usuario | null {
    return this.usuarioActual.value;
  }

  obtenerToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  /** @deprecated Usa canjearCodigoVerificacion(). Se mantiene por compatibilidad. */
  guardarSesionDesdeVerificacion(token: string, usuario: Usuario): void {
    localStorage.setItem(this.TOKEN_KEY, token);
    this.actualizarUsuario(usuario);
  }

  actualizarToken(token: string): void {
    localStorage.setItem(this.TOKEN_KEY, token);
  }

  // ==========================================
  // PRIVADOS
  // ==========================================

  private conCargando<T>(obs: Observable<T>): Observable<T> {
    this.cargando.next(true);
    return obs.pipe(finalize(() => this.cargando.next(false)));
  }

  private guardarSesionSiCompleta(r: {
    token?: string;
    refreshToken?: string;
    usuario?: Usuario;
  }): void {
    if (r.token && r.usuario) {
      this.guardarSesion({
        token: r.token,
        refreshToken: r.refreshToken,
        usuario: r.usuario,
      });
    }
  }

  private guardarSesion(sesion: {
    token: string;
    refreshToken?: string;
    usuario: Usuario;
  }): void {
    localStorage.setItem(this.TOKEN_KEY, sesion.token);
    if (sesion.refreshToken) {
      localStorage.setItem(this.REFRESH_TOKEN_KEY, sesion.refreshToken);
    }
    // Conserva datos locales (avatar, bio…) si es el mismo usuario
    const actual = this.usuarioActual.value;
    this.actualizarUsuario(
      actual && actual.id === sesion.usuario.id
        ? { ...actual, ...sesion.usuario }
        : sesion.usuario
    );
  }

  private actualizarUsuario(usuario: Usuario): void {
    localStorage.setItem(this.USER_KEY, JSON.stringify(usuario));
    this.usuarioActual.next(usuario);
  }

  private limpiarSesion(): void {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
    localStorage.removeItem(this.REFRESH_TOKEN_KEY);
    this.refresh$ = null;
    this.usuarioActual.next(null);
  }

  private restaurarUsuario(): Usuario | null {
    if (!localStorage.getItem(this.TOKEN_KEY)) return null;

    const userData = localStorage.getItem(this.USER_KEY);
    if (!userData) return null;

    try {
      const parsed = JSON.parse(userData);
      if (
        typeof parsed === 'object' &&
        parsed !== null &&
        parsed.id &&
        parsed.email &&
        parsed.role
      ) {
        return parsed as Usuario;
      }
    } catch {
      return null;
    }
    return null;
  }
}
