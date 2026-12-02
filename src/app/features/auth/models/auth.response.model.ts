import { Usuario } from './user.model';

export interface RespuestaAuth {
  mensaje: string;
  token: string;
  usuario?: Usuario;
  admin?: Usuario;
  refreshToken?: string;
}

export interface CrearAdminResponse {
  mensaje: string;
  admin?: Usuario;
}

export interface ListaAdminsResponse {
  admins: Usuario[];
  total: number;
  limitAlcanzado: boolean;
}

/** Respuesta de /auth/refresh-token y /auth/canjear-codigo */
export interface RespuestaSesion {
  mensaje?: string;
  token: string;
  refreshToken: string;
  usuario: Usuario;
}

/** Cuerpo de PATCH /auth/perfil. `avatar: null` quita la foto. */
export interface ActualizarPerfilDatos {
  name?: string;
  phone?: string;
  bio?: string;
  avatar?: { url: string; publicId?: string } | null;
  password?: string;
  currentPassword?: string;
}

/** Respuesta de PATCH /auth/perfil (token/refreshToken solo si cambió la contraseña) */
export interface RespuestaActualizarPerfil {
  mensaje: string;
  usuario: Omit<Usuario, 'avatar'> & {
    avatar?: { url: string; publicId?: string } | null;
  };
  token?: string;
  refreshToken?: string;
}
