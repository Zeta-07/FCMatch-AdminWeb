import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonInput } from '@ionic/angular/ion-input';
import { IonSelect } from '@ionic/angular/ion-select';
import { IonSelectOption } from '@ionic/angular/ion-select-option';
import { AdminConsoleApi } from '../../core/api/admin-console-api';
import { adminErrorMessage } from '../../core/api/admin-auth-api';
import type { AdminSafetyCasePage } from '../../core/api/types.gen';
import { AdminShell } from '../../shared/admin/admin-shell';
import { AdminFilterShell } from '../../shared/admin/admin-filter-shell';
import { AdminPager } from '../../shared/admin/admin-pager';
import { AdminStatePanel } from '../../shared/admin/admin-state-panel';
import { AdminStatusBadge, type AdminBadgeTone } from '../../shared/admin/admin-status-badge';
import { bindAdminSessionCleanup } from '../../shared/admin/admin-session-cleanup';
import {
  CASE_CATEGORY_LABELS,
  CASE_STATUS_LABELS,
  CASE_STATUS_TONES,
  CASE_TARGET_LABELS,
  formatLocalDateTime,
} from '../../shared/admin/admin-labels';
import { AccessiblePage } from '../../shared/identity/accessible-page';

@Component({
  selector: 'fc-admin-reports-list-page',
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
          <h1 class="arena-display" tabindex="-1">Denuncias</h1>
          <p class="admin-muted">Bandeja de expedientes de seguridad recibidos en la plataforma.</p>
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

      <fc-admin-filter-shell label="Filtros de denuncias" [activeCount]="activeFiltersCount()">
        <form class="admin-filter-bar" (submit)="applyFilters($event)">
          <ion-input
            fill="outline"
            label="Referencia"
            labelPlacement="stacked"
            placeholder="Ej. D-1001"
            [value]="q()"
            (ionInput)="q.set(($event.detail.value ?? '').toString())"
          />

          <ion-select
            fill="outline"
            label="Estado"
            labelPlacement="stacked"
            interface="popover"
            [interfaceOptions]="{ cssClass: 'admin-select-popover' }"
            [value]="status()"
            (ionChange)="status.set(($event.detail.value ?? 'all').toString())"
          >
            <ion-select-option value="all">Todos</ion-select-option>
            <ion-select-option value="open">Abiertas (Recibida y En revisión)</ion-select-option>
            <ion-select-option value="received">Recibida</ion-select-option>
            <ion-select-option value="in_review">En revisión</ion-select-option>
            <ion-select-option value="closed">Cerrada</ion-select-option>
          </ion-select>

          <ion-select
            fill="outline"
            label="Categoría"
            labelPlacement="stacked"
            interface="popover"
            [interfaceOptions]="{ cssClass: 'admin-select-popover' }"
            [value]="category()"
            (ionChange)="category.set(($event.detail.value ?? '').toString())"
          >
            <ion-select-option value="">Todas</ion-select-option>
            @for (entry of categories; track entry.value) {
              <ion-select-option [value]="entry.value">{{ entry.label }}</ion-select-option>
            }
          </ion-select>

          <ion-select
            fill="outline"
            label="Antigüedad"
            labelPlacement="stacked"
            interface="popover"
            [interfaceOptions]="{ cssClass: 'admin-select-popover' }"
            [value]="age()"
            (ionChange)="age.set(($event.detail.value ?? 'all').toString())"
          >
            <ion-select-option value="all">Cualquier fecha</ion-select-option>
            <ion-select-option value="24h">Últimas 24 horas</ion-select-option>
            <ion-select-option value="7d">Últimos 7 días</ion-select-option>
            <ion-select-option value="30d">Últimos 30 días</ion-select-option>
            <ion-select-option value="90d">Últimos 90 días</ion-select-option>
          </ion-select>

          <ion-select
            fill="outline"
            label="Ordenar por"
            labelPlacement="stacked"
            interface="popover"
            [interfaceOptions]="{ cssClass: 'admin-select-popover' }"
            [value]="sortBy()"
            (ionChange)="sortBy.set(($event.detail.value ?? 'createdAt').toString())"
          >
            <ion-select-option value="createdAt">Fecha de denuncia</ion-select-option>
            <ion-select-option value="lastTransitionAt">Último movimiento</ion-select-option>
          </ion-select>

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
        <fc-admin-state-panel state="loading" message="Cargando expedientes..." />
      } @else if (error()) {
        <fc-admin-state-panel state="error" [message]="error()" (retry)="load()" />
      } @else if (data(); as result) {
        @if (result.items.length === 0) {
          <fc-admin-state-panel
            state="empty"
            message="No se encontraron expedientes con los filtros actuales."
          />
        } @else {
          <p class="admin-table-scroll-hint" aria-hidden="true">
            Desliza horizontalmente para ver todas las columnas →
          </p>
          <div class="admin-table-wrap">
            <table class="admin-table">
              <thead>
                <tr>
                  <th scope="col">Expediente</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Categoría</th>
                  <th scope="col">Objeto</th>
                  <th scope="col">Recurso relacionado</th>
                  <th scope="col">Recibida</th>
                </tr>
              </thead>
              <tbody>
                @for (item of result.items; track item.id) {
                  <tr>
                    <td>
                      <a class="admin-row-link admin-mono" [routerLink]="['/denuncias', item.id]">
                        {{ item.caseRef }}
                      </a>
                    </td>
                    <td>
                      <fc-admin-status-badge
                        [label]="statusLabel(item.status)"
                        [tone]="statusTone(item.status)"
                      />
                    </td>
                    <td>{{ categoryLabel(item.category) }}</td>
                    <td>{{ targetLabel(item.targetType) }}</td>
                    <td>
                      @if (item.reportedUser) {
                        <span
                          >{{ item.reportedUser.username }} (#{{
                            item.reportedUser.publicNumber
                          }})</span
                        >
                      } @else if (item.tournamentName) {
                        <span>{{ item.tournamentName }}</span>
                      } @else {
                        <span>—</span>
                      }
                    </td>
                    <td>{{ formatDate(item.reportCreatedAt) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <fc-admin-pager
            [mode]="cursorMode() ? 'cursor' : 'page'"
            [page]="result.page"
            [totalPages]="result.totalPages"
            [limit]="result.limit"
            [total]="result.total"
            [count]="result.items.length"
            [hasPrev]="cursorMode() ? cursorHistory().length > 0 : (result.page ?? 1) > 1"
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
export class AdminReportsListPage extends AccessiblePage {
  private readonly api = inject(AdminConsoleApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly q = signal('');
  readonly status = signal('all');
  readonly category = signal('');
  readonly age = signal('all');
  readonly sortBy = signal('createdAt');
  readonly page = signal(1);
  readonly cursorMode = signal(false);
  readonly activeCursor = signal<string | null>(null);
  readonly cursorHistory = signal<(string | null)[]>([]);

  readonly data = signal<AdminSafetyCasePage | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  private loadSeq = 0;

  protected readonly formatDate = formatLocalDateTime;
  protected readonly categories = Object.entries(CASE_CATEGORY_LABELS).map(([value, label]) => ({
    value,
    label,
  }));

  readonly activeFiltersCount = computed(() => {
    let n = 0;
    if (this.q().trim()) n += 1;
    if (this.status() !== 'all') n += 1;
    if (this.category()) n += 1;
    if (this.age() !== 'all') n += 1;
    if (this.sortBy() !== 'createdAt') n += 1;
    return n;
  });

  private readonly applied = signal<{
    q: string;
    status: string;
    category: string;
    age: string;
    from: string | undefined;
    sortBy: string;
  }>({
    q: '',
    status: 'all',
    category: '',
    age: 'all',
    from: undefined,
    sortBy: 'createdAt',
  });

  constructor() {
    super();
    bindAdminSessionCleanup(() => this.clearPrivateState());
  }

  private clearPrivateState() {
    this.loadSeq += 1;
    this.data.set(null);
    this.loading.set(false);
    this.error.set('');
  }

  override ionViewDidEnter() {
    super.ionViewDidEnter();
    const qp = this.route.snapshot.queryParamMap;
    const rawStatus = qp.get('status') ?? 'all';
    const safeStatus = ['all', 'open', 'received', 'in_review', 'closed'].includes(rawStatus)
      ? rawStatus
      : 'all';
    const rawCategory = qp.get('category') ?? '';
    const safeCategory = rawCategory in CASE_CATEGORY_LABELS ? rawCategory : '';
    const rawAge = qp.get('age') ?? 'all';
    const safeAge = ['all', '24h', '7d', '30d', '90d'].includes(rawAge) ? rawAge : 'all';
    const rawSortBy = qp.get('sortBy') ?? 'createdAt';
    const safeSortBy = ['createdAt', 'lastTransitionAt'].includes(rawSortBy)
      ? rawSortBy
      : 'createdAt';
    const safeQ = qp.get('q') ?? '';

    this.q.set(safeQ);
    this.status.set(safeStatus);
    this.category.set(safeCategory);
    this.age.set(safeAge);
    this.sortBy.set(safeSortBy);
    this.applied.set({
      q: safeQ.trim(),
      status: safeStatus,
      category: safeCategory,
      age: safeAge,
      from: this.ageFromIso(safeAge),
      sortBy: safeSortBy,
    });
    const parsedPage = Number.parseInt(qp.get('page') ?? '1', 10);
    const safePage =
      Number.isInteger(parsedPage) && parsedPage >= 1 && parsedPage <= 500 ? parsedPage : 1;
    this.clearPrivateState();
    void this.load({
      page: safePage,
      cursorMode: false,
      activeCursor: null,
      cursorHistory: [],
      syncUrl: false,
    });
  }

  ionViewWillLeave() {
    this.clearPrivateState();
  }

  statusLabel(status: string): string {
    return CASE_STATUS_LABELS[status] ?? status;
  }

  statusTone(status: string): AdminBadgeTone {
    return CASE_STATUS_TONES[status] ?? 'neutral';
  }

  categoryLabel(category: string): string {
    return CASE_CATEGORY_LABELS[category] ?? category;
  }

  targetLabel(targetType: string): string {
    return CASE_TARGET_LABELS[targetType] ?? targetType;
  }

  applyFilters(event: Event) {
    event.preventDefault();
    const age = this.age();
    this.applied.set({
      q: this.q().trim(),
      status: this.status(),
      category: this.category(),
      age,
      from: this.ageFromIso(age),
      sortBy: this.sortBy(),
    });
    void this.load({
      page: 1,
      cursorMode: false,
      activeCursor: null,
      cursorHistory: [],
      syncUrl: true,
    });
  }

  resetFilters() {
    this.q.set('');
    this.status.set('all');
    this.category.set('');
    this.age.set('all');
    this.sortBy.set('createdAt');
    this.applied.set({
      q: '',
      status: 'all',
      category: '',
      age: 'all',
      from: undefined,
      sortBy: 'createdAt',
    });
    void this.load({
      page: 1,
      cursorMode: false,
      activeCursor: null,
      cursorHistory: [],
      syncUrl: true,
    });
  }

  goNext() {
    const current = this.data();
    if (!current?.hasNext || this.loading()) return;
    if (!this.cursorMode() && this.page() < 500) {
      void this.load({
        page: this.page() + 1,
        cursorMode: false,
        activeCursor: null,
        cursorHistory: [],
        syncUrl: true,
      });
      return;
    }
    if (current.nextCursor) {
      void this.load({
        page: this.page(),
        cursorMode: true,
        activeCursor: current.nextCursor,
        cursorHistory: [...this.cursorHistory(), this.activeCursor()],
        syncUrl: false,
      });
    }
  }

  goPrev() {
    if (this.loading()) return;
    if (this.cursorMode()) {
      const history = this.cursorHistory();
      if (history.length === 0) return;
      const previous = history[history.length - 1] ?? null;
      const nextHistory = history.slice(0, -1);
      const exitCursor = previous === null && history.length === 1;
      void this.load({
        page: this.page(),
        cursorMode: !exitCursor,
        activeCursor: exitCursor ? null : previous,
        cursorHistory: nextHistory,
        syncUrl: false,
      });
      return;
    }
    if (this.page() > 1) {
      void this.load({
        page: this.page() - 1,
        cursorMode: false,
        activeCursor: null,
        cursorHistory: [],
        syncUrl: true,
      });
    }
  }

  private syncUrl(page: number) {
    const f = this.applied();
    void this.router.navigate([], {
      relativeTo: this.route,
      replaceUrl: true,
      queryParams: {
        q: f.q || null,
        status: f.status === 'all' ? null : f.status,
        category: f.category || null,
        age: f.age === 'all' ? null : f.age,
        sortBy: f.sortBy === 'createdAt' ? null : f.sortBy,
        page: page > 1 ? page : null,
      },
    });
  }

  private ageFromIso(age: string): string | undefined {
    const nowMs = Date.now();
    const map: Record<string, number> = {
      '24h': 24 * 3_600_000,
      '7d': 7 * 86_400_000,
      '30d': 30 * 86_400_000,
      '90d': 90 * 86_400_000,
    };
    const delta = map[age];
    return delta ? new Date(nowMs - delta).toISOString() : undefined;
  }

  async load(target?: {
    page: number;
    cursorMode: boolean;
    activeCursor: string | null;
    cursorHistory: (string | null)[];
    syncUrl: boolean;
  }) {
    const state = target ?? {
      page: this.page(),
      cursorMode: this.cursorMode(),
      activeCursor: this.activeCursor(),
      cursorHistory: this.cursorHistory(),
      syncUrl: false,
    };
    const f = this.applied();
    const seq = ++this.loadSeq;
    this.loading.set(true);
    this.error.set('');
    try {
      const query: Record<string, string | number | undefined> = {
        limit: 20,
        status: f.status,
        sortBy: f.sortBy,
        sortDir: 'desc',
        ...(f.q ? { q: f.q } : {}),
        ...(f.category ? { category: f.category } : {}),
        ...(f.from ? { from: f.from } : {}),
        ...(state.cursorMode && state.activeCursor
          ? { cursor: state.activeCursor }
          : { page: state.page }),
      };
      const res = await this.api.listCases(query);
      if (seq !== this.loadSeq) return;
      this.data.set(res);
      this.page.set(state.page);
      this.cursorMode.set(state.cursorMode);
      this.activeCursor.set(state.activeCursor);
      this.cursorHistory.set(state.cursorHistory);
      if (state.syncUrl) this.syncUrl(state.page);
    } catch (err) {
      if (seq !== this.loadSeq) return;
      this.error.set(adminErrorMessage(err, 'No se pudo cargar la bandeja de denuncias.'));
    } finally {
      if (seq === this.loadSeq) this.loading.set(false);
    }
  }
}
