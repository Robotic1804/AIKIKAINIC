import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from 'src/app/features/auth/services/auth.service';
import { ImageService } from '../../services/image.service';
import { NotificationService } from '../../services/notification.service';
import { Usuario } from 'src/app/features/auth/models/user.model';

@Component({
  selector: 'app-admin-profile',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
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
  isUploadingAvatar = false;
  isSaving = false;

  ngOnInit(): void {
    this.usuario = this.authService.obtenerUsuarioActual();
    this.avatarPreview = this.usuario?.avatar?.url || null;

    this.profileForm = this.fb.group({
      name: [this.usuario?.name || '', Validators.required],
      email: [{ value: this.usuario?.email || '', disabled: true }],
      phone: [this.usuario?.phone || ''],
      bio: [this.usuario?.bio || ''],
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
      this.notificationService.success('Avatar actualizado exitosamente');
    } catch (error) {
      this.notificationService.error('Error al subir el avatar');
      console.error('Upload error:', error);
    } finally {
      this.isUploadingAvatar = false;
    }
  }

  removeAvatar(): void {
    this.avatarPreview = null;
    this.notificationService.success('Avatar removido');
  }

  async saveProfile(): Promise<void> {
    if (this.profileForm.invalid) {
      this.notificationService.warning('Por favor completa todos los campos requeridos');
      return;
    }

    this.isSaving = true;

    try {
      const updatedData = {
        ...this.profileForm.getRawValue(),
        avatar: this.avatarPreview ? {
          url: this.avatarPreview,
          publicId: 'temp'
        } : undefined
      };

      // Actualizar el perfil en el backend
      await this.authService.actualizarPerfil(updatedData).toPromise();

      // Actualizar el usuario local
      this.usuario = this.authService.obtenerUsuarioActual();

      this.notificationService.success('Perfil actualizado exitosamente');
    } catch (error: any) {
      const errorMessage = error?.error?.message || 'Error al actualizar el perfil';
      this.notificationService.error(errorMessage);
      console.error('Save error:', error);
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
