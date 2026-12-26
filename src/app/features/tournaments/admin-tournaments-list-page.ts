import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonInput } from '@ionic/angular/ion-input';
import { IonSelect } from '@ionic/angular/ion-select';
import { IonSelectOption } from '@ionic/angular/ion-select-option';
import { AdminConsoleApi } from '../../core/api/admin-console-api';
import { adminErrorMessage } from '../../core/api/admin-auth-api';
import type { AdminTournamentPage } from '../../core/api/types.gen';
import { AdminShell } from '../../shared/admin/admin-shell';
import { AdminFilterShell } from '../../shared/admin/admin-filter-shell';
import { AdminPager } from '../../shared/admin/admin-pager';
import { AdminStatePanel } from '../../shared/admin/admin-state-panel';
import { AdminStatusBadge, type AdminBadgeTone } from '../../shared/admin/admin-status-badge';
import {
  formatLocalDateTime,
  TOURNAMENT_FORMAT_LABELS,
  TOURNAMENT_STATUS_LABELS,
  TOURNAMENT_STATUS_TONES,
} from '../../shared/admin/admin-labels';
import { AccessiblePage } from '../../shared/identity/accessible-page';

@Component({
  selector: 'fc-admin-tournaments-list-page',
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
          <h1 class="arena-display" tabindex="-1">Torneos</h1>
          <p class="admin-muted">Supervisión de competiciones en solo lectura.</p>
        </div>
        <div class="admin-actions-row">
          <ion-button
            fill="outline"
            size="small"
            class="admin-action-btn"
            routerLink="/partidos"
            [queryParams]="{ status: 'disputed' }"
          >
            Partidos en disputa
          </ion-button>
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
        </div>
      </section>

      <fc-admin-filter-shell label="Filtros de torneos" [activeCount]="activeFiltersCount()">
        <form class="admin-filter-bar" (submit)="applyFilters($event)">
          <ion-input
            fill="outline"
            label="Nombre del torneo"
            labelPlacement="stacked"
            placeholder="Buscar por nombre"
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
            <ion-select-option value="draft">Borrador</ion-select-option>
            <ion-select-option value="open">Abierto</ion-select-option>
            <ion-select-option value="in_progress">En curso</ion-select-option>
            <ion-select-option value="finished">Finalizado</ion-select-option>
            <ion-select-option value="cancelled">Cancelado</ion-select-option>
          </ion-select>

          <ion-select
            fill="outline"
            label="Formato"
            labelPlacement="stacked"
            interface="popover"
            [interfaceOptions]="{ cssClass: 'admin-select-popover' }"
            [value]="format()"
            (ionChange)="format.set(($event.detail.value ?? 'all').toString())"
          >
            <ion-select-option value="all">Todos</ion-select-option>
            <ion-select-option value="league">Liga</ion-select-option>
            <ion-select-option value="knockout">Eliminación directa</ion-select-option>
            <ion-select-option value="groups">Grupos + eliminación</ion-select-option>
            <ion-select-option value="unassigned">Sin formato (borrador)</ion-select-option>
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
        <fc-admin-state-panel state="loading" message="Cargando torneos..." />
      } @else if (error()) {
        <fc-admin-state-panel state="error" [message]="error()" (retry)="load()" />
      } @else if (data(); as result) {
        @if (result.items.length === 0) {
          <fc-admin-state-panel
            state="empty"
            message="No se encontraron torneos con estos filtros."
          />
        } @else {
          <p class="admin-table-scroll-hint" aria-hidden="true">
            Desliza horizontalmente para ver todas las columnas →
          </p>
          <div class="admin-table-wrap">
            <table class="admin-table">
              <thead>
                <tr>
                  <th scope="col">Torneo</th>
                  <th scope="col">Formato</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Organizador</th>
                  <th scope="col">Cupo</th>
                  <th scope="col">Disputas</th>
                  <th scope="col">Actualizado</th>
                </tr>
              </thead>
              <tbody>
                @for (t of result.items; track t.id) {
                  <tr>
                    <td>
                      <a class="admin-row-link" [routerLink]="['/torneos', t.id]">
                        {{ t.name || 'Borrador sin nombre' }}
                      </a>
                    </td>
                    <td>{{ formatLabel(t.format) }}</td>
                    <td>
                      <fc-admin-status-badge
                        [label]="statusLabel(t.status)"
                        [tone]="statusTone(t.status)"
                      />
                    </td>
                    <td>
                      <a class="admin-row-link" [routerLink]="['/usuarios', t.organizer.id]">
                        {{ t.organizer.username }}
                      </a>
                    </td>
                    <td class="admin-mono">
                      {{ t.activeParticipantsCount }} / {{ t.maxParticipants ?? '—' }}
                    </td>
                    <td class="admin-mono">{{ t.disputedMatchesCount }}</td>
                    <td>{{ formatDate(t.updatedAt) }}</td>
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
export class AdminTournamentsListPage extends AccessiblePage {
  private readonly api = inject(AdminConsoleApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly q = signal('');
  readonly status = signal('all');
  readonly format = signal('all');
  readonly page = signal(1);
  readonly cursorMode = signal(false);
  readonly activeCursor = signal<string | null>(null);
  readonly cursorHistory = signal<(string | null)[]>([]);

  readonly data = signal<AdminTournamentPage | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  private loadSeq = 0;

  protected readonly formatDate = formatLocalDateTime;

  readonly activeFiltersCount = computed(() => {
    let n = 0;
    if (this.q().trim()) n += 1;
    if (this.status() !== 'all') n += 1;
    if (this.format() !== 'all') n += 1;
    return n;
  });

  override ionViewDidEnter() {
    super.ionViewDidEnter();
    const qp = this.route.snapshot.queryParamMap;
    this.q.set(qp.get('q') ?? '');
    this.status.set(qp.get('status') ?? 'all');
    this.format.set(qp.get('format') ?? 'all');
    const p = Number.parseInt(qp.get('page') ?? '1', 10);
    this.page.set(Number.isInteger(p) && p >= 1 && p <= 500 ? p : 1);
    this.cursorMode.set(false);
    this.activeCursor.set(null);
    this.cursorHistory.set([]);
    void this.load();
  }

  ionViewWillLeave() {
    this.loadSeq += 1;
    this.data.set(null);
    this.error.set('');
  }

  formatLabel(f: string | null) {
    return f ? (TOURNAMENT_FORMAT_LABELS[f] ?? f) : 'Sin formato';
  }
  statusLabel(s: string) {
    return TOURNAMENT_STATUS_LABELS[s] ?? s;
  }
  statusTone(s: string): AdminBadgeTone {
    return TOURNAMENT_STATUS_TONES[s] ?? 'neutral';
  }

  applyFilters(event: Event) {
    event.preventDefault();
    this.page.set(1);
    this.cursorMode.set(false);
    this.activeCursor.set(null);
    this.cursorHistory.set([]);
    this.syncUrl();
    void this.load();
  }

  resetFilters() {
    this.q.set('');
    this.status.set('all');
    this.format.set('all');
    this.page.set(1);
    this.cursorMode.set(false);
    this.activeCursor.set(null);
    this.cursorHistory.set([]);
    this.syncUrl();
    void this.load();
  }

  goNext() {
    const current = this.data();
    if (!current?.hasNext) return;
    if (!this.cursorMode() && this.page() < 500) {
      this.page.update((p) => p + 1);
      this.syncUrl();
      void this.load();
      return;
    }
    if (current.nextCursor) {
      this.cursorHistory.update((h) => [...h, this.activeCursor()]);
      this.cursorMode.set(true);
      this.activeCursor.set(current.nextCursor);
      void this.load();
    }
  }

  goPrev() {
    if (this.cursorMode()) {
      const history = this.cursorHistory();
      if (history.length === 0) return;
      const previous = history[history.length - 1] ?? null;
      this.cursorHistory.set(history.slice(0, -1));
      if (previous === null && history.length === 1) {
        this.cursorMode.set(false);
        this.activeCursor.set(null);
      } else {
        this.activeCursor.set(previous);
      }
      void this.load();
      return;
    }
    if (this.page() > 1) {
      this.page.update((p) => p - 1);
      this.syncUrl();
      void this.load();
    }
  }

  private syncUrl() {
    void this.router.navigate([], {
      relativeTo: this.route,
      replaceUrl: true,
      queryParams: {
        q: this.q().trim() || null,
        status: this.status() === 'all' ? null : this.status(),
        format: this.format() === 'all' ? null : this.format(),
        page: this.page() > 1 ? this.page() : null,
      },
    });
  }

  async load() {
    const seq = ++this.loadSeq;
    this.loading.set(true);
    this.error.set('');
    try {
      const res = await this.api.listTournaments({
        limit: 20,
        status: this.status(),
        format: this.format(),
        sortBy: 'updatedAt',
        sortDir: 'desc',
        ...(this.q().trim() ? { q: this.q().trim() } : {}),
        ...(this.cursorMode() && this.activeCursor()
          ? { cursor: this.activeCursor()! }
          : { page: this.page() }),
      });
      if (seq !== this.loadSeq) return;
      this.data.set(res);
    } catch (err) {
      if (seq !== this.loadSeq) return;
      this.error.set(adminErrorMessage(err, 'No se pudo cargar el listado de torneos.'));
    } finally {
      if (seq === this.loadSeq) this.loading.set(false);
    }
  }
}
