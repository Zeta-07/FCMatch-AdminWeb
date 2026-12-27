import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { AdminConsoleApi } from '../../core/api/admin-console-api';
import { adminErrorMessage } from '../../core/api/admin-auth-api';
import type { AdminSystemStatusResponse } from '../../core/api/types.gen';
import { ApiStatus } from '../../shared/design/api-status';
import { AdminShell } from '../../shared/admin/admin-shell';
import { AdminStatusBadge, type AdminBadgeTone } from '../../shared/admin/admin-status-badge';
import { bindAdminSessionCleanup } from '../../shared/admin/admin-session-cleanup';
import {
  formatLocalDateTime,
  JOB_LABELS,
  SERVICE_STATUS_LABELS,
  SERVICE_STATUS_TONES,
} from '../../shared/admin/admin-labels';
import { AccessiblePage } from '../../shared/identity/accessible-page';

@Component({
  selector: 'fc-status-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AdminShell, ApiStatus, AdminStatusBadge, IonButton],
  template: `
    <fc-admin-shell>
      <section class="admin-page-head">
        <div>
          <h1 class="arena-display" tabindex="-1">Sistema</h1>
          <p class="admin-muted">
            Estado verídico de servicios y últimas ejecuciones registradas en solo lectura.
          </p>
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

      <article class="admin-detail-card admin-section-gap">
        <h2>Conectividad principal</h2>
        <fc-api-status />
      </article>

      @if (loading() && !status()) {
        <p class="admin-muted">Consultando detalle de servicios y tareas programadas...</p>
      } @else if (error()) {
        <div class="admin-state-box admin-state-error" role="alert">
          <p>{{ error() }}</p>
          <ion-button
            type="button"
            fill="outline"
            size="small"
            class="admin-action-btn"
            (click)="load()"
          >
            Reintentar
          </ion-button>
        </div>
      } @else if (status(); as data) {
        <section class="admin-services-grid" aria-label="Estado de servicios">
          <article class="admin-detail-card">
            <div class="admin-card-head">
              <h2>API de plataforma</h2>
              <fc-admin-status-badge
                [label]="serviceLabel(data.services.api.status)"
                [tone]="serviceTone(data.services.api.status)"
              />
            </div>
            <p class="admin-muted">{{ data.services.api.detail }}</p>
            <p class="admin-field-help">
              Observado: {{ formatDate(data.services.api.observedAt) }}
            </p>
          </article>

          <article class="admin-detail-card">
            <div class="admin-card-head">
              <h2>Base de datos PostgreSQL</h2>
              <fc-admin-status-badge
                [label]="serviceLabel(data.services.database.status)"
                [tone]="serviceTone(data.services.database.status)"
              />
            </div>
            <p class="admin-muted">{{ data.services.database.detail }}</p>
            <p class="admin-field-help">
              Observado: {{ formatDate(data.services.database.observedAt) }}
            </p>
          </article>

          <article class="admin-detail-card">
            <div class="admin-card-head">
              <h2>Almacenamiento de objetos</h2>
              <fc-admin-status-badge
                [label]="serviceLabel(data.services.storage.status)"
                [tone]="serviceTone(data.services.storage.status)"
              />
            </div>
            <p class="admin-muted">{{ data.services.storage.detail }}</p>
            <p class="admin-field-help">Fuente: configuración del entorno</p>
          </article>

          <article class="admin-detail-card">
            <div class="admin-card-head">
              <h2>Correo saliente (SMTP)</h2>
              <fc-admin-status-badge
                [label]="serviceLabel(data.services.mail.status)"
                [tone]="serviceTone(data.services.mail.status)"
              />
            </div>
            <p class="admin-muted">{{ data.services.mail.detail }}</p>
            <p class="admin-field-help">Fuente: configuración del entorno</p>
          </article>
        </section>

        <article class="admin-detail-card admin-section-gap">
          <h2>Tareas programadas</h2>
          <p class="admin-muted">
            Última ejecución registrada por cada tarea de competición en la base de datos.
          </p>
          <p class="admin-table-scroll-hint" aria-hidden="true">
            Desliza horizontalmente para ver todas las columnas →
          </p>
          <div class="admin-table-wrap">
            <table class="admin-table">
              <thead>
                <tr>
                  <th scope="col">Tarea</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Última ejecución</th>
                  <th scope="col">Procesados</th>
                </tr>
              </thead>
              <tbody>
                @for (job of data.jobs; track job.job) {
                  <tr>
                    <td>{{ jobLabel(job.job) }}</td>
                    <td>
                      <fc-admin-status-badge
                        [label]="jobStatusLabel(job.status)"
                        [tone]="jobStatusTone(job.status)"
                      />
                    </td>
                    <td>{{ formatDate(job.lastRunAt) }}</td>
                    <td class="admin-mono">{{ job.processed ?? '—' }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </article>

        <article class="admin-detail-card">
          <h2>Sincronización de expedientes</h2>
          <dl class="admin-kv-list">
            <div>
              <dt>Denuncias pendientes de reconciliar</dt>
              <dd class="admin-mono">{{ data.reconciliation.pendingReportsCount }}</dd>
            </div>
            <div>
              <dt>Denuncias históricas incorporadas</dt>
              <dd class="admin-mono">{{ data.reconciliation.legacyBackfilledCount }}</dd>
            </div>
            <div>
              <dt>Última reconciliación</dt>
              <dd>{{ formatDate(data.reconciliation.lastReconciledAt) }}</dd>
            </div>
          </dl>
        </article>
      }
    </fc-admin-shell>
  `,
})
export class StatusPage extends AccessiblePage {
  private readonly api = inject(AdminConsoleApi);

  readonly status = signal<AdminSystemStatusResponse | null>(null);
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
    this.status.set(null);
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

  serviceLabel(state: string): string {
    return SERVICE_STATUS_LABELS[state] ?? state;
  }

  serviceTone(state: string): AdminBadgeTone {
    return SERVICE_STATUS_TONES[state] ?? 'neutral';
  }

  jobLabel(job: string): string {
    return JOB_LABELS[job] ?? job;
  }

  jobStatusLabel(status: string): string {
    if (status === 'ok') return 'Correcta';
    if (status === 'failed') return 'Con error';
    return 'Sin registros';
  }

  jobStatusTone(status: string): AdminBadgeTone {
    if (status === 'ok') return 'success';
    if (status === 'failed') return 'danger';
    return 'locked';
  }

  async load() {
    const seq = ++this.loadSeq;
    this.loading.set(true);
    this.error.set('');
    try {
      const data = await this.api.getSystemStatus();
      if (seq !== this.loadSeq) return;
      this.status.set(data);
    } catch (err) {
      if (seq !== this.loadSeq) return;
      this.status.set(null);
      this.error.set(adminErrorMessage(err, 'No se pudo consultar el estado actual del sistema.'));
    } finally {
      if (seq === this.loadSeq) this.loading.set(false);
    }
  }
}
