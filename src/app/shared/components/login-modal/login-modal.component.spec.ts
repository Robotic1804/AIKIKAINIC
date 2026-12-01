import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { LoginModalComponent } from './login-modal.component';

describe('LoginModalComponent', () => {
  let component: LoginModalComponent;
  let fixture: ComponentFixture<LoginModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LoginModalComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(LoginModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('extraerMensajeError', () => {
    const extraer = (error: unknown): string =>
      component['extraerMensajeError'](error);

    it('shows the backend `mensaje` field', () => {
      const error = new HttpErrorResponse({
        status: 400,
        error: { mensaje: 'Este email ya está registrado' },
      });
      expect(extraer(error)).toBe('Este email ya está registrado');
    });

    it('falls back to the backend `message` field', () => {
      const error = new HttpErrorResponse({
        status: 400,
        error: { message: 'Fecha de cumpleaños inválida' },
      });
      expect(extraer(error)).toBe('Fecha de cumpleaños inválida');
    });

    it('shows plain-text bodies (rate limiter)', () => {
      const error = new HttpErrorResponse({
        status: 429,
        error: 'Demasiados intentos. Espera 15 minutos.',
      });
      expect(extraer(error)).toBe('Demasiados intentos. Espera 15 minutos.');
    });

    it('explains connection failures', () => {
      const error = new HttpErrorResponse({ status: 0 });
      expect(extraer(error)).toContain('No se pudo conectar');
    });

    it('uses a generic message for 5xx without body', () => {
      const error = new HttpErrorResponse({ status: 500, error: null });
      expect(extraer(error)).toBe('Error del servidor. Inténtalo más tarde.');
    });
  });
});
