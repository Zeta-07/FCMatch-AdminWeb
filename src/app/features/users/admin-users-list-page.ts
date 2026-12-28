import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonInput } from '@ionic/angular/ion-input';
import { IonSelect } from '@ionic/angular/ion-select';
import { IonSelectOption } from '@ionic/angular/ion-select-option';
import { AdminConsoleApi } from '../../core/api/admin-console-api';
import { adminErrorMessage } from '../../core/api/admin-auth-api';
import type { AdminUserPage } from '../../core/api/types.gen';
import { AdminShell } from '../../shared/admin/admin-shell';
import { AdminFilterShell } from '../../shared/admin/admin-filter-shell';
import { AdminPager } from '../../shared/admin/admin-pager';
import { AdminStatePanel } from '../../shared/admin/admin-state-panel';
import { AdminStatusBadge, type AdminBadgeTone } from '../../shared/admin/admin-status-badge';
import { AdminAvatar } from '../../shared/admin/admin-avatar';
import { bindAdminSessionCleanup } from '../../shared/admin/admin-session-cleanup';
import {
  ACCOUNT_STATUS_LABELS,
  ACCOUNT_STATUS_TONES,
  formatLocalDateTime,
} from '../../shared/admin/admin-labels';
import { AccessiblePage } from '../../shared/identity/accessible-page';

@Component({
  selector: 'fc-admin-users-list-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AdminShell,
    AdminFilterShell,
    AdminPager,
    AdminStatePanel,
    AdminStatusBadge,
    AdminAvatar,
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
          <h1 class="arena-display" tabindex="-1">Usuarios</h1>
          <p class="admin-muted">
            Directorio de cuentas registradas, estado vigente y gestión de medidas administrativas.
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

      <fc-admin-filter-shell label="Filtros de usuarios" [activeCount]="activeFiltersCount()">
        <form class="admin-filter-bar" (submit)="applyFilters($event)">
          <ion-input
            fill="outline"
            label="Usuario o ID público"
            labelPlacement="stacked"
            placeholder="Usuario (mín. 2) o ID público"
            [value]="q()"
            (ionInput)="q.set(($event.detail.value ?? '').toString())"
          />

          <ion-select
            fill="outline"
            label="Estado de cuenta"
            labelPlacement="stacked"
            interface="popover"
            [interfaceOptions]="{ cssClass: 'admin-select-popover' }"
            [value]="accountStatus()"
            (ionChange)="accountStatus.set(($event.detail.value ?? 'all').toString())"
          >
            <ion-select-option value="all">Todos</ion-select-option>
            <ion-select-option value="active">Activa</ion-select-option>
            <ion-select-option value="email_unverified">Correo pendiente</ion-select-option>
            <ion-select-option value="restricted">Restringida</ion-select-option>
            <ion-select-option value="full_block">Bloqueo total</ion-select-option>
            <ion-select-option value="suspended">Con suspensión vigente</ion-select-option>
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
            <ion-select-option value="createdAt">Fecha de registro</ion-select-option>
            <ion-select-option value="username">Nombre de usuario</ion-select-option>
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
        <fc-admin-state-panel state="loading" message="Cargando usuarios..." />
      } @else if (error()) {
        <fc-admin-state-panel state="error" [message]="error()" (retry)="load()" />
      } @else if (data(); as result) {
        @if (result.items.length === 0) {
          <fc-admin-state-panel
            state="empty"
            message="No hay usuarios que coincidan con la búsqueda."
          />
        } @else {
          <p class="admin-table-scroll-hint" aria-hidden="true">
            Desliza horizontalmente para ver todas las columnas →
          </p>
          <div class="admin-table-wrap">
            <table class="admin-table">
              <thead>
                <tr>
                  <th scope="col">Usuario</th>
                  <th scope="col">ID público</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Denuncias abiertas</th>
                  <th scope="col">Torneos</th>
                  <th scope="col">Registro</th>
                </tr>
              </thead>
              <tbody>
                @for (u of result.items; track u.id) {
                  <tr>
                    <td>
                      <div class="admin-user-cell">
                        <fc-admin-avatar [name]="u.username" [url]="u.avatarUrl" />
                        <a class="admin-row-link" [routerLink]="['/usuarios', u.id]">
                          {{ u.username }}
                        </a>
                      </div>
                    </td>
                    <td class="admin-mono">#{{ u.publicNumber }}</td>
                    <td>
                      <fc-admin-status-badge
                        [label]="accountStatusLabel(u.accountStatus)"
                        [tone]="accountStatusTone(u.accountStatus)"
                      />
                      @if (u.activeMeasure; as am) {
                        <p class="admin-field-help admin-status-meta">
                          Hasta {{ formatDate(am.expiresAt) }}
                        </p>
                      }
                    </td>
                    <td class="admin-mono">{{ u.openReportsCount }}</td>
                    <td class="admin-mono">{{ u.tournamentsCount }}</td>
                    <td>{{ formatDate(u.createdAt) }}</td>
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
export class AdminUsersListPage extends AccessiblePage {
  private readonly api = inject(AdminConsoleApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly q = signal('');
  readonly accountStatus = signal('all');
  readonly sortBy = signal('createdAt');
  readonly page = signal(1);
  readonly cursorMode = signal(false);
  readonly activeCursor = signal<string | null>(null);
  readonly cursorHistory = signal<(string | null)[]>([]);

  readonly data = signal<AdminUserPage | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  private loadSeq = 0;

  protected readonly formatDate = formatLocalDateTime;

  private readonly applied = signal({
    q: '',
    accountStatus: 'all',
    sortBy: 'createdAt',
  });

  readonly activeFiltersCount = computed(() => {
    const f = this.applied();
    let n = 0;
    if (f.q) n += 1;
    if (f.accountStatus !== 'all') n += 1;
    if (f.sortBy !== 'createdAt') n += 1;
    return n;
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
    const safeQ = qp.get('q') ?? '';
    const rawAccount = qp.get('accountStatus') ?? 'all';
    const safeAccount = [
      'all',
      'active',
      'email_unverified',
      'restricted',
      'full_block',
      'suspended',
    ].includes(rawAccount)
      ? rawAccount
      : 'all';
    const rawSortBy = qp.get('sortBy') ?? 'createdAt';
    const safeSortBy = ['createdAt', 'username'].includes(rawSortBy) ? rawSortBy : 'createdAt';
    this.q.set(safeQ);
    this.accountStatus.set(safeAccount);
    this.sortBy.set(safeSortBy);
    this.applied.set({
      q: safeQ.trim(),
      accountStatus: safeAccount,
      sortBy: safeSortBy,
    });
    const p = Number.parseInt(qp.get('page') ?? '1', 10);
    const safePage = Number.isInteger(p) && p >= 1 && p <= 500 ? p : 1;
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

  accountStatusLabel(status: string): string {
    return ACCOUNT_STATUS_LABELS[status] ?? status;
  }

  accountStatusTone(status: string): AdminBadgeTone {
    return ACCOUNT_STATUS_TONES[status] ?? 'neutral';
  }

  applyFilters(event: Event) {
    event.preventDefault();
    this.applied.set({
      q: this.q().trim(),
      accountStatus: this.accountStatus(),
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
    this.accountStatus.set('all');
    this.sortBy.set('createdAt');
    this.applied.set({ q: '', accountStatus: 'all', sortBy: 'createdAt' });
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
        accountStatus: f.accountStatus === 'all' ? null : f.accountStatus,
        sortBy: f.sortBy === 'createdAt' ? null : f.sortBy,
        page: page > 1 ? page : null,
      },
    });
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
      const res = await this.api.listUsers({
        limit: 20,
        accountStatus: f.accountStatus,
        sortBy: f.sortBy,
        sortDir: f.sortBy === 'username' ? 'asc' : 'desc',
        ...(f.q ? { q: f.q } : {}),
        ...(state.cursorMode && state.activeCursor
          ? { cursor: state.activeCursor }
          : { page: state.page }),
      });
      if (seq !== this.loadSeq) return;
      this.data.set(res);
      this.page.set(state.page);
      this.cursorMode.set(state.cursorMode);
      this.activeCursor.set(state.activeCursor);
      this.cursorHistory.set(state.cursorHistory);
      if (state.syncUrl) this.syncUrl(state.page);
    } catch (err) {
      if (seq !== this.loadSeq) return;
      this.error.set(adminErrorMessage(err, 'No se pudo cargar el listado de usuarios.'));
    } finally {
      if (seq === this.loadSeq) this.loading.set(false);
    }
  }
}
