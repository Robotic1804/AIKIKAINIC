import {
  Directive,
  Input,
  TemplateRef,
  ViewContainerRef,
  OnInit,
  OnDestroy,
  inject,
} from '@angular/core';
import { Subscription } from 'rxjs';
import { AuthService } from '../services/auth.service';

@Directive({
  selector: '[appHasRole]',
  standalone: true,
})
export class HasRoleDirective implements OnInit, OnDestroy {
  @Input() appHasRole!: string | string[];
  private subscription?: Subscription;
  private templateRef = inject(TemplateRef<unknown>);
  private viewContainer = inject(ViewContainerRef);
  private authService = inject(AuthService);

  ngOnInit(): void {
    // Suscribirse a cambios en el usuario actual
    this.subscription = this.authService.usuarioActual$.subscribe((usuario) => {
      this.updateView(usuario);
    });
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
  }

  private hasView = false;

  private updateView(usuario: { role?: string } | null): void {
    const rolesPermitidos = Array.isArray(this.appHasRole)
      ? this.appHasRole
      : [this.appHasRole];

    const permitido = !!usuario?.role && rolesPermitidos.includes(usuario.role);

    if (permitido && !this.hasView) {
      this.viewContainer.createEmbeddedView(this.templateRef);
      this.hasView = true;
    } else if (!permitido && this.hasView) {
      this.viewContainer.clear();
      this.hasView = false;
    }
  }
}
