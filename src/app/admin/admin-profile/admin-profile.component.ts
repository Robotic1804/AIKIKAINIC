import { Component, inject, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { ActualizarPerfilDatos } from 'src/app/features/auth/models/auth.response.model';

import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from 'src/app/features/auth/services/auth.service';
import { ImageService } from '../../services/image.service';
import { NotificationService } from '../../services/notification.service';
import { Usuario } from 'src/app/features/auth/models/user.model';

@Component({
  selector: 'app-admin-profile',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './admin-profile.component.html',
  styleUrl: './admin-profile.component.css'
})
export class AdminProfileComponent implements OnInit {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private imageService = inject(ImageService);
  private notificationService = inject(NotificationService);

  usuario: Usuario | null = null;
  profileForm!: FormGroup;
  avatarPreview: string | null = null;
  private avatarPublicId: string | undefined;
  isUploadingAvatar = false;
  isSaving = false;

  ngOnInit(): void {
    this.usuario = this.authService.obtenerUsuarioActual();
    this.avatarPreview = this.usuario?.avatar?.url || null;
    this.avatarPublicId = this.usuario?.avatar?.publicId;

    this.profileForm = this.fb.group({
      name: [this.usuario?.name || '', [Validators.required, Validators.maxLength(100)]],
      email: [{ value: this.usuario?.email || '', disabled: true }],
      phone: [this.usuario?.phone || '', Validators.maxLength(30)],
      bio: [this.usuario?.bio || '', Validators.maxLength(500)],
    });
  }

  async onAvatarSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const file = input.files[0];

    // Validar tipo y tamaño
    if (!file.type.startsWith('image/')) {
      this.notificationService.error('Por favor selecciona una imagen válida');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      this.notificationService.error('La imagen no puede exceder 5MB');
      return;
    }

    this.isUploadingAvatar = true;

    try {
      const result = await this.imageService.uploadToCloudinary(file, 'avatars');
      this.avatarPreview = result.url;
      this.avatarPublicId = result.publicId;
      this.notificationService.success('Foto subida. Pulsa "Guardar Cambios" para aplicarla.');
    } catch (error) {
      this.notificationService.error('Error al subir el avatar');
      console.error('Upload error:', error);
    } finally {
      this.isUploadingAvatar = false;
    }
  }

  removeAvatar(): void {
    this.avatarPreview = null;
    this.avatarPublicId = undefined;
    this.notificationService.success('Foto quitada. Pulsa "Guardar Cambios" para aplicarlo.');
  }

  async saveProfile(): Promise<void> {
    if (this.profileForm.invalid) {
      this.notificationService.warning('Por favor completa todos los campos requeridos');
      return;
    }

    this.isSaving = true;

    try {
      // Solo campos editables: el email no se envía (no se puede cambiar)
      const { name, phone, bio } = this.profileForm.getRawValue();
      const datos: ActualizarPerfilDatos = {
        name,
        phone,
        bio,
        avatar: this.avatarPreview
          ? { url: this.avatarPreview, publicId: this.avatarPublicId }
          : null,
      };

      await firstValueFrom(this.authService.actualizarPerfil(datos));

      this.usuario = this.authService.obtenerUsuarioActual();
      this.notificationService.success('Perfil actualizado exitosamente');
    } catch (error: unknown) {
      const cuerpo = error instanceof HttpErrorResponse ? error.error : null;
      const errorMessage =
        (cuerpo && typeof cuerpo === 'object' && (cuerpo.mensaje ?? cuerpo.message)) ||
        'Error al actualizar el perfil';
      this.notificationService.error(errorMessage);
    } finally {
      this.isSaving = false;
    }
  }

  getInitials(): string {
    if (!this.usuario?.name) return '?';
    const names = this.usuario.name.split(' ');
    if (names.length === 1) return names[0][0].toUpperCase();
    return (names[0][0] + names[names.length - 1][0]).toUpperCase();
  }
}
