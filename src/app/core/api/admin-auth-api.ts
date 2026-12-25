import { Injectable, inject } from '@angular/core';
import {
  HttpClient,
  HttpContext,
  HttpContextToken,
  HttpErrorResponse,
  HttpInterceptorFn,
} from '@angular/common/http';
import { catchError, firstValueFrom, from, map, switchMap, throwError } from 'rxjs';
import { API_BASE_URL } from './api-base-url';
import { AdminSession, apiErrorCode, isApiUnavailableError } from '../session/admin-session';
import type {
  AdminRecoveryCodesResponse,
  AdminTotpRotatedResponse,
  AdminTotpSetupResponse,
  ChangePasswordRequestWritable,
} from './types.gen';

export const ADMIN_PROTECTED = new HttpContextToken(() => false);

export const adminAuthInterceptor: HttpInterceptorFn = (req, next) => {
  const base = inject(API_BASE_URL);
  if (!(req.url === base || req.url.startsWith(`${base}/`))) return next(req);
  if (!req.context.get(ADMIN_PROTECTED)) return next(req);

  const session = inject(AdminSession);
  const revision = session.revision();
  return from(
    (async () => {
      const token = await session.token();
      const csrf = ['GET', 'HEAD', 'OPTIONS'].includes(req.method) ? '' : await session.proof();
      if (revision !== session.revision()) throw new Error('SESSION_CHANGED');
      return {
        request: req.clone({
          withCredentials: true,
          setHeaders: {
            Authorization: `Bearer ${token}`,
            ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
          },
        }),
        revision,
      };
    })(),
  ).pipe(
    switchMap(({ request, revision: reqRevision }) =>
      next(request).pipe(
        map((event) => {
          if (reqRevision !== session.revision()) throw new Error('SESSION_CHANGED');
          return event;
        }),
      ),
    ),
    catchError((error: unknown) => {
      if (revision === session.revision()) {
        session.handleProtectedFailure(error);
      }
      return throwError(() => error);
    }),
  );
};

export function adminErrorMessage(
  error: unknown,
  fallback = 'No se pudo completar la operación.',
): string {
  if (error instanceof Error && error.message === 'LOCK_UNAVAILABLE') {
    return 'Tu navegador no admite coordinación segura de sesión entre pestañas.';
  }
  if (isApiUnavailableError(error)) {
    return 'API no disponible temporalmente. Tu sesión sigue intacta.';
  }
  if (!(error instanceof HttpErrorResponse)) return fallback;
  const code = apiErrorCode(error);
  const backendMessage = (error.error as { error?: { message?: string } } | null)?.error?.message;
  if (error.status === 429) return 'Demasiados intentos. Espera unos minutos.';
  if (error.status === 403 && code === 'ADMIN_REAUTH_REQUIRED') {
    return 'Confirma tu identidad reciente para continuar.';
  }
  if (error.status === 403 && code === 'CSRF_INVALID') {
    return 'La verificación de seguridad caducó. Reintenta.';
  }
  if (backendMessage) return backendMessage;
  if (error.status === 401) return 'No se pudo autenticar la solicitud.';
  if (error.status === 422) return 'Revisa los datos ingresados.';
  return fallback;
}

@Injectable({ providedIn: 'root' })
export class AdminAuthApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  private protectedOptions() {
    return {
      context: new HttpContext().set(ADMIN_PROTECTED, true),
      timeout: 15_000,
      cache: 'no-store' as const,
    };
  }

  changePassword(body: ChangePasswordRequestWritable): Promise<void> {
    return firstValueFrom(
      this.http.post<void>(
        `${this.base}/admin/auth/change-password`,
        body,
        this.protectedOptions(),
      ),
    );
  }

  startTotpSetup(): Promise<AdminTotpSetupResponse> {
    return firstValueFrom(
      this.http.post<AdminTotpSetupResponse>(
        `${this.base}/admin/auth/totp/setup/start`,
        {},
        this.protectedOptions(),
      ),
    );
  }

  confirmTotpSetup(code: string): Promise<AdminTotpRotatedResponse> {
    return firstValueFrom(
      this.http.post<AdminTotpRotatedResponse>(
        `${this.base}/admin/auth/totp/setup/confirm`,
        { code },
        this.protectedOptions(),
      ),
    );
  }

  cancelTotpSetup(): Promise<void> {
    return firstValueFrom(
      this.http.post<void>(
        `${this.base}/admin/auth/totp/setup/cancel`,
        {},
        this.protectedOptions(),
      ),
    );
  }

  regenerateRecoveryCodes(): Promise<AdminRecoveryCodesResponse> {
    return firstValueFrom(
      this.http.post<AdminRecoveryCodesResponse>(
        `${this.base}/admin/auth/recovery-codes/regenerate`,
        {},
        this.protectedOptions(),
      ),
    );
  }
}
