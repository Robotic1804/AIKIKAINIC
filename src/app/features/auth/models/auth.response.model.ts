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
