import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { AdminConsoleApi } from '../../core/api/admin-console-api';
import { adminErrorMessage } from '../../core/api/admin-auth-api';
import { AdminNotificationsState } from '../../core/api/admin-notifications-state';
import type { AdminDashboardResponse } from '../../core/api/types.gen';
import { AdminSession } from '../../core/session/admin-session';
import { AdminShell } from '../../shared/admin/admin-shell';
import { AdminStatePanel } from '../../shared/admin/admin-state-panel';
import { formatLocalDateTime } from '../../shared/admin/admin-labels';
import { bindAdminSessionCleanup } from '../../shared/admin/admin-session-cleanup';
import { AccessiblePage } from '../../shared/identity/accessible-page';

@Component({
  selector: 'fc-admin-home-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AdminShell, AdminStatePanel, IonButton, RouterLink],
  template: `
    <fc-admin-shell>
      <section class="admin-page-head">
        <div>
          <h1 class="arena-display" tabindex="-1">Inicio</h1>
          <p class="admin-muted">Resumen operativo de la plataforma en tiempo real.</p>
        </div>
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
      </section>

      @if (loading() && !dashboard()) {
        <fc-admin-state-panel state="loading" message="Cargando indicadores operativos..." />
      } @else if (error()) {
        <fc-admin-state-panel state="error" [message]="error()" (retry)="load()" />
      } @else if (dashboard(); as data) {
        <section class="admin-kpi-grid" aria-label="Indicadores principales">
          <a class="admin-kpi-card" routerLink="/denuncias" [queryParams]="{ status: 'open' }">
            <span class="admin-kpi-label">Denuncias abiertas</span>
            <span class="admin-kpi-value">{{ data.openReportsCount }}</span>
            <span class="admin-kpi-hint">
              {{ data.receivedReportsCount }} recibidas · {{ data.inReviewReportsCount }} en
              revisión
            </span>
          </a>

          <a class="admin-kpi-card" routerLink="/torneos" [queryParams]="{ status: 'in_progress' }">
            <span class="admin-kpi-label">Torneos en curso</span>
            <span class="admin-kpi-value">{{ data.inProgressTournamentsCount }}</span>
            <span class="admin-kpi-hint">Ver torneos activos</span>
          </a>

          <a class="admin-kpi-card" routerLink="/partidos" [queryParams]="{ status: 'disputed' }">
            <span class="admin-kpi-label">Partidos en disputa</span>
            <span class="admin-kpi-value">{{ data.disputedMatchesCount }}</span>
            <span class="admin-kpi-hint">Supervisar disputas en solo lectura</span>
          </a>

          <a
            class="admin-kpi-card"
            routerLink="/usuarios"
            [queryParams]="{ accountStatus: 'suspended' }"
          >
            <span class="admin-kpi-label">Suspensiones vigentes</span>
            <span class="admin-kpi-value">{{ data.activeSuspensionsCount }}</span>
            <span class="admin-kpi-hint">
              {{ data.activeRestrictedUsersCount }} restringidas ·
              {{ data.activeFullBlockUsersCount }} bloqueo total
            </span>
          </a>

          <a class="admin-kpi-card" routerLink="/usuarios">
            <span class="admin-kpi-label">Cuentas registradas</span>
            <span class="admin-kpi-value">{{ data.totalUsersCount }}</span>
            <span class="admin-kpi-hint">Consultar directorio</span>
          </a>
        </section>

        <p class="admin-field-help admin-meta-line">
          Última actualización: {{ formatDate(data.observedAt) }}
        </p>
      }

      <section class="admin-detail-grid">
        @if (session.session(); as s) {
          <article class="admin-detail-card">
            <h2>Sesión administrativa vigente</h2>
            <dl class="admin-kv-list">
              <div>
                <dt>Titular</dt>
                <dd>{{ s.admin.displayName }}</dd>
              </div>
              <div>
                <dt>Método de verificación</dt>
                <dd>
                  {{
                    s.authMethod === 'totp' ? 'Aplicación autenticadora' : 'Código de recuperación'
                  }}
                </dd>
              </div>
              <div>
                <dt>Códigos de recuperación</dt>
                <dd>{{ s.remainingRecoveryCodes }} disponibles</dd>
              </div>
              <div>
                <dt>Cierre por inactividad</dt>
                <dd>{{ formatDate(s.idleExpiresAt) }}</dd>
              </div>
            </dl>
            <div class="admin-actions-row">
              <ion-button
                fill="outline"
                size="small"
                class="admin-action-btn"
                routerLink="/seguridad"
              >
                Gestionar seguridad
              </ion-button>
              <ion-button
                fill="outline"
                size="small"
                class="admin-action-btn"
                routerLink="/sistema"
              >
                Ver estado del sistema
              </ion-button>
            </div>
          </article>
        }

        <article class="admin-detail-card">
          <h2>Accesos directos</h2>
          <p class="admin-muted">
            Consulta expedientes de seguridad, directorio de usuarios, competiciones en solo lectura
            y el historial completo de auditoría.
          </p>
          <div class="admin-actions-row">
            <ion-button size="small" class="admin-action-btn" routerLink="/denuncias">
              Ir a denuncias
            </ion-button>
            <ion-button
              fill="outline"
              size="small"
              class="admin-action-btn"
              routerLink="/auditoria"
            >
              Revisar auditoría
            </ion-button>
            <ion-button
              fill="outline"
              size="small"
              class="admin-action-btn"
              routerLink="/notificaciones"
            >
              Bandeja de avisos
            </ion-button>
          </div>
        </article>
      </section>
    </fc-admin-shell>
  `,
})
export class AdminHomePage extends AccessiblePage {
  protected readonly session = inject(AdminSession);
  private readonly api = inject(AdminConsoleApi);
  private readonly notifications = inject(AdminNotificationsState);

  readonly dashboard = signal<AdminDashboardResponse | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  private loadSeq = 0;

  protected readonly formatDate = formatLocalDateTime;

  constructor() {
    super();
    bindAdminSessionCleanup(() => this.clearPrivateState());
  }

  private clearPrivateState() {
    this.loadSeq += 1;
    this.dashboard.set(null);
    this.loading.set(false);
    this.error.set('');
  }

  override ionViewDidEnter() {
    super.ionViewDidEnter();
    this.clearPrivateState();
    void this.load();
  }

  ionViewWillLeave() {
    this.clearPrivateState();
  }

  async load() {
    const seq = ++this.loadSeq;
    this.loading.set(true);
    this.error.set('');
    try {
      const data = await this.api.getDashboard();
      if (seq !== this.loadSeq) return;
      this.dashboard.set(data);
      this.notifications.syncFromServer(
        data.unreadNotificationsCount,
        this.notifications.latestSeq(),
      );
    } catch (err) {
      if (seq !== this.loadSeq) return;
      this.dashboard.set(null);
      this.error.set(adminErrorMessage(err, 'No se pudieron cargar los indicadores del tablero.'));
    } finally {
      if (seq === this.loadSeq) this.loading.set(false);
    }
  }
}
