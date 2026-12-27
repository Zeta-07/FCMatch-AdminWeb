import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonSegment } from '@ionic/angular/ion-segment';
import { IonSegmentButton } from '@ionic/angular/ion-segment-button';
import { IonSelect } from '@ionic/angular/ion-select';
import { IonSelectOption } from '@ionic/angular/ion-select-option';
import { AdminConsoleApi } from '../../core/api/admin-console-api';
import { adminErrorMessage } from '../../core/api/admin-auth-api';
import { AdminNotificationsState } from '../../core/api/admin-notifications-state';
import type {
  AdminNotificationItem,
  AdminNotificationsPage as AdminNotificationsPageDto,
} from '../../core/api/types.gen';
import { AdminShell } from '../../shared/admin/admin-shell';
import { AdminPager } from '../../shared/admin/admin-pager';
import { AdminStatePanel } from '../../shared/admin/admin-state-panel';
import { AdminStatusBadge } from '../../shared/admin/admin-status-badge';
import { bindAdminSessionCleanup } from '../../shared/admin/admin-session-cleanup';
import { formatLocalDateTime, NOTIFICATION_TYPE_LABELS } from '../../shared/admin/admin-labels';
import { AccessiblePage } from '../../shared/identity/accessible-page';

@Component({
  selector: 'fc-admin-notifications-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AdminShell,
    AdminPager,
    AdminStatePanel,
    AdminStatusBadge,
    IonButton,
    IonSegment,
    IonSegmentButton,
    IonLabel,
    IonSelect,
    IonSelectOption,
  ],
  template: `
    <fc-admin-shell>
      <section class="admin-page-head">
        <div>
          <h1 class="arena-display" tabindex="-1">Notificaciones</h1>
          <p class="admin-muted">
            Avisos operativos del propietario.
            @if (data(); as d) {
              <span>({{ d.unreadCount }} sin leer)</span>
            }
          </p>
        </div>
        <div class="admin-actions-row">
          <ion-button
            type="button"
            fill="outline"
            size="small"
            class="admin-action-btn"
            [disabled]="loading()"
            (click)="load()"
          >
            Actualizar
          </ion-button>
          <ion-button
            type="button"
            size="small"
            class="admin-action-btn"
            [disabled]="loading() || acting() || (data()?.unreadCount ?? 0) === 0"
            (click)="markAllRead()"
          >
            Marcar todas como leídas
          </ion-button>
        </div>
      </section>

      <div class="admin-notif-controls">
        <ion-segment
          class="admin-notif-segment"
          [value]="filter()"
          (ionChange)="onFilterChange($event)"
          aria-label="Filtrar notificaciones por lectura"
        >
          <ion-segment-button value="all">
            <ion-label>Todas</ion-label>
          </ion-segment-button>
          <ion-segment-button value="unread">
            <ion-label>No leídas</ion-label>
          </ion-segment-button>
          <ion-segment-button value="read">
            <ion-label>Leídas</ion-label>
          </ion-segment-button>
        </ion-segment>

        <ion-select
          class="admin-notif-type-select"
          fill="outline"
          label="Tipo de aviso"
          labelPlacement="stacked"
          interface="popover"
          [interfaceOptions]="{ cssClass: 'admin-select-popover' }"
          [value]="typeFilter()"
          (ionChange)="onTypeChange(($event.detail.value ?? 'all').toString())"
        >
          <ion-select-option value="all">Todos los tipos</ion-select-option>
          <ion-select-option value="safety_report_received">Denuncias</ion-select-option>
          <ion-select-option value="admin_security_event"
            >Seguridad administrativa</ion-select-option
          >
          <ion-select-option value="system_job_failed">Sistema y tareas</ion-select-option>
        </ion-select>
      </div>

      @if (feedback()) {
        <p class="feedback success" role="status">{{ feedback() }}</p>
      }
      @if (actionError()) {
        <p class="feedback error" role="alert">{{ actionError() }}</p>
      }

      @if (loading() && !data()) {
        <fc-admin-state-panel state="loading" message="Cargando notificaciones..." />
      } @else if (error()) {
        <fc-admin-state-panel state="error" [message]="error()" (retry)="load()" />
      } @else if (data(); as result) {
        @if (result.items.length === 0) {
          <fc-admin-state-panel state="empty" message="No hay notificaciones en esta vista." />
        } @else {
          <ul class="admin-notif-list">
            @for (item of result.items; track item.id) {
              <li class="admin-notif-item" [class.is-unread]="!item.readAt">
                <div>
                  <div class="admin-actions-row">
                    <strong>{{ typeLabel(item.type) }}</strong>
                    <fc-admin-status-badge
                      [label]="item.readAt ? 'Leída' : 'No leída'"
                      [tone]="item.readAt ? 'locked' : 'info'"
                    />
                  </div>
                  <p class="admin-field-help">{{ formatDate(item.createdAt) }}</p>
                </div>

                <div class="admin-actions-row">
                  @if (!item.readAt) {
                    <ion-button
                      type="button"
                      fill="outline"
                      size="small"
                      class="admin-action-btn"
                      [disabled]="acting()"
                      (click)="markRead(item)"
                    >
                      Marcar leída
                    </ion-button>
                  }
                  <ion-button
                    type="button"
                    size="small"
                    class="admin-action-btn"
                    [disabled]="acting()"
                    (click)="openTarget(item)"
                  >
                    Abrir
                  </ion-button>
                </div>
              </li>
            }
          </ul>

          <fc-admin-pager
            mode="cursor"
            [limit]="result.limit"
            [count]="result.items.length"
            [hasPrev]="cursorStack().length > 0"
            [hasNext]="result.hasNext"
            [loading]="loading()"
            (prev)="goPrev()"
            (next)="goNext()"
          />
        }
      }
    </fc-admin-shell>
  `,
})
export class AdminNotificationsPage extends AccessiblePage {
  private readonly api = inject(AdminConsoleApi);
  private readonly notifications = inject(AdminNotificationsState);
  private readonly router = inject(Router);

  readonly filter = signal<'all' | 'unread' | 'read'>('all');
  readonly typeFilter = signal<
    'all' | 'safety_report_received' | 'admin_security_event' | 'system_job_failed'
  >('all');
  readonly activeCursor = signal<string | null>(null);
  readonly cursorStack = signal<(string | null)[]>([]);

  readonly data = signal<AdminNotificationsPageDto | null>(null);
  readonly loading = signal(false);
  readonly acting = signal(false);
  readonly error = signal('');
  readonly feedback = signal('');
  readonly actionError = signal('');
  private loadSeq = 0;

  protected readonly formatDate = formatLocalDateTime;

  constructor() {
    super();
    bindAdminSessionCleanup(() => this.clearPrivateState());
  }

  private clearPrivateState() {
    this.loadSeq += 1;
    this.data.set(null);
    this.loading.set(false);
    this.acting.set(false);
    this.error.set('');
    this.feedback.set('');
    this.actionError.set('');
    this.activeCursor.set(null);
    this.cursorStack.set([]);
  }

  override ionViewDidEnter() {
    super.ionViewDidEnter();
    this.clearPrivateState();
    void this.load({ activeCursor: null, cursorStack: [] });
  }

  ionViewWillLeave() {
    this.clearPrivateState();
  }

  typeLabel(type: string) {
    return NOTIFICATION_TYPE_LABELS[type] ?? type;
  }

  onFilterChange(event: CustomEvent<{ value?: string | number }>) {
    const val = String(event.detail.value ?? 'all');
    if (val === 'all' || val === 'unread' || val === 'read') {
      this.filter.set(val);
      void this.load({ activeCursor: null, cursorStack: [] });
    }
  }

  onTypeChange(val: string) {
    if (
      val === 'all' ||
      val === 'safety_report_received' ||
      val === 'admin_security_event' ||
      val === 'system_job_failed'
    ) {
      this.typeFilter.set(val);
      void this.load({ activeCursor: null, cursorStack: [] });
    }
  }

  goNext() {
    const next = this.data()?.nextCursor;
    if (!next || this.loading()) return;
    void this.load({
      activeCursor: next,
      cursorStack: [...this.cursorStack(), this.activeCursor()],
    });
  }

  goPrev() {
    const stack = this.cursorStack();
    if (stack.length === 0 || this.loading()) return;
    const prev = stack[stack.length - 1] ?? null;
    void this.load({
      activeCursor: prev,
      cursorStack: stack.slice(0, -1),
    });
  }

  async markRead(item: AdminNotificationItem) {
    if (this.acting()) return;
    const rootSeq = this.loadSeq;
    this.acting.set(true);
    this.actionError.set('');
    try {
      const res = await this.api.markNotificationRead(item.id);
      if (rootSeq !== this.loadSeq) return;
      this.notifications.syncFromServer(res.unreadCount, res.latestSeq);
      await this.load();
    } catch (err) {
      if (rootSeq !== this.loadSeq) return;
      this.actionError.set(adminErrorMessage(err, 'No se pudo marcar el aviso como leído.'));
    } finally {
      this.acting.set(false);
    }
  }

  async markAllRead() {
    const current = this.data();
    if (!current || this.acting()) return;
    const rootSeq = this.loadSeq;
    this.acting.set(true);
    this.actionError.set('');
    this.feedback.set('');
    try {
      const res = await this.api.markAllNotificationsRead(current.latestSeq);
      if (rootSeq !== this.loadSeq) return;
      this.notifications.syncFromServer(res.unreadCount, res.latestSeq);
      this.feedback.set(
        res.unreadCount > 0
          ? `Avisos anteriores marcados como leídos. Quedan ${res.unreadCount} avisos nuevos pendientes.`
          : 'Todos los avisos mostrados quedaron marcados como leídos.',
      );
      await this.load({ activeCursor: null, cursorStack: [] });
    } catch (err) {
      if (rootSeq !== this.loadSeq) return;
      this.actionError.set(adminErrorMessage(err, 'No se pudieron marcar los avisos como leídos.'));
    } finally {
      this.acting.set(false);
    }
  }

  async openTarget(item: AdminNotificationItem) {
    if (this.acting()) return;
    const rootSeq = this.loadSeq;
    this.acting.set(true);
    try {
      if (!item.readAt) {
        try {
          const res = await this.api.markNotificationRead(item.id);
          if (rootSeq !== this.loadSeq) return;
          this.notifications.syncFromServer(res.unreadCount, res.latestSeq);
        } catch {
          // Continuar hacia el destino autorizado si la sesión sigue activa.
          if (rootSeq !== this.loadSeq) return;
        }
      }
      if (rootSeq !== this.loadSeq) return;
      if (item.target.kind === 'safety_case') {
        await this.router.navigate(['/denuncias', item.target.id]);
        return;
      }
      if (item.target.kind === 'security') {
        await this.router.navigate(['/seguridad']);
        return;
      }
      if (item.target.kind === 'system') {
        await this.router.navigate(['/sistema']);
        return;
      }
      this.actionError.set('El recurso asociado a este aviso no está disponible.');
    } finally {
      this.acting.set(false);
    }
  }

  async load(target?: { activeCursor: string | null; cursorStack: (string | null)[] }) {
    const state = target ?? {
      activeCursor: this.activeCursor(),
      cursorStack: this.cursorStack(),
    };
    const seq = ++this.loadSeq;
    this.loading.set(true);
    this.error.set('');
    try {
      const res = await this.api.listNotifications({
        limit: 20,
        filter: this.filter(),
        ...(this.typeFilter() !== 'all' ? { type: this.typeFilter() } : {}),
        ...(state.activeCursor ? { cursor: state.activeCursor } : {}),
      });
      if (seq !== this.loadSeq) return;
      this.data.set(res);
      this.activeCursor.set(state.activeCursor);
      this.cursorStack.set(state.cursorStack);
      this.notifications.syncFromServer(res.unreadCount, res.latestSeq);
    } catch (err) {
      if (seq !== this.loadSeq) return;
      this.error.set(
        adminErrorMessage(err, 'No se pudieron cargar las notificaciones administrativas.'),
      );
    } finally {
      if (seq === this.loadSeq) this.loading.set(false);
    }
  }
}
