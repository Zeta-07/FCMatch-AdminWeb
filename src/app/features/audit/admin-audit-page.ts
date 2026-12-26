import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonInput } from '@ionic/angular/ion-input';
import { IonSelect } from '@ionic/angular/ion-select';
import { IonSelectOption } from '@ionic/angular/ion-select-option';
import { AdminConsoleApi } from '../../core/api/admin-console-api';
import { adminErrorMessage } from '../../core/api/admin-auth-api';
import type {
  AdminAuditEventItem,
  AdminAuditPage as AdminAuditPageDto,
} from '../../core/api/types.gen';
import { AdminShell } from '../../shared/admin/admin-shell';
import { AdminPager } from '../../shared/admin/admin-pager';
import { AdminStatePanel } from '../../shared/admin/admin-state-panel';
import { AdminStatusBadge, type AdminBadgeTone } from '../../shared/admin/admin-status-badge';
import {
  ACTOR_TYPE_LABELS,
  AUDIT_OUTCOME_LABELS,
  AUDIT_OUTCOME_TONES,
  formatLocalDateTime,
} from '../../shared/admin/admin-labels';
import { AccessiblePage } from '../../shared/identity/accessible-page';

@Component({
  selector: 'fc-admin-audit-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AdminShell,
    AdminPager,
    AdminStatePanel,
    AdminStatusBadge,
    IonButton,
    IonInput,
    IonSelect,
    IonSelectOption,
    RouterLink,
  ],
  template: `
    <fc-admin-shell>
      <section class="admin-page-head">
        <div>
          <h1 class="arena-display" tabindex="-1">Auditoría</h1>
          <p class="admin-muted">
            Registro inmutable de operaciones administrativas en solo lectura.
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

      <form class="admin-filter-bar" (submit)="applyFilters($event)">
        <ion-input
          fill="outline"
          label="Referencia o recurso"
          labelPlacement="stacked"
          placeholder="Ej. D-1001 o identificador"
          [value]="q()"
          (ionInput)="q.set(($event.detail.value ?? '').toString())"
        />

        <ion-select
          fill="outline"
          label="Resultado"
          labelPlacement="stacked"
          interface="popover"
          [value]="outcome()"
          (ionChange)="outcome.set(($event.detail.value ?? 'all').toString())"
        >
          <ion-select-option value="all">Todos</ion-select-option>
          <ion-select-option value="success">Correcto</ion-select-option>
          <ion-select-option value="failure">Fallido</ion-select-option>
          <ion-select-option value="denied">Denegado</ion-select-option>
        </ion-select>

        <ion-input
          fill="outline"
          type="date"
          label="Desde"
          labelPlacement="stacked"
          [value]="fromDate()"
          (ionInput)="fromDate.set(($event.detail.value ?? '').toString())"
        />

        <ion-input
          fill="outline"
          type="date"
          label="Hasta"
          labelPlacement="stacked"
          [value]="toDate()"
          (ionInput)="toDate.set(($event.detail.value ?? '').toString())"
        />

        <div class="admin-filter-actions">
          <ion-button type="submit" size="small" class="admin-action-btn" [disabled]="loading()">
            Aplicar
          </ion-button>
          <ion-button
            type="button"
            fill="outline"
            size="small"
            class="admin-action-btn"
            [disabled]="loading()"
            (click)="resetFilters()"
          >
            Limpiar
          </ion-button>
        </div>
      </form>

      @if (loading() && !data()) {
        <fc-admin-state-panel state="loading" message="Cargando registros de auditoría..." />
      } @else if (error()) {
        <fc-admin-state-panel state="error" [message]="error()" (retry)="load()" />
      } @else if (data(); as result) {
        @if (result.items.length === 0) {
          <fc-admin-state-panel
            state="empty"
            message="No hay eventos de auditoría para este filtro."
          />
        } @else {
          <div class="admin-table-wrap">
            <table class="admin-table">
              <thead>
                <tr>
                  <th scope="col">Fecha</th>
                  <th scope="col">Acción</th>
                  <th scope="col">Resultado</th>
                  <th scope="col">Referencia</th>
                  <th scope="col">Detalle</th>
                </tr>
              </thead>
              <tbody>
                @for (ev of result.items; track ev.id) {
                  <tr>
                    <td>{{ formatDate(ev.occurredAt) }}</td>
                    <td class="admin-mono">{{ ev.action }}</td>
                    <td>
                      <fc-admin-status-badge
                        [label]="outcomeLabel(ev.outcome)"
                        [tone]="outcomeTone(ev.outcome)"
                      />
                    </td>
                    <td>
                      @if (ev.caseId && ev.caseRef) {
                        <a
                          class="admin-row-link admin-mono"
                          [routerLink]="['/denuncias', ev.caseId]"
                        >
                          {{ ev.caseRef }}
                        </a>
                      } @else if (ev.resourceId) {
                        <span class="admin-mono">{{ ev.resourceType }} · {{ ev.resourceId }}</span>
                      } @else {
                        <span>{{ ev.resourceType }}</span>
                      }
                    </td>
                    <td>
                      <ion-button
                        type="button"
                        fill="clear"
                        size="small"
                        class="admin-action-btn admin-table-action-btn"
                        (click)="selected.set(selected()?.id === ev.id ? null : ev)"
                      >
                        {{ selected()?.id === ev.id ? 'Ocultar' : 'Ver detalle' }}
                      </ion-button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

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

          @if (selected(); as sel) {
            <article
              class="admin-detail-card admin-audit-detail-card"
              aria-label="Detalle del evento de auditoría"
            >
              <div class="admin-card-head">
                <h2>Detalle de evento · {{ sel.action }}</h2>
                <ion-button
                  type="button"
                  fill="outline"
                  size="small"
                  class="admin-action-btn"
                  (click)="selected.set(null)"
                >
                  Cerrar detalle
                </ion-button>
              </div>
              <dl class="admin-kv-list">
                <div>
                  <dt>Fecha</dt>
                  <dd>{{ formatDate(sel.occurredAt) }}</dd>
                </div>
                <div>
                  <dt>Actor</dt>
                  <dd>{{ actorLabel(sel.actorType) }}</dd>
                </div>
                <div>
                  <dt>Correlación</dt>
                  <dd class="admin-mono">{{ sel.correlationId }}</dd>
                </div>
                <div>
                  <dt>Recurso</dt>
                  <dd class="admin-mono">{{ sel.resourceType }} {{ sel.resourceId || '' }}</dd>
                </div>
              </dl>
              @if (sel.reason) {
                <p class="admin-snapshot-quote">{{ sel.reason }}</p>
              }
              @if (metadataEntries(sel).length > 0) {
                <dl class="admin-kv-list">
                  @for (entry of metadataEntries(sel); track entry.key) {
                    <div>
                      <dt>{{ entry.key }}</dt>
                      <dd class="admin-mono">{{ entry.value }}</dd>
                    </div>
                  }
                </dl>
              }
            </article>
          }
        }
      }
    </fc-admin-shell>
  `,
})
export class AdminAuditPage extends AccessiblePage {
  private readonly api = inject(AdminConsoleApi);

  readonly q = signal('');
  readonly outcome = signal('all');
  readonly fromDate = signal('');
  readonly toDate = signal('');
  readonly activeCursor = signal<string | null>(null);
  readonly cursorStack = signal<(string | null)[]>([]);

  readonly data = signal<AdminAuditPageDto | null>(null);
  readonly selected = signal<AdminAuditEventItem | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  private loadSeq = 0;

  protected readonly formatDate = formatLocalDateTime;

  override ionViewDidEnter() {
    super.ionViewDidEnter();
    this.activeCursor.set(null);
    this.cursorStack.set([]);
    this.selected.set(null);
    void this.load();
  }

  ionViewWillLeave() {
    this.loadSeq += 1;
    this.data.set(null);
    this.selected.set(null);
  }

  outcomeLabel(o: string) {
    return AUDIT_OUTCOME_LABELS[o] ?? o;
  }
  actorLabel(a: string) {
    return ACTOR_TYPE_LABELS[a] ?? a;
  }
  outcomeTone(o: string): AdminBadgeTone {
    return AUDIT_OUTCOME_TONES[o] ?? 'neutral';
  }

  metadataEntries(ev: AdminAuditEventItem) {
    return Object.entries(ev.metadata ?? {}).map(([key, value]) => ({
      key,
      value: value === null ? '—' : String(value),
    }));
  }

  applyFilters(event: Event) {
    event.preventDefault();
    this.activeCursor.set(null);
    this.cursorStack.set([]);
    this.selected.set(null);
    void this.load();
  }

  resetFilters() {
    this.q.set('');
    this.outcome.set('all');
    this.fromDate.set('');
    this.toDate.set('');
    this.activeCursor.set(null);
    this.cursorStack.set([]);
    this.selected.set(null);
    void this.load();
  }

  goNext() {
    const next = this.data()?.nextCursor;
    if (!next) return;
    this.cursorStack.update((s) => [...s, this.activeCursor()]);
    this.activeCursor.set(next);
    this.selected.set(null);
    void this.load();
  }

  goPrev() {
    const stack = this.cursorStack();
    if (stack.length === 0) return;
    const prev = stack[stack.length - 1] ?? null;
    this.cursorStack.set(stack.slice(0, -1));
    this.activeCursor.set(prev);
    this.selected.set(null);
    void this.load();
  }

  private toUtcBounds(): { from?: string; to?: string } {
    const out: { from?: string; to?: string } = {};
    if (this.fromDate()) {
      const start = new Date(`${this.fromDate()}T00:00:00`);
      if (!Number.isNaN(start.getTime())) out.from = start.toISOString();
    }
    if (this.toDate()) {
      const end = new Date(`${this.toDate()}T00:00:00`);
      if (!Number.isNaN(end.getTime())) {
        end.setDate(end.getDate() + 1);
        out.to = end.toISOString();
      }
    }
    return out;
  }

  async load() {
    const seq = ++this.loadSeq;
    this.loading.set(true);
    this.error.set('');
    try {
      const bounds = this.toUtcBounds();
      const res = await this.api.listAudit({
        limit: 20,
        outcome: this.outcome(),
        ...(this.q().trim() ? { q: this.q().trim() } : {}),
        ...(bounds.from ? { from: bounds.from } : {}),
        ...(bounds.to ? { to: bounds.to } : {}),
        ...(this.activeCursor() ? { cursor: this.activeCursor()! } : {}),
      });
      if (seq !== this.loadSeq) return;
      this.data.set(res);
    } catch (err) {
      if (seq !== this.loadSeq) return;
      this.error.set(adminErrorMessage(err, 'No se pudo cargar el registro de auditoría.'));
    } finally {
      if (seq === this.loadSeq) this.loading.set(false);
    }
  }
}
