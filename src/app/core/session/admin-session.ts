import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpBackend, HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '../api/api-base-url';
import type {
  AdminBrowserSession,
  AdminChallengeResponse,
  AdminReauthResponse,
  AdminSessionView,
  CsrfContext,
  Health,
  LoginRequestWritable,
} from '../api/types.gen';

export type AdminSessionState =
  'unknown' | 'unauthenticated' | 'mfa_required' | 'authenticated' | 'unavailable';

export type RefreshFailureKind = 'none' | 'rollback_confirmed' | 'ambiguous';

export interface ReauthRequestState {
  readonly open: boolean;
  readonly reason: string;
}

export function isApiUnavailableError(error: unknown): boolean {
  if (error instanceof HttpErrorResponse) {
    return (
      error.status === 0 || error.status === 502 || error.status === 503 || error.status === 504
    );
  }
  return (
    error instanceof Error && (error.name === 'TimeoutError' || error.message === 'API_UNAVAILABLE')
  );
}

export function isConfirmedRollback503(error: unknown): boolean {
  if (!(error instanceof HttpErrorResponse) || error.status !== 503) return false;
  const details = (
    error.error as { error?: { details?: { rollbackConfirmed?: boolean }[] } } | null
  )?.error?.details;
  return Boolean(details?.some((item) => item?.rollbackConfirmed === true));
}

export function apiErrorCode(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) return '';
  return (error.error as { error?: { code?: string } } | null)?.error?.code ?? '';
}

@Injectable({ providedIn: 'root' })
export class AdminSession {
  private readonly http = new HttpClient(inject(HttpBackend));
  private readonly base = inject(API_BASE_URL);
  private readonly router = inject(Router);

  private accessToken = '';
  private accessExpiresAtMs = 0;
  private csrf: CsrfContext | undefined;
  private csrfFlight: Promise<string> | undefined;
  private refreshFlight: Promise<string> | undefined;
  private version = 0;
  private readonly versionSignal = signal(0);
  private readonly channel =
    typeof BroadcastChannel === 'undefined'
      ? undefined
      : new BroadcastChannel('fcmatch-admin-session');
  private pendingReauthResolve: ((ok: boolean) => void) | undefined;

  readonly state = signal<AdminSessionState>('unknown');
  readonly refreshFailure = signal<RefreshFailureKind>('none');
  readonly unavailabilityMessage = signal('');
  readonly session = signal<AdminSessionView | undefined>(undefined);
  readonly challengeExpiresAt = signal('');
  readonly notice = signal('');
  readonly returnUrl = signal('/inicio');
  readonly reauthDialog = signal<ReauthRequestState>({ open: false, reason: '' });

  readonly authenticated = computed(() => this.state() === 'authenticated');
  readonly hasRecentAuth = computed(() => {
    const recent = this.session()?.recentAuthExpiresAt;
    if (!recent) return false;
    return Date.parse(recent) > Date.now() + 5000;
  });

  constructor() {
    if (this.channel) {
      this.channel.onmessage = (event: MessageEvent<unknown>) => {
        if (event.data === 'closed') {
          this.clearToUnauthenticated(true, 'Tu sesión administrativa se cerró en otra pestaña.');
        } else if (event.data === 'changed') {
          // Another tab established a fresh session on the shared single family: re-sync memory cleanly.
          this.accessToken = '';
          this.accessExpiresAtMs = 0;
          this.csrf = undefined;
          this.refreshFailure.set('none');
          this.version++;
          this.versionSignal.set(this.version);
          if (this.state() === 'authenticated') {
            void this.ensureAuthenticated();
          }
        }
      };
    }
  }

  revision(): number {
    this.versionSignal();
    return this.version;
  }

  forgetProof() {
    this.csrf = undefined;
  }

  private lock<T>(work: () => Promise<T>): Promise<T> {
    return typeof navigator !== 'undefined' && navigator.locks
      ? navigator.locks.request('fcmatch-admin-session', work)
      : work();
  }

  private hasValidAccessInMemory(): boolean {
    return Boolean(this.accessToken && this.accessExpiresAtMs > Date.now() + 15_000);
  }

  private applyGrant(grant: AdminBrowserSession) {
    this.accessToken = grant.accessToken;
    const effective = Math.min(
      Date.now() + grant.expiresIn * 1000,
      Date.parse(grant.sessionExpiresAt),
      Date.parse(grant.idleExpiresAt),
    );
    this.accessExpiresAtMs = effective;
    this.csrf = {
      csrfToken: grant.csrfToken,
      csrfExpiresAt: grant.csrfExpiresAt,
    };
    this.refreshFailure.set('none');
    this.unavailabilityMessage.set('');
    this.challengeExpiresAt.set('');
    this.state.set('authenticated');
    return this.accessToken;
  }

  async proof(force = false): Promise<string> {
    if (!force && this.csrf && Date.parse(this.csrf.csrfExpiresAt) > Date.now() + 5000) {
      return this.csrf.csrfToken;
    }
    if (this.csrfFlight) return this.csrfFlight;
    const version = this.version;
    this.csrfFlight = firstValueFrom(
      this.http.get<CsrfContext>(`${this.base}/admin/auth/csrf`, {
        withCredentials: true,
        timeout: 15_000,
        cache: 'no-store',
      }),
    )
      .then((value) => {
        if (version !== this.version) throw new Error('SESSION_CHANGED');
        this.csrf = value;
        return value.csrfToken;
      })
      .finally(() => {
        this.csrfFlight = undefined;
      });
    return this.csrfFlight;
  }

  async loadSessionView(accessOverride?: string): Promise<AdminSessionView> {
    const token = accessOverride ?? this.accessToken;
    if (!token) throw new Error('LOGIN_REQUIRED');
    const view = await firstValueFrom(
      this.http.get<AdminSessionView>(`${this.base}/admin/auth/session`, {
        withCredentials: true,
        headers: { Authorization: `Bearer ${token}` },
        timeout: 15_000,
        cache: 'no-store',
      }),
    );
    this.session.set(view);
    this.state.set('authenticated');
    this.refreshFailure.set('none');
    this.unavailabilityMessage.set('');
    return view;
  }

  async token(): Promise<string> {
    if (this.hasValidAccessInMemory()) return this.accessToken;
    if (this.refreshFailure() === 'ambiguous') {
      throw new Error('API_UNAVAILABLE');
    }
    if (this.refreshFlight) return this.refreshFlight;

    const version = this.version;
    this.refreshFlight = this.lock(async () => {
      if (this.hasValidAccessInMemory()) return this.accessToken;
      if (version !== this.version) throw new Error('SESSION_CHANGED');

      let csrfProof: string;
      try {
        csrfProof = await this.proof(true);
      } catch (error) {
        if (isApiUnavailableError(error)) {
          // /refresh was never sent: safe rollback_confirmed unavailability.
          this.markUnavailable(
            'rollback_confirmed',
            'No se pudo contactar con la API administrativa. Tu sesión no ha sido revocada; reintenta en unos instantes.',
          );
          throw new Error('API_UNAVAILABLE', { cause: error });
        }
        throw error;
      }

      try {
        const grant = await firstValueFrom(
          this.http.post<AdminBrowserSession>(
            `${this.base}/admin/auth/refresh`,
            {},
            {
              withCredentials: true,
              headers: { 'X-CSRF-Token': csrfProof },
              timeout: 15_000,
            },
          ),
        );
        if (version !== this.version) throw new Error('SESSION_CHANGED');
        return this.applyGrant(grant);
      } catch (error) {
        if (version !== this.version) throw error;
        if (error instanceof HttpErrorResponse && error.status === 401) {
          const code = apiErrorCode(error);
          const wasAuth = this.state() === 'authenticated';
          const reason =
            code === 'ADMIN_SESSION_EXPIRED'
              ? 'Tu sesión administrativa expiró por inactividad o tiempo máximo.'
              : code === 'ADMIN_SESSION_REVOKED'
                ? 'Tu sesión administrativa fue cerrada o revocada.'
                : '';
          this.clearToUnauthenticated(false, wasAuth ? reason : '');
          throw error;
        }
        if (isConfirmedRollback503(error)) {
          this.markUnavailable(
            'rollback_confirmed',
            'La API o PostgreSQL no están disponibles temporalmente. La renovación se revirtió de forma segura sin invalidar tu sesión.',
          );
          throw new Error('API_UNAVAILABLE', { cause: error });
        }
        if (isApiUnavailableError(error)) {
          // Network drop / 502 / 504 / timeout after sending /refresh: NEVER auto-retry refresh!
          this.markUnavailable(
            'ambiguous',
            'Se perdió la conexión durante la renovación de sesión y no se pudo confirmar el resultado. No reintentaremos automáticamente para proteger la sesión.',
          );
          throw new Error('API_UNAVAILABLE', { cause: error });
        }
        throw error;
      }
    }).finally(() => {
      this.refreshFlight = undefined;
    });

    return this.refreshFlight;
  }

  async ensureAuthenticated(): Promise<'authenticated' | 'unauthenticated' | 'unavailable'> {
    if (this.hasValidAccessInMemory() && this.session()) {
      this.state.set('authenticated');
      return 'authenticated';
    }
    try {
      const access = await this.token();
      await this.loadSessionView(access);
      return 'authenticated';
    } catch (error) {
      if (this.state() === 'unavailable' || isApiUnavailableError(error)) {
        if (this.state() !== 'unavailable') {
          this.markUnavailable(
            'rollback_confirmed',
            'No se pudo comunicar con la API administrativa temporalmente.',
          );
        }
        return 'unavailable';
      }
      return 'unauthenticated';
    }
  }

  async probeAvailability(): Promise<'authenticated' | 'unauthenticated' | 'unavailable'> {
    try {
      const health = await firstValueFrom(
        this.http.get<Health>(`${this.base}/health`, {
          timeout: 10_000,
          cache: 'no-store',
        }),
      );
      if (health.status !== 'ok' || health.database !== 'connected') {
        this.markUnavailable(
          this.refreshFailure() === 'ambiguous' ? 'ambiguous' : 'rollback_confirmed',
          'La API respondió, pero PostgreSQL aún no está disponible.',
        );
        return 'unavailable';
      }
    } catch {
      this.markUnavailable(
        this.refreshFailure() === 'ambiguous' ? 'ambiguous' : 'rollback_confirmed',
        'La API sigue sin responder. Comprueba el servicio y vuelve a intentarlo.',
      );
      return 'unavailable';
    }

    // API & DB are reachable again!
    if (this.hasValidAccessInMemory()) {
      try {
        await this.loadSessionView();
        return 'authenticated';
      } catch (error) {
        if (error instanceof HttpErrorResponse && error.status === 401) {
          this.handleExplicit401(error, false);
          return 'unauthenticated';
        }
        return 'unavailable';
      }
    }

    if (this.refreshFailure() === 'rollback_confirmed') {
      // Safe: prior 503 confirmed rollback or CSRF failed before /refresh was sent.
      this.refreshFailure.set('none');
      return this.ensureAuthenticated();
    }

    // Ambiguous refresh outcome with no valid access token in memory: do NOT auto-replay refresh.
    this.unavailabilityMessage.set(
      'La API volvió a estar disponible, pero la renovación previa tuvo un corte de red ambiguo. Inicia sesión de nuevo para garantizar la integridad de tu sesión.',
    );
    return 'unavailable';
  }

  async loginStep1(input: LoginRequestWritable): Promise<AdminChallengeResponse> {
    return this.lock(async () => {
      const csrfProof = await this.proof(true);
      const challenge = await firstValueFrom(
        this.http.post<AdminChallengeResponse>(`${this.base}/admin/auth/login`, input, {
          withCredentials: true,
          headers: { 'X-CSRF-Token': csrfProof },
          timeout: 15_000,
        }),
      );
      this.challengeExpiresAt.set(challenge.challengeExpiresAt);
      this.state.set('mfa_required');
      this.refreshFailure.set('none');
      this.unavailabilityMessage.set('');
      return challenge;
    });
  }

  async verifyTotp(code: string): Promise<AdminSessionView> {
    return this.completeMfa('verify-totp', { code });
  }

  async verifyRecoveryCode(code: string): Promise<AdminSessionView> {
    return this.completeMfa('recovery-code', { code });
  }

  private async completeMfa(
    endpoint: 'verify-totp' | 'recovery-code',
    body: { code: string },
  ): Promise<AdminSessionView> {
    return this.lock(async () => {
      const csrfProof = await this.proof(true);
      const grant = await firstValueFrom(
        this.http.post<AdminBrowserSession>(`${this.base}/admin/auth/${endpoint}`, body, {
          withCredentials: true,
          headers: { 'X-CSRF-Token': csrfProof },
          timeout: 15_000,
        }),
      );
      this.version++;
      this.versionSignal.set(this.version);
      const access = this.applyGrant(grant);
      const view = await this.loadSessionView(access);
      this.channel?.postMessage('changed');
      return view;
    });
  }

  async reauthenticate(password: string, totpCode: string): Promise<AdminReauthResponse> {
    return this.lock(async () => {
      const token = await this.token();
      const csrfProof = await this.proof();
      const result = await firstValueFrom(
        this.http.post<AdminReauthResponse>(
          `${this.base}/admin/auth/reauthenticate`,
          { password, totpCode },
          {
            withCredentials: true,
            headers: {
              Authorization: `Bearer ${token}`,
              'X-CSRF-Token': csrfProof,
            },
            timeout: 15_000,
          },
        ),
      );
      this.accessToken = result.accessToken;
      this.accessExpiresAtMs = Math.min(
        Date.now() + result.expiresIn * 1000,
        Date.parse(result.sessionExpiresAt),
        Date.parse(result.idleExpiresAt),
      );
      const current = this.session();
      if (current) {
        this.session.set({
          ...current,
          sessionExpiresAt: result.sessionExpiresAt,
          idleExpiresAt: result.idleExpiresAt,
          recentAuthExpiresAt: result.recentAuthExpiresAt,
        });
      }
      return result;
    });
  }

  requestReauthentication(
    reason = 'Confirma tu contraseña y un código TOTP vigente para habilitar esta acción sensible durante 15 minutos.',
  ): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      this.pendingReauthResolve = resolve;
      this.reauthDialog.set({ open: true, reason });
    });
  }

  finishReauthentication(confirmed: boolean) {
    this.reauthDialog.set({ open: false, reason: '' });
    const resolve = this.pendingReauthResolve;
    this.pendingReauthResolve = undefined;
    resolve?.(confirmed);
  }

  async logout(all = false): Promise<void> {
    const token = all && this.hasValidAccessInMemory() ? this.accessToken : '';
    try {
      await this.lock(async () => {
        const csrfProof = await this.proof(true);
        await firstValueFrom(
          this.http.post<void>(
            `${this.base}/admin/auth/${all ? 'logout-all' : 'logout'}`,
            {},
            {
              withCredentials: true,
              headers: {
                'X-CSRF-Token': csrfProof,
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
              },
              timeout: 15_000,
            },
          ),
        );
      });
    } finally {
      this.notifyClosed('Sesión administrativa cerrada.');
    }
  }

  notifyClosed(message = '') {
    this.clearToUnauthenticated(true, message);
    this.channel?.postMessage('closed');
  }

  markUnavailable(kind: 'rollback_confirmed' | 'ambiguous', message: string) {
    this.refreshFailure.set(kind);
    this.unavailabilityMessage.set(message);
    this.state.set('unavailable');
  }

  handleProtectedFailure(error: unknown) {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 401) {
        this.handleExplicit401(error, true);
        return;
      }
      if (error.status === 403) {
        const code = apiErrorCode(error);
        if (code === 'CSRF_INVALID') this.csrf = undefined;
        // ADMIN_REAUTH_REQUIRED deliberately preserves the active session.
        return;
      }
      // 503 / 502 / 504 / 0: temporary API unavailability MUST NOT revoke or clear session.
    }
  }

  private handleExplicit401(error: HttpErrorResponse, navigate: boolean) {
    const code = apiErrorCode(error);
    const reason =
      code === 'ADMIN_SESSION_EXPIRED'
        ? 'Tu sesión administrativa expiró por inactividad o límite máximo.'
        : code === 'ADMIN_SESSION_REVOKED'
          ? 'Tu sesión administrativa fue cerrada o revocada.'
          : 'Inicia sesión para continuar en el panel administrativo.';
    this.clearToUnauthenticated(navigate, reason);
    this.channel?.postMessage('closed');
  }

  clearToUnauthenticated(navigate: boolean, message = '') {
    this.version++;
    this.versionSignal.set(this.version);
    this.accessToken = '';
    this.accessExpiresAtMs = 0;
    this.csrf = undefined;
    this.challengeExpiresAt.set('');
    this.session.set(undefined);
    this.refreshFailure.set('none');
    this.unavailabilityMessage.set('');
    this.state.set('unauthenticated');
    if (message) this.notice.set(message);
    this.finishReauthentication(false);
    if (navigate && !this.router.url.startsWith('/iniciar-sesion')) {
      void this.router.navigateByUrl('/iniciar-sesion', { replaceUrl: true });
    }
  }
}
