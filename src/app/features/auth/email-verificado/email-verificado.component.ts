import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { NotificationService } from '../../../services/notification.service';
import { ModalService } from '../../../services/modal.service';

@Component({
  selector: 'app-email-verificado',
  templateUrl: './email-verificado.component.html',
  styleUrls: ['./email-verificado.component.css'],
})
export class EmailVerificadoComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private authService = inject(AuthService);
  private notificationService = inject(NotificationService);
  private modalService = inject(ModalService);

  mensaje = signal('Verificando tu email...');
  cargando = signal(true);
  exito = signal(false);

  ngOnInit(): void {
    const codigo = this.route.snapshot.queryParamMap.get('codigo');

    // Quita el código de la URL (historial / capturas de pantalla)
    this.router.navigate([], { queryParams: {}, replaceUrl: true });

    if (!codigo) {
      this.fallar('El enlace no es válido. Inicia sesión manualmente.');
      return;
    }

    this.authService.canjearCodigoVerificacion(codigo).subscribe({
      next: (sesion) => {
        this.exito.set(true);
        this.cargando.set(false);
        this.mensaje.set(
          `¡Email verificado, ${sesion.usuario.name}! Iniciando sesión...`
        );
        this.notificationService.success('¡Bienvenido a Aikikainic!');
        setTimeout(() => this.router.navigate(['/']), 2000);
      },
      error: () =>
        this.fallar(
          'Tu email ya está verificado, pero el enlace de inicio de sesión expiró. Inicia sesión manualmente.'
        ),
    });
  }

  private fallar(mensaje: string): void {
    this.exito.set(false);
    this.cargando.set(false);
    this.mensaje.set(mensaje);
    setTimeout(() => {
      this.router.navigate(['/']);
      this.modalService.abrirLoginModal();
    }, 3000);
  }
}
