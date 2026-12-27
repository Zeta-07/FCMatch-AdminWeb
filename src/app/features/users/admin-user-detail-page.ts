import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { AdminConsoleApi } from '../../core/api/admin-console-api';
import { adminErrorMessage } from '../../core/api/admin-auth-api';
import type {
  AdminSafetyCasePage,
  AdminUserDetail,
  AdminUserTournamentPage,
} from '../../core/api/types.gen';
import { AdminShell } from '../../shared/admin/admin-shell';
import { AdminPager } from '../../shared/admin/admin-pager';
import { AdminStatePanel } from '../../shared/admin/admin-state-panel';
import { AdminStatusBadge, type AdminBadgeTone } from '../../shared/admin/admin-status-badge';
import { bindAdminSessionCleanup } from '../../shared/admin/admin-session-cleanup';
import { AdminAvatar } from '../../shared/admin/admin-avatar';
import {
  CASE_CATEGORY_LABELS,
  CASE_STATUS_LABELS,
  CASE_STATUS_TONES,
  formatLocalDateTime,
  PARTICIPATION_STATUS_LABELS,
  TOURNAMENT_FORMAT_LABELS,
  TOURNAMENT_STATUS_LABELS,
  TOURNAMENT_STATUS_TONES,
} from '../../shared/admin/admin-labels';
import { AccessiblePage } from '../../shared/identity/accessible-page';

@Component({
  selector: 'fc-admin-user-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AdminShell,
    AdminPager,
    AdminStatePanel,
    AdminStatusBadge,
    AdminAvatar,
    IonButton,
    RouterLink,
  ],
  template: `
    <fc-admin-shell>
      <nav class="admin-breadcrumb" aria-label="Ruta de navegación">
        <a routerLink="/usuarios">← Volver a usuarios</a>
      </nav>

      @if (loading() && !user()) {
        <fc-admin-state-panel state="loading" message="Cargando ficha de usuario..." />
      } @else if (error() && !user()) {
        <fc-admin-state-panel state="error" [message]="error()" (retry)="load()" />
      } @else if (user(); as u) {
        <section class="admin-page-head">
          <div class="admin-user-cell">
            <fc-admin-avatar [name]="u.username" [url]="u.avatarUrl" size="lg" />
            <div>
              <h1 class="arena-display" tabindex="-1">{{ u.username }}</h1>
              <p class="admin-muted admin-mono">ID público #{{ u.publicNumber }}</p>
            </div>
          </div>
          <fc-admin-status-badge
            [label]="u.emailVerified ? 'Cuenta verificada' : 'Correo pendiente'"
            [tone]="u.emailVerified ? 'success' : 'warning'"
          />
        </section>

        <article class="admin-detail-card">
          <h2>Información general</h2>
          <dl class="admin-kv-list">
            <div>
              <dt>Liga</dt>
              <dd>{{ u.leagueName || 'Sin liga registrada' }}</dd>
            </div>
            <div>
              <dt>Denuncias abiertas / totales</dt>
              <dd class="admin-mono">{{ u.openReportsCount }} / {{ u.totalReportsCount }}</dd>
            </div>
            <div>
              <dt>Torneos vinculados</dt>
              <dd class="admin-mono">
                {{ u.tournamentsCount }} ({{ u.organizedTournamentsCount }} organizados)
              </dd>
            </div>
            <div>
              <dt>Fecha de registro</dt>
              <dd>{{ formatDate(u.createdAt) }}</dd>
            </div>
            <div>
              <dt>Última actualización</dt>
              <dd>{{ formatDate(u.updatedAt) }}</dd>
            </div>
          </dl>
        </article>

        <div class="admin-subtabs" role="tablist" aria-label="Información relacionada del usuario">
          <ion-button
            type="button"
            size="small"
            class="admin-chip-btn"
            [fill]="tab() === 'reports' ? 'solid' : 'outline'"
            role="tab"
            [attr.aria-selected]="tab() === 'reports'"
            (click)="selectTab('reports')"
          >
            Denuncias relacionadas
          </ion-button>
          <ion-button
            type="button"
            size="small"
            class="admin-chip-btn"
            [fill]="tab() === 'tournaments' ? 'solid' : 'outline'"
            role="tab"
            [attr.aria-selected]="tab() === 'tournaments'"
            (click)="selectTab('tournaments')"
          >
            Torneos
          </ion-button>
        </div>

        @if (subError()) {
          <p class="feedback error" role="alert">{{ subError() }}</p>
        }

        @if (tab() === 'reports') {
          @if (reports(); as rep) {
            @if (rep.items.length === 0) {
              <fc-admin-state-panel
                state="empty"
                message="Este usuario no tiene expedientes asociados."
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
                      <th scope="col">Fecha</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (item of rep.items; track item.id) {
                      <tr>
                        <td>
                          <a
                            class="admin-row-link admin-mono"
                            [routerLink]="['/denuncias', item.id]"
                          >
                            {{ item.caseRef }}
                          </a>
                        </td>
                        <td>
                          <fc-admin-status-badge
                            [label]="caseStatusLabel(item.status)"
                            [tone]="caseStatusTone(item.status)"
                          />
                        </td>
                        <td>{{ caseCategoryLabel(item.category) }}</td>
                        <td>{{ formatDate(item.reportCreatedAt) }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
              <fc-admin-pager
                [mode]="reportsCursorMode() ? 'cursor' : 'page'"
                [page]="rep.page"
                [totalPages]="rep.totalPages"
                [limit]="rep.limit"
                [total]="rep.total"
                [count]="rep.items.length"
                [hasPrev]="reportsCursorHistory().length > 0"
                [hasNext]="rep.hasNext"
                [loading]="subLoading()"
                (prev)="prevReportsPage()"
                (next)="nextReportsPage()"
              />
            }
          }
        } @else {
          @if (tournaments(); as tr) {
            @if (tr.items.length === 0) {
              <fc-admin-state-panel
                state="empty"
                message="Este usuario no participa en ningún torneo."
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
                      <th scope="col">Rol y participación</th>
                      <th scope="col">Actualizado</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (t of tr.items; track t.tournamentId) {
                      <tr>
                        <td>
                          <a class="admin-row-link" [routerLink]="['/torneos', t.tournamentId]">
                            {{ t.name || 'Borrador sin nombre' }}
                          </a>
                        </td>
                        <td>{{ formatLabel(t.format) }}</td>
                        <td>
                          <fc-admin-status-badge
                            [label]="tournamentStatusLabel(t.status)"
                            [tone]="tournamentStatusTone(t.status)"
                          />
                        </td>
                        <td>
                          {{
                            t.isOrganizer
                              ? 'Organizador · '
                              : t.isCollaborator
                                ? 'Colaborador · '
                                : ''
                          }}
                          {{ participationLabel(t.participationStatus) }}
                        </td>
                        <td>{{ formatDate(t.updatedAt) }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
              <fc-admin-pager
                [mode]="tournamentsCursorMode() ? 'cursor' : 'page'"
                [page]="tr.page"
                [totalPages]="tr.totalPages"
                [limit]="tr.limit"
                [total]="tr.total"
                [count]="tr.items.length"
                [hasPrev]="tournamentsCursorHistory().length > 0"
                [hasNext]="tr.hasNext"
                [loading]="subLoading()"
                (prev)="prevTournamentsPage()"
                (next)="nextTournamentsPage()"
              />
            }
          }
        }
      }
    </fc-admin-shell>
  `,
})
export class AdminUserDetailPage extends AccessiblePage {
  private readonly api = inject(AdminConsoleApi);
  private readonly route = inject(ActivatedRoute);

  readonly user = signal<AdminUserDetail | null>(null);
  readonly reports = signal<AdminSafetyCasePage | null>(null);
  readonly tournaments = signal<AdminUserTournamentPage | null>(null);
  readonly tab = signal<'reports' | 'tournaments'>('reports');
  readonly reportsPage = signal(1);
  readonly reportsCursorMode = signal(false);
  readonly reportsActiveCursor = signal<string | null>(null);
  readonly reportsCursorHistory = signal<(string | null)[]>([]);
  readonly tournamentsPage = signal(1);
  readonly tournamentsCursorMode = signal(false);
  readonly tournamentsActiveCursor = signal<string | null>(null);
  readonly tournamentsCursorHistory = signal<(string | null)[]>([]);
  readonly loading = signal(false);
  readonly subLoading = signal(false);
  readonly error = signal('');
  readonly subError = signal('');

  private userId = '';
  private loadSeq = 0;
  private subSeq = 0;

  protected readonly formatDate = formatLocalDateTime;

  constructor() {
    super();
    bindAdminSessionCleanup(() => this.clearPrivateState());
  }

  private clearPrivateState() {
    this.loadSeq += 1;
    this.subSeq += 1;
    this.user.set(null);
    this.reports.set(null);
    this.tournaments.set(null);
    this.loading.set(false);
    this.subLoading.set(false);
    this.error.set('');
    this.subError.set('');
    this.reportsPage.set(1);
    this.reportsCursorMode.set(false);
    this.reportsActiveCursor.set(null);
    this.reportsCursorHistory.set([]);
    this.tournamentsPage.set(1);
    this.tournamentsCursorMode.set(false);
    this.tournamentsActiveCursor.set(null);
    this.tournamentsCursorHistory.set([]);
  }

  override ionViewDidEnter() {
    super.ionViewDidEnter();
    this.userId = this.route.snapshot.paramMap.get('id') ?? '';
    this.tab.set('reports');
    this.clearPrivateState();
    void this.load();
  }

  ionViewWillLeave() {
    this.clearPrivateState();
  }

  caseStatusLabel(s: string) {
    return CASE_STATUS_LABELS[s] ?? s;
  }
  caseStatusTone(s: string): AdminBadgeTone {
    return CASE_STATUS_TONES[s] ?? 'neutral';
  }
  caseCategoryLabel(c: string) {
    return CASE_CATEGORY_LABELS[c] ?? c;
  }
  formatLabel(f: string | null) {
    return f ? (TOURNAMENT_FORMAT_LABELS[f] ?? f) : 'Sin formato';
  }
  tournamentStatusLabel(s: string) {
    return TOURNAMENT_STATUS_LABELS[s] ?? s;
  }
  tournamentStatusTone(s: string): AdminBadgeTone {
    return TOURNAMENT_STATUS_TONES[s] ?? 'neutral';
  }
  participationLabel(s: string) {
    return PARTICIPATION_STATUS_LABELS[s] ?? s;
  }

  selectTab(next: 'reports' | 'tournaments') {
    this.tab.set(next);
  }

  private async fetchReportsPage(target: {
    page: number;
    cursorMode: boolean;
    cursor: string | null;
    history: (string | null)[];
  }) {
    const id = this.userId;
    if (!id) return;
    const seq = ++this.subSeq;
    const rootSeq = this.loadSeq;
    this.subLoading.set(true);
    this.subError.set('');
    try {
      const res = await this.api.listUserReports(id, {
        limit: 10,
        ...(target.cursorMode && target.cursor ? { cursor: target.cursor } : { page: target.page }),
      });
      if (seq !== this.subSeq || rootSeq !== this.loadSeq || id !== this.userId) return;
      this.reports.set(res);
      this.reportsPage.set(target.page);
      this.reportsCursorMode.set(target.cursorMode);
      this.reportsActiveCursor.set(target.cursor);
      this.reportsCursorHistory.set(target.history);
    } catch (err) {
      if (seq !== this.subSeq || rootSeq !== this.loadSeq || id !== this.userId) return;
      this.subError.set(adminErrorMessage(err, 'No se pudo cargar la página de denuncias.'));
    } finally {
      if (seq === this.subSeq) this.subLoading.set(false);
    }
  }

  nextReportsPage() {
    const current = this.reports();
    if (!current?.hasNext || this.subLoading()) return;
    if (!this.reportsCursorMode() && this.reportsPage() < 500) {
      void this.fetchReportsPage({
        page: this.reportsPage() + 1,
        cursorMode: false,
        cursor: null,
        history: [],
      });
      return;
    }
    if (current.nextCursor) {
      void this.fetchReportsPage({
        page: this.reportsPage(),
        cursorMode: true,
        cursor: current.nextCursor,
        history: [...this.reportsCursorHistory(), this.reportsActiveCursor()],
      });
    }
  }

  prevReportsPage() {
    if (this.subLoading()) return;
    if (this.reportsCursorMode()) {
      const history = this.reportsCursorHistory();
      if (history.length === 0) return;
      const prev = history[history.length - 1] ?? null;
      const nextHistory = history.slice(0, -1);
      const exitCursor = prev === null && history.length === 1;
      void this.fetchReportsPage({
        page: this.reportsPage(),
        cursorMode: !exitCursor,
        cursor: exitCursor ? null : prev,
        history: nextHistory,
      });
      return;
    }
    if (this.reportsPage() > 1) {
      void this.fetchReportsPage({
        page: this.reportsPage() - 1,
        cursorMode: false,
        cursor: null,
        history: [],
      });
    }
  }

  private async fetchTournamentsPage(target: {
    page: number;
    cursorMode: boolean;
    cursor: string | null;
    history: (string | null)[];
  }) {
    const id = this.userId;
    if (!id) return;
    const seq = ++this.subSeq;
    const rootSeq = this.loadSeq;
    this.subLoading.set(true);
    this.subError.set('');
    try {
      const res = await this.api.listUserTournaments(id, {
        limit: 10,
        ...(target.cursorMode && target.cursor ? { cursor: target.cursor } : { page: target.page }),
      });
      if (seq !== this.subSeq || rootSeq !== this.loadSeq || id !== this.userId) return;
      this.tournaments.set(res);
      this.tournamentsPage.set(target.page);
      this.tournamentsCursorMode.set(target.cursorMode);
      this.tournamentsActiveCursor.set(target.cursor);
      this.tournamentsCursorHistory.set(target.history);
    } catch (err) {
      if (seq !== this.subSeq || rootSeq !== this.loadSeq || id !== this.userId) return;
      this.subError.set(adminErrorMessage(err, 'No se pudo cargar la página de torneos.'));
    } finally {
      if (seq === this.subSeq) this.subLoading.set(false);
    }
  }

  nextTournamentsPage() {
    const current = this.tournaments();
    if (!current?.hasNext || this.subLoading()) return;
    if (!this.tournamentsCursorMode() && this.tournamentsPage() < 500) {
      void this.fetchTournamentsPage({
        page: this.tournamentsPage() + 1,
        cursorMode: false,
        cursor: null,
        history: [],
      });
      return;
    }
    if (current.nextCursor) {
      void this.fetchTournamentsPage({
        page: this.tournamentsPage(),
        cursorMode: true,
        cursor: current.nextCursor,
        history: [...this.tournamentsCursorHistory(), this.tournamentsActiveCursor()],
      });
    }
  }

  prevTournamentsPage() {
    if (this.subLoading()) return;
    if (this.tournamentsCursorMode()) {
      const history = this.tournamentsCursorHistory();
      if (history.length === 0) return;
      const prev = history[history.length - 1] ?? null;
      const nextHistory = history.slice(0, -1);
      const exitCursor = prev === null && history.length === 1;
      void this.fetchTournamentsPage({
        page: this.tournamentsPage(),
        cursorMode: !exitCursor,
        cursor: exitCursor ? null : prev,
        history: nextHistory,
      });
      return;
    }
    if (this.tournamentsPage() > 1) {
      void this.fetchTournamentsPage({
        page: this.tournamentsPage() - 1,
        cursorMode: false,
        cursor: null,
        history: [],
      });
    }
  }

  async load() {
    if (!this.userId) return;
    const seq = ++this.loadSeq;
    this.loading.set(true);
    this.error.set('');
    try {
      const [user, reports, tournaments] = await Promise.all([
        this.api.getUser(this.userId),
        this.api.listUserReports(this.userId, { page: 1, limit: 10 }),
        this.api.listUserTournaments(this.userId, { page: 1, limit: 10 }),
      ]);
      if (seq !== this.loadSeq) return;
      this.user.set(user);
      this.reports.set(reports);
      this.tournaments.set(tournaments);
    } catch (err) {
      if (seq !== this.loadSeq) return;
      this.error.set(adminErrorMessage(err, 'No se pudo cargar la ficha del usuario.'));
    } finally {
      if (seq === this.loadSeq) this.loading.set(false);
    }
  }
}
