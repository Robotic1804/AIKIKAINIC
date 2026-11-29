import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { AuthService } from 'src/app/features/auth/services/auth.service';
import { AdminProfileComponent } from '../admin-profile/admin-profile.component';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, AdminProfileComponent],
  templateUrl: './admin-dashboard.component.html',
})
export class AdminDashboardComponent {
  private authService = inject(AuthService);
  private router = inject(Router);

  usuario = this.authService.obtenerUsuarioActual();
  activeSection: 'dashboard' | 'profile' | 'schedule' = 'dashboard';
  isSidebarOpen = false;

  constructor() {
    // Redirección de seguridad (por si acceden directamente sin guard)
    if (!this.authService.esAdmin()) {
      this.router.navigate(['/dashboard']);
    }

    // Suscribirse a cambios en el usuario para actualizar la UI en tiempo real
    this.authService.usuarioActual$.subscribe(usuario => {
      this.usuario = usuario;
    });
  }

  toggleSidebar(): void {
    this.isSidebarOpen = !this.isSidebarOpen;
  }

  closeSidebar(): void {
    this.isSidebarOpen = false;
  }

  getInitials(): string {
    if (!this.usuario?.name) return '?';
    const names = this.usuario.name.split(' ');
    if (names.length === 1) return names[0][0].toUpperCase();
    return (names[0][0] + names[names.length - 1][0]).toUpperCase();
  }

  openProfileModal(): void {
    this.activeSection = 'profile';
  }

  irAGestionUsuarios(): void {
    this.router.navigate(['/webmaster/admins']);
  }

  cerrarSesion(): void {
    if (confirm('¿Estás seguro de que deseas cerrar sesión?')) {
      this.authService.cerrarSesion();
      this.router.navigate(['/login']);
    }
  }
}
