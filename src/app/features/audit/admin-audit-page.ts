import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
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
import { AdminFilterShell } from '../../shared/admin/admin-filter-shell';
import { AdminPager } from '../../shared/admin/admin-pager';
import { AdminStatePanel } from '../../shared/admin/admin-state-panel';
import { AdminStatusBadge, type AdminBadgeTone } from '../../shared/admin/admin-status-badge';
import { bindAdminSessionCleanup } from '../../shared/admin/admin-session-cleanup';
import {
  ACTOR_TYPE_LABELS,
  AUDIT_ACTION_LABELS,
  AUDIT_OUTCOME_LABELS,
  AUDIT_OUTCOME_TONES,
  AUDIT_RESOURCE_LABELS,
  formatLocalDateTime,
} from '../../shared/admin/admin-labels';
import { AccessiblePage } from '../../shared/identity/accessible-page';

@Component({
  selector: 'fc-admin-audit-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AdminShell,
    AdminFilterShell,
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

      <fc-admin-filter-shell label="Filtros de auditoría" [activeCount]="activeFiltersCount()">
        <form class="admin-filter-bar" (submit)="applyFilters($event)">
          <ion-input
            fill="outline"
            label="Referencia o identificador"
            labelPlacement="stacked"
            placeholder="Ej. D-1042"
            [value]="q()"
            (ionInput)="q.set(($event.detail.value ?? '').toString())"
          />

          <ion-select
            fill="outline"
            label="Acción"
            labelPlacement="stacked"
            interface="popover"
            [interfaceOptions]="{ cssClass: 'admin-select-popover' }"
            [value]="action()"
            (ionChange)="action.set(($event.detail.value ?? '').toString())"
          >
            <ion-select-option value="">Todas las acciones</ion-select-option>
            @for (entry of actionOptions; track entry.value) {
              <ion-select-option [value]="entry.value">{{ entry.label }}</ion-select-option>
            }
          </ion-select>

          <ion-select
            fill="outline"
            label="Recurso"
            labelPlacement="stacked"
            interface="popover"
            [interfaceOptions]="{ cssClass: 'admin-select-popover' }"
            [value]="resourceType()"
            (ionChange)="resourceType.set(($event.detail.value ?? '').toString())"
          >
            <ion-select-option value="">Todos los recursos</ion-select-option>
            @for (entry of resourceOptions; track entry.value) {
              <ion-select-option [value]="entry.value">{{ entry.label }}</ion-select-option>
            }
          </ion-select>

          <ion-select
            fill="outline"
            label="Resultado"
            labelPlacement="stacked"
            interface="popover"
            [interfaceOptions]="{ cssClass: 'admin-select-popover' }"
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
            label="Desde (fecha)"
            labelPlacement="stacked"
            [value]="fromDate()"
            (ionInput)="fromDate.set(($event.detail.value ?? '').toString())"
          />

          <ion-input
            fill="outline"
            type="date"
            label="Hasta (fecha)"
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
      </fc-admin-filter-shell>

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
          <p class="admin-table-scroll-hint" aria-hidden="true">
            Desliza horizontalmente para ver todas las columnas →
          </p>
          <div class="admin-table-wrap">
            <table class="admin-table">
              <thead>
                <tr>
                  <th scope="col">Fecha</th>
                  <th scope="col">Acción</th>
                  <th scope="col">Resultado</th>
                  <th scope="col">Recurso</th>
                  <th scope="col">Detalle</th>
                </tr>
              </thead>
              <tbody>
                @for (ev of result.items; track ev.id) {
                  <tr>
                    <td class="admin-mono">{{ formatDate(ev.occurredAt) }}</td>
                    <td>{{ actionLabel(ev.action) }}</td>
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
                          {{ resourceLabel(ev.resourceType) }} · {{ ev.caseRef }}
                        </a>
                      } @else {
                        <span>{{ resourceLabel(ev.resourceType) }}</span>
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
                <h2>{{ actionLabel(sel.action) }}</h2>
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
                  <dd class="admin-mono">{{ formatDate(sel.occurredAt) }}</dd>
                </div>
                <div>
                  <dt>Actor</dt>
                  <dd>{{ actorLabel(sel.actorType) }}</dd>
                </div>
                <div>
                  <dt>Recurso</dt>
                  <dd>{{ resourceLabel(sel.resourceType) }}</dd>
                </div>
                <div>
                  <dt>Resultado</dt>
                  <dd>
                    <fc-admin-status-badge
                      [label]="outcomeLabel(sel.outcome)"
                      [tone]="outcomeTone(sel.outcome)"
                    />
                  </dd>
                </div>
              </dl>
              @if (sel.reason) {
                <p class="admin-snapshot-quote">{{ sel.reason }}</p>
              }
              <details class="admin-details">
                <summary>Identificadores técnicos</summary>
                <dl class="admin-kv-list">
                  <div>
                    <dt>Código de acción</dt>
                    <dd class="admin-mono">{{ sel.action }}</dd>
                  </div>
                  <div>
                    <dt>Tipo de recurso</dt>
                    <dd class="admin-mono">{{ sel.resourceType }}</dd>
                  </div>
                  <div>
                    <dt>ID de recurso</dt>
                    <dd class="admin-mono">{{ sel.resourceId || '—' }}</dd>
                  </div>
                  <div>
                    <dt>ID de correlación</dt>
                    <dd class="admin-mono">{{ sel.correlationId }}</dd>
                  </div>
                  @for (entry of metadataEntries(sel); track entry.key) {
                    <div>
                      <dt>{{ entry.key }}</dt>
                      <dd class="admin-mono">{{ entry.value }}</dd>
                    </div>
                  }
                </dl>
              </details>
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
  readonly action = signal('');
  readonly resourceType = signal('');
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
  protected readonly actionOptions = Object.entries(AUDIT_ACTION_LABELS).map(([value, label]) => ({
    value,
    label,
  }));
  protected readonly resourceOptions = Object.entries(AUDIT_RESOURCE_LABELS).map(
    ([value, label]) => ({
      value,
      label,
    }),
  );

  readonly activeFiltersCount = computed(() => {
    let n = 0;
    if (this.q().trim()) n += 1;
    if (this.action()) n += 1;
    if (this.resourceType()) n += 1;
    if (this.outcome() !== 'all') n += 1;
    if (this.fromDate()) n += 1;
    if (this.toDate()) n += 1;
    return n;
  });

  private readonly applied = signal({
    q: '',
    action: '',
    resourceType: '',
    outcome: 'all',
    fromDate: '',
    toDate: '',
  });

  constructor() {
    super();
    bindAdminSessionCleanup(() => this.clearPrivateState());
  }

  private clearPrivateState() {
    this.loadSeq += 1;
    this.data.set(null);
    this.selected.set(null);
    this.loading.set(false);
    this.error.set('');
  }

  override ionViewDidEnter() {
    super.ionViewDidEnter();
    this.applied.set({
      q: this.q().trim(),
      action: this.action(),
      resourceType: this.resourceType(),
      outcome: this.outcome(),
      fromDate: this.fromDate(),
      toDate: this.toDate(),
    });
    this.clearPrivateState();
    void this.load({ activeCursor: null, cursorStack: [] });
  }

  ionViewWillLeave() {
    this.clearPrivateState();
  }

  actionLabel(a: string) {
    return AUDIT_ACTION_LABELS[a] ?? a;
  }
  resourceLabel(r: string) {
    return AUDIT_RESOURCE_LABELS[r] ?? r;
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
    this.applied.set({
      q: this.q().trim(),
      action: this.action(),
      resourceType: this.resourceType(),
      outcome: this.outcome(),
      fromDate: this.fromDate(),
      toDate: this.toDate(),
    });
    this.selected.set(null);
    void this.load({ activeCursor: null, cursorStack: [] });
  }

  resetFilters() {
    this.q.set('');
    this.action.set('');
    this.resourceType.set('');
    this.outcome.set('all');
    this.fromDate.set('');
    this.toDate.set('');
    this.applied.set({
      q: '',
      action: '',
      resourceType: '',
      outcome: 'all',
      fromDate: '',
      toDate: '',
    });
    this.selected.set(null);
    void this.load({ activeCursor: null, cursorStack: [] });
  }

  goNext() {
    const next = this.data()?.nextCursor;
    if (!next || this.loading()) return;
    this.selected.set(null);
    void this.load({
      activeCursor: next,
      cursorStack: [...this.cursorStack(), this.activeCursor()],
    });
  }

  goPrev() {
    const stack = this.cursorStack();
    if (stack.length === 0 || this.loading()) return;
    const prev = stack[stack.length - 1] ?? null;
    this.selected.set(null);
    void this.load({
      activeCursor: prev,
      cursorStack: stack.slice(0, -1),
    });
  }

  private toUtcBounds(fromDate: string, toDate: string): { from?: string; to?: string } {
    const out: { from?: string; to?: string } = {};
    if (fromDate) {
      const start = new Date(`${fromDate}T00:00:00Z`);
      if (!Number.isNaN(start.getTime())) out.from = start.toISOString();
    }
    if (toDate) {
      const end = new Date(`${toDate}T00:00:00Z`);
      if (!Number.isNaN(end.getTime())) {
        end.setUTCDate(end.getUTCDate() + 1);
        out.to = end.toISOString();
      }
    }
    return out;
  }

  async load(target?: { activeCursor: string | null; cursorStack: (string | null)[] }) {
    const state = target ?? {
      activeCursor: this.activeCursor(),
      cursorStack: this.cursorStack(),
    };
    const f = this.applied();
    const seq = ++this.loadSeq;
    this.loading.set(true);
    this.error.set('');
    try {
      const bounds = this.toUtcBounds(f.fromDate, f.toDate);
      const res = await this.api.listAudit({
        limit: 20,
        outcome: f.outcome,
        ...(f.q ? { q: f.q } : {}),
        ...(f.action ? { action: f.action } : {}),
        ...(f.resourceType ? { resourceType: f.resourceType } : {}),
        ...(bounds.from ? { from: bounds.from } : {}),
        ...(bounds.to ? { to: bounds.to } : {}),
        ...(state.activeCursor ? { cursor: state.activeCursor } : {}),
      });
      if (seq !== this.loadSeq) return;
      this.data.set(res);
      this.activeCursor.set(state.activeCursor);
      this.cursorStack.set(state.cursorStack);
    } catch (err) {
      if (seq !== this.loadSeq) return;
      this.error.set(adminErrorMessage(err, 'No se pudo cargar el registro de auditoría.'));
    } finally {
      if (seq === this.loadSeq) this.loading.set(false);
    }
  }
}
