import { DestroyRef, Injectable, effect, inject, signal } from '@angular/core';
import { AdminConsoleApi } from './admin-console-api';
import { AdminSession } from '../session/admin-session';

const POLL_INTERVAL_MS = 60_000;

@Injectable({ providedIn: 'root' })
export class AdminNotificationsState {
  private readonly api = inject(AdminConsoleApi);
  private readonly session = inject(AdminSession);
  private readonly destroyRef = inject(DestroyRef);

  readonly unreadCount = signal<number | null>(null);
  readonly latestSeq = signal<number>(0);
  readonly unavailable = signal<boolean>(false);

  private pollHandle: ReturnType<typeof setInterval> | null = null;
  private requestSeq = 0;

  constructor() {
    const onVisibility = () => {
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'visible' &&
        this.session.authenticated()
      ) {
        void this.refreshPassive();
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility);
    }

    effect(() => {
      const authenticated = this.session.authenticated();
      // Suscribirse a revision para limpiar estado al revocar/cambiar sesión.
      this.session.revision();
      if (!authenticated) {
        this.reset();
        this.stopPolling();
        return;
      }
      void this.refreshPassive();
      this.startPolling();
    });

    this.destroyRef.onDestroy(() => {
      this.stopPolling();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility);
      }
    });
  }

  syncFromServer(unreadCount: number, latestSeq: number) {
    this.unreadCount.set(unreadCount);
    this.latestSeq.set(Math.max(this.latestSeq(), latestSeq));
    this.unavailable.set(false);
  }

  async refreshPassive(): Promise<void> {
    if (!this.session.authenticated()) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      return;
    }
    const seq = ++this.requestSeq;
    const rev = this.session.revision();
    try {
      const res = await this.api.getUnreadCount();
      if (seq !== this.requestSeq || rev !== this.session.revision()) return;
      this.unreadCount.set(res.unreadCount);
      this.latestSeq.set(res.latestSeq);
      this.unavailable.set(false);
    } catch {
      if (seq !== this.requestSeq || rev !== this.session.revision()) return;
      this.unavailable.set(true);
    }
  }

  private reset() {
    this.requestSeq += 1;
    this.unreadCount.set(null);
    this.latestSeq.set(0);
    this.unavailable.set(false);
  }

  private startPolling() {
    if (this.pollHandle !== null) return;
    this.pollHandle = setInterval(() => {
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'visible' &&
        this.session.authenticated()
      ) {
        void this.refreshPassive();
      }
    }, POLL_INTERVAL_MS);
  }

  private stopPolling() {
    if (this.pollHandle !== null) {
      clearInterval(this.pollHandle);
      this.pollHandle = null;
    }
  }
}
