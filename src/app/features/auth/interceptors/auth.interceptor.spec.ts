import { TestBed } from '@angular/core/testing';
import {
  HttpClient,
  HttpErrorResponse,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { of, throwError } from 'rxjs';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from '../services/auth.service';
import { environment } from '../../../../environments/environment';

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let auth: jasmine.SpyObj<AuthService>;

  const apiUrl = `${environment.apiUrl}/test`;

  beforeEach(() => {
    auth = jasmine.createSpyObj<AuthService>('AuthService', [
      'obtenerToken',
      'refrescarToken',
      'tieneRefreshToken',
      'expirarSesion',
    ]);
    auth.obtenerToken.and.returnValue('old-token');
    auth.tieneRefreshToken.and.returnValue(true);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: auth },
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('adds the bearer token to API requests', () => {
    http.get(apiUrl).subscribe();
    const req = httpMock.expectOne(apiUrl);
    expect(req.request.headers.get('Authorization')).toBe('Bearer old-token');
    req.flush({});
  });

  it('does NOT send the token to third-party domains', () => {
    const externo = 'https://api.cloudinary.com/v1_1/demo/upload';
    http.get(externo).subscribe();
    const req = httpMock.expectOne(externo);
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({});
  });

  it('refreshes once on 401 and retries with the new token', () => {
    auth.refrescarToken.and.returnValue(of('new-token'));
    let respuesta: unknown;

    http.get(apiUrl).subscribe((r) => (respuesta = r));

    httpMock
      .expectOne(apiUrl)
      .flush({}, { status: 401, statusText: 'Unauthorized' });

    const retry = httpMock.expectOne(apiUrl);
    expect(retry.request.headers.get('Authorization')).toBe('Bearer new-token');
    retry.flush({ ok: true });

    expect(auth.refrescarToken).toHaveBeenCalledTimes(1);
    expect(respuesta).toEqual({ ok: true });
    expect(auth.expirarSesion).not.toHaveBeenCalled();
  });

  it('expires the session when the refresh fails', () => {
    auth.refrescarToken.and.returnValue(throwError(() => new Error('fail')));
    let status = 0;

    http.get(apiUrl).subscribe({
      error: (e: HttpErrorResponse) => (status = e.status),
    });

    httpMock
      .expectOne(apiUrl)
      .flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(auth.expirarSesion).toHaveBeenCalled();
    expect(status).toBe(401);
  });

  it('does not expire the session if the retried request fails', () => {
    auth.refrescarToken.and.returnValue(of('new-token'));

    http.get(apiUrl).subscribe({ error: () => undefined });

    httpMock
      .expectOne(apiUrl)
      .flush({}, { status: 401, statusText: 'Unauthorized' });
    httpMock
      .expectOne(apiUrl)
      .flush({}, { status: 500, statusText: 'Server Error' });

    expect(auth.expirarSesion).not.toHaveBeenCalled();
  });

  it('expires the session without refreshing when there is no refresh token', () => {
    auth.tieneRefreshToken.and.returnValue(false);

    http.get(apiUrl).subscribe({ error: () => undefined });
    httpMock
      .expectOne(apiUrl)
      .flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(auth.refrescarToken).not.toHaveBeenCalled();
    expect(auth.expirarSesion).toHaveBeenCalled();
  });

  it('passes through non-401 errors untouched', () => {
    let status = 0;
    http.get(apiUrl).subscribe({
      error: (e: HttpErrorResponse) => (status = e.status),
    });
    httpMock
      .expectOne(apiUrl)
      .flush({}, { status: 403, statusText: 'Forbidden' });

    expect(status).toBe(403);
    expect(auth.refrescarToken).not.toHaveBeenCalled();
  });
});
