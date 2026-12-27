import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonSelect } from '@ionic/angular/ion-select';
import { IonSelectOption } from '@ionic/angular/ion-select-option';
import { AdminConsoleApi } from '../../core/api/admin-console-api';
import { adminErrorMessage } from '../../core/api/admin-auth-api';
import type {
  AdminMatchPage,
  AdminSafetyCasePage,
  AdminTournamentDetail,
  AdminTournamentMemberPage,
} from '../../core/api/types.gen';
import { AdminShell } from '../../shared/admin/admin-shell';
import { AdminFilterShell } from '../../shared/admin/admin-filter-shell';
import { AdminPager } from '../../shared/admin/admin-pager';
import { AdminStatePanel } from '../../shared/admin/admin-state-panel';
import { AdminStatusBadge, type AdminBadgeTone } from '../../shared/admin/admin-status-badge';
import { AdminAvatar } from '../../shared/admin/admin-avatar';
import { bindAdminSessionCleanup } from '../../shared/admin/admin-session-cleanup';
import {
  CASE_CATEGORY_LABELS,
  CASE_STATUS_LABELS,
  CASE_STATUS_TONES,
  formatLocalDateTime,
  MATCH_STATUS_LABELS,
  MATCH_STATUS_TONES,
  matchLegLabel,
  matchStageLabel,
  PARTICIPATION_STATUS_LABELS,
  TOURNAMENT_FORMAT_LABELS,
  TOURNAMENT_STATUS_LABELS,
  TOURNAMENT_STATUS_TONES,
} from '../../shared/admin/admin-labels';
import { AccessiblePage } from '../../shared/identity/accessible-page';

@Component({
  selector: 'fc-admin-tournament-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AdminShell,
    AdminFilterShell,
    AdminPager,
    AdminStatePanel,
    AdminStatusBadge,
    AdminAvatar,
    IonButton,
    IonSelect,
    IonSelectOption,
    RouterLink,
  ],
  template: `
    <fc-admin-shell>
      <nav class="admin-breadcrumb" aria-label="Ruta de navegación">
        <a routerLink="/torneos">← Volver a torneos</a>
      </nav>

      @if (loading() && !tournament()) {
        <fc-admin-state-panel state="loading" message="Cargando ficha del torneo..." />
      } @else if (error() && !tournament()) {
        <fc-admin-state-panel state="error" [message]="error()" (retry)="load()" />
      } @else if (tournament(); as t) {
        <section class="admin-page-head">
          <div>
            <h1 class="arena-display" tabindex="-1">{{ t.name || 'Borrador sin nombre' }}</h1>
            <p class="admin-muted">
              Consulta deportiva en solo lectura · {{ formatLabel(t.format) }}
            </p>
          </div>
          <fc-admin-status-badge
            [label]="tournamentStatusLabel(t.status)"
            [tone]="tournamentStatusTone(t.status)"
          />
        </section>

        <section class="admin-detail-grid">
          <article class="admin-detail-card">
            <h2>Configuración y estado</h2>
            <dl class="admin-kv-list">
              <div>
                <dt>Participantes activos</dt>
                <dd class="admin-mono">
                  {{ t.activeParticipantsCount }} / {{ t.maxParticipants ?? '—' }}
                </dd>
              </div>
              <div>
                <dt>Modalidad de avance</dt>
                <dd>
                  {{
                    t.advanceMode === 'free'
                      ? 'Ritmo libre'
                      : t.advanceMode === 'rounds'
                        ? 'Por jornadas'
                        : 'No aplica'
                  }}
                </dd>
              </div>
              <div>
                <dt>Partidos / en disputa</dt>
                <dd class="admin-mono">{{ t.matchesCount }} / {{ t.disputedMatchesCount }}</dd>
              </div>
              <div>
                <dt>Denuncias abiertas</dt>
                <dd class="admin-mono">{{ t.openReportsCount }}</dd>
              </div>
            </dl>
            @if (t.description) {
              <p class="admin-snapshot-quote">{{ t.description }}</p>
            }
          </article>

          <article class="admin-detail-card">
            <h2>Organización</h2>
            <div>
              <p class="admin-field-help">Organizador</p>
              <div class="admin-user-cell">
                <fc-admin-avatar [name]="t.organizer.username" [url]="t.organizer.avatarUrl" />
                <a class="admin-row-link" [routerLink]="['/usuarios', t.organizer.id]">
                  {{ t.organizer.username }} (#{{ t.organizer.publicNumber }})
                </a>
              </div>
            </div>
            <div>
              <p class="admin-field-help">Colaboradores ({{ t.collaboratorsCount }})</p>
              @if (t.collaborators.length === 0) {
                <p class="admin-muted">Sin colaboradores asignados.</p>
              } @else {
                @for (col of t.collaborators; track col.id) {
                  <div class="admin-user-cell">
                    <fc-admin-avatar [name]="col.username" [url]="col.avatarUrl" />
                    <a class="admin-row-link" [routerLink]="['/usuarios', col.id]">
                      {{ col.username }} (#{{ col.publicNumber }})
                    </a>
                  </div>
                }
              }
            </div>
          </article>
        </section>

        <div class="admin-subtabs" role="tablist" aria-label="Secciones del torneo">
          <ion-button
            type="button"
            size="small"
            class="admin-chip-btn"
            [fill]="tab() === 'matches' ? 'solid' : 'outline'"
            role="tab"
            [attr.aria-selected]="tab() === 'matches'"
            (click)="tab.set('matches')"
          >
            Partidos
          </ion-button>
          <ion-button
            type="button"
            size="small"
            class="admin-chip-btn"
            [fill]="tab() === 'members' ? 'solid' : 'outline'"
            role="tab"
            [attr.aria-selected]="tab() === 'members'"
            (click)="tab.set('members')"
          >
            Participantes
          </ion-button>
          <ion-button
            type="button"
            size="small"
            class="admin-chip-btn"
            [fill]="tab() === 'reports' ? 'solid' : 'outline'"
            role="tab"
            [attr.aria-selected]="tab() === 'reports'"
            (click)="tab.set('reports')"
          >
            Denuncias
          </ion-button>
        </div>

        @if (subError()) {
          <p class="feedback error" role="alert">{{ subError() }}</p>
        }

        @if (tab() === 'matches' && matches(); as mPage) {
          <fc-admin-filter-shell
            label="Filtros de partidos"
            [activeCount]="activeMatchFiltersCount()"
          >
            <form class="admin-filter-bar" (submit)="applyMatchFilters($event)">
              <ion-select
                fill="outline"
                label="Estado"
                labelPlacement="stacked"
                interface="popover"
                [interfaceOptions]="{ cssClass: 'admin-select-popover' }"
                [value]="matchStatus()"
                (ionChange)="matchStatus.set(($event.detail.value ?? 'all').toString())"
              >
                <ion-select-option value="all">Todos</ion-select-option>
                <ion-select-option value="disputed">En disputa</ion-select-option>
                <ion-select-option value="reported">Reportado</ion-select-option>
                <ion-select-option value="confirmed">Confirmado</ion-select-option>
                <ion-select-option value="pending">Pendiente</ion-select-option>
                <ion-select-option value="blocked">Bloqueado</ion-select-option>
                <ion-select-option value="cancelled">Cancelado</ion-select-option>
                <ion-select-option value="wo">W.O.</ion-select-option>
              </ion-select>

              @if (t.format === 'league' || t.format === 'groups') {
                <ion-select
                  fill="outline"
                  label="Fase"
                  labelPlacement="stacked"
                  interface="popover"
                  [interfaceOptions]="{ cssClass: 'admin-select-popover' }"
                  [value]="matchPhase()"
                  (ionChange)="onMatchPhaseChange(($event.detail.value ?? 'all').toString())"
                >
                  <ion-select-option value="all">Todas las fases</ion-select-option>
                  <ion-select-option value="regular">
                    {{ t.format === 'groups' ? 'Fase de grupos' : 'Fase regular' }}
                  </ion-select-option>
                  <ion-select-option value="knockout">Eliminatorias</ion-select-option>
                </ion-select>
              }

              @if (t.format !== null) {
                <ion-select
                  fill="outline"
                  [label]="roundFilterLabel()"
                  labelPlacement="stacked"
                  interface="popover"
                  [interfaceOptions]="{ cssClass: 'admin-select-popover' }"
                  [disabled]="roundFilterDisabled()"
                  [placeholder]="roundFilterDisabled() ? 'Elige primero una fase' : 'Todas'"
                  [value]="matchRound()"
                  (ionChange)="matchRound.set(($event.detail.value ?? '').toString())"
                >
                  <ion-select-option value="">
                    {{ roundFilterDisabled() ? 'Elige primero una fase' : 'Todas' }}
                  </ion-select-option>
                  @for (opt of roundOptions(); track opt.value) {
                    <ion-select-option [value]="opt.value">{{ opt.label }}</ion-select-option>
                  }
                </ion-select>
              }

              <div class="admin-filter-actions">
                <ion-button
                  type="submit"
                  size="small"
                  class="admin-action-btn"
                  [disabled]="subLoading()"
                >
                  Aplicar
                </ion-button>
                <ion-button
                  type="button"
                  fill="outline"
                  size="small"
                  class="admin-action-btn"
                  [disabled]="subLoading()"
                  (click)="resetMatchFilters()"
                >
                  Limpiar
                </ion-button>
              </div>
            </form>
          </fc-admin-filter-shell>

          @if (mPage.items.length === 0) {
            <fc-admin-state-panel
              state="empty"
              message="No hay partidos que coincidan con los filtros seleccionados."
            />
          } @else {
            <p class="admin-table-scroll-hint" aria-hidden="true">
              Desliza horizontalmente para ver todas las columnas →
            </p>
            <div class="admin-table-wrap">
              <table class="admin-table">
                <thead>
                  <tr>
                    <th scope="col">Cruce</th>
                    <th scope="col">Fase / Jornada</th>
                    <th scope="col">Estado</th>
                    <th scope="col">Marcador confirmado</th>
                    <th scope="col">Marcador reportado</th>
                    <th scope="col">Detalle</th>
                  </tr>
                </thead>
                <tbody>
                  @for (m of mPage.items; track m.id) {
                    <tr>
                      <td>
                        {{ m.homeUser?.username || 'Por definir' }} vs
                        {{ m.awayUser?.username || 'Por definir' }}
                      </td>
                      <td>
                        {{ stageLabel(m.phase, m.roundNumber, m.groupNumber, t.format) }}
                        @if (m.phase === 'knockout') {
                          · {{ legLabel(m.leg, m.phase) }}
                        }
                      </td>
                      <td>
                        <fc-admin-status-badge
                          [label]="matchStatusLabel(m.status)"
                          [tone]="matchStatusTone(m.status)"
                        />
                      </td>
                      <td class="admin-mono">
                        {{
                          m.confirmedHomeScore !== null && m.confirmedAwayScore !== null
                            ? m.confirmedHomeScore + ' - ' + m.confirmedAwayScore
                            : 'Sin confirmar'
                        }}
                      </td>
                      <td class="admin-mono">
                        {{
                          m.reportedHomeScore !== null && m.reportedAwayScore !== null
                            ? m.reportedHomeScore + ' - ' + m.reportedAwayScore
                            : '—'
                        }}
                      </td>
                      <td>
                        <a
                          class="admin-row-link"
                          [routerLink]="['/torneos', t.id, 'partidos', m.id]"
                        >
                          Consultar
                        </a>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <fc-admin-pager
              [mode]="matchesCursorMode() ? 'cursor' : 'page'"
              [page]="mPage.page"
              [totalPages]="mPage.totalPages"
              [limit]="mPage.limit"
              [total]="mPage.total"
              [count]="mPage.items.length"
              [hasPrev]="matchesCursorHistory().length > 0"
              [hasNext]="mPage.hasNext"
              [loading]="subLoading()"
              (prev)="prevMatchesPage()"
              (next)="nextMatchesPage()"
            />
          }
        }

        @if (tab() === 'members' && members(); as memPage) {
          @if (memPage.items.length === 0) {
            <fc-admin-state-panel state="empty" message="No hay miembros registrados." />
          } @else {
            <p class="admin-table-scroll-hint" aria-hidden="true">
              Desliza horizontalmente para ver todas las columnas →
            </p>
            <div class="admin-table-wrap">
              <table class="admin-table">
                <thead>
                  <tr>
                    <th scope="col">Usuario</th>
                    <th scope="col">Rol</th>
                    <th scope="col">Participación</th>
                    <th scope="col">Alta</th>
                  </tr>
                </thead>
                <tbody>
                  @for (m of memPage.items; track m.memberId) {
                    <tr>
                      <td>
                        <div class="admin-user-cell">
                          <fc-admin-avatar [name]="m.user.username" [url]="m.user.avatarUrl" />
                          <a class="admin-row-link" [routerLink]="['/usuarios', m.user.id]">
                            {{ m.user.username }} (#{{ m.user.publicNumber }})
                          </a>
                        </div>
                      </td>
                      <td>
                        {{
                          m.isOrganizer
                            ? 'Organizador'
                            : m.isCollaborator
                              ? 'Colaborador'
                              : 'Participante'
                        }}
                      </td>
                      <td>{{ participationLabel(m.participationStatus) }}</td>
                      <td>{{ formatDate(m.createdAt) }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <fc-admin-pager
              [mode]="membersCursorMode() ? 'cursor' : 'page'"
              [page]="memPage.page"
              [totalPages]="memPage.totalPages"
              [limit]="memPage.limit"
              [total]="memPage.total"
              [count]="memPage.items.length"
              [hasPrev]="membersCursorHistory().length > 0"
              [hasNext]="memPage.hasNext"
              [loading]="subLoading()"
              (prev)="prevMembersPage()"
              (next)="nextMembersPage()"
            />
          }
        }

        @if (tab() === 'reports' && reports(); as rPage) {
          @if (rPage.items.length === 0) {
            <fc-admin-state-panel
              state="empty"
              message="Este torneo no tiene denuncias asociadas."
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
                    <th scope="col">Recibida</th>
                  </tr>
                </thead>
                <tbody>
                  @for (c of rPage.items; track c.id) {
                    <tr>
                      <td>
                        <a class="admin-row-link admin-mono" [routerLink]="['/denuncias', c.id]">
                          {{ c.caseRef }}
                        </a>
                      </td>
                      <td>
                        <fc-admin-status-badge
                          [label]="caseStatusLabel(c.status)"
                          [tone]="caseStatusTone(c.status)"
                        />
                      </td>
                      <td>{{ caseCategoryLabel(c.category) }}</td>
                      <td>{{ formatDate(c.reportCreatedAt) }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <fc-admin-pager
              [mode]="reportsCursorMode() ? 'cursor' : 'page'"
              [page]="rPage.page"
              [totalPages]="rPage.totalPages"
              [limit]="rPage.limit"
              [total]="rPage.total"
              [count]="rPage.items.length"
              [hasPrev]="reportsCursorHistory().length > 0"
              [hasNext]="rPage.hasNext"
              [loading]="subLoading()"
              (prev)="prevReportsPage()"
              (next)="nextReportsPage()"
            />
          }
        }
      }
    </fc-admin-shell>
  `,
})
export class AdminTournamentDetailPage extends AccessiblePage {
  private readonly api = inject(AdminConsoleApi);
  private readonly route = inject(ActivatedRoute);

  readonly tournament = signal<AdminTournamentDetail | null>(null);
  readonly matches = signal<AdminMatchPage | null>(null);
  readonly members = signal<AdminTournamentMemberPage | null>(null);
  readonly reports = signal<AdminSafetyCasePage | null>(null);
  readonly tab = signal<'matches' | 'members' | 'reports'>('matches');
  readonly matchStatus = signal('all');
  readonly matchPhase = signal('all');
  readonly matchRound = signal('');
  private readonly appliedMatchFilters = signal({
    status: 'all',
    phase: 'all',
    round: '',
  });
  readonly matchesPage = signal(1);
  readonly matchesCursorMode = signal(false);
  readonly matchesActiveCursor = signal<string | null>(null);
  readonly matchesCursorHistory = signal<(string | null)[]>([]);
  readonly membersPage = signal(1);
  readonly membersCursorMode = signal(false);
  readonly membersActiveCursor = signal<string | null>(null);
  readonly membersCursorHistory = signal<(string | null)[]>([]);
  readonly reportsPage = signal(1);
  readonly reportsCursorMode = signal(false);
  readonly reportsActiveCursor = signal<string | null>(null);
  readonly reportsCursorHistory = signal<(string | null)[]>([]);
  readonly loading = signal(false);
  readonly subLoading = signal(false);
  readonly error = signal('');
  readonly subError = signal('');

  private tournamentId = '';
  private loadSeq = 0;
  private subSeq = 0;

  protected readonly formatDate = formatLocalDateTime;
  protected readonly stageLabel = matchStageLabel;
  protected readonly legLabel = matchLegLabel;

  constructor() {
    super();
    bindAdminSessionCleanup(() => this.clearPrivateState());
  }

  readonly activeMatchFiltersCount = computed(() => {
    let n = 0;
    if (this.matchStatus() !== 'all') n += 1;
    if (this.matchPhase() !== 'all') n += 1;
    if (this.matchRound()) n += 1;
    return n;
  });

  readonly roundFilterDisabled = computed(() => {
    const fmt = this.tournament()?.format;
    return (fmt === 'league' || fmt === 'groups') && this.matchPhase() === 'all';
  });

  readonly roundFilterLabel = computed(() => {
    const fmt = this.tournament()?.format;
    if (fmt === 'knockout' || this.matchPhase() === 'knockout') return 'Ronda';
    if (fmt === 'league' || fmt === 'groups') return 'Jornada';
    return 'Ronda';
  });

  readonly roundOptions = computed(() => {
    const t = this.tournament();
    const fmt = t?.format;
    const phase = this.matchPhase();
    if (!fmt) return [];
    if ((fmt === 'league' || fmt === 'groups') && phase === 'all') return [];

    let max = 0;
    let prefix = 'Ronda';
    if (fmt === 'knockout') {
      max = 6;
      prefix = 'Ronda';
    } else if (fmt === 'league') {
      if (phase === 'knockout') {
        max = t?.maxParticipants && t.maxParticipants <= 12 ? 2 : 3;
        prefix = 'Ronda';
      } else {
        const cap = t?.maxParticipants ?? 20;
        max = Math.min(19, cap % 2 === 0 ? cap - 1 : cap);
        prefix = 'Jornada';
      }
    } else if (fmt === 'groups') {
      if (phase === 'knockout') {
        max = 4;
        prefix = 'Ronda';
      } else {
        max = 3;
        prefix = 'Jornada';
      }
    }
    return Array.from({ length: max }, (_, idx) => ({
      value: String(idx + 1),
      label: `${prefix} ${idx + 1}`,
    }));
  });

  private clearPrivateState() {
    this.loadSeq += 1;
    this.subSeq += 1;
    this.tournament.set(null);
    this.matches.set(null);
    this.members.set(null);
    this.reports.set(null);
    this.loading.set(false);
    this.subLoading.set(false);
    this.error.set('');
    this.subError.set('');
    this.matchesPage.set(1);
    this.matchesCursorMode.set(false);
    this.matchesActiveCursor.set(null);
    this.matchesCursorHistory.set([]);
    this.membersPage.set(1);
    this.membersCursorMode.set(false);
    this.membersActiveCursor.set(null);
    this.membersCursorHistory.set([]);
    this.reportsPage.set(1);
    this.reportsCursorMode.set(false);
    this.reportsActiveCursor.set(null);
    this.reportsCursorHistory.set([]);
  }

  override ionViewDidEnter() {
    super.ionViewDidEnter();
    this.tournamentId = this.route.snapshot.paramMap.get('id') ?? '';
    this.tab.set('matches');
    this.matchStatus.set('all');
    this.matchPhase.set('all');
    this.matchRound.set('');
    this.appliedMatchFilters.set({ status: 'all', phase: 'all', round: '' });
    this.clearPrivateState();
    void this.load();
  }

  ionViewWillLeave() {
    this.clearPrivateState();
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
  matchStatusLabel(s: string) {
    return MATCH_STATUS_LABELS[s] ?? s;
  }
  matchStatusTone(s: string): AdminBadgeTone {
    return MATCH_STATUS_TONES[s] ?? 'neutral';
  }
  participationLabel(s: string) {
    return PARTICIPATION_STATUS_LABELS[s] ?? s;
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

  onMatchPhaseChange(next: string) {
    this.matchPhase.set(next);
    this.matchRound.set('');
  }

  applyMatchFilters(event: Event) {
    event.preventDefault();
    const nextFilters = {
      status: this.matchStatus(),
      phase: this.matchPhase(),
      round: this.roundFilterDisabled() ? '' : this.matchRound(),
    };
    this.matchRound.set(nextFilters.round);
    this.appliedMatchFilters.set(nextFilters);
    void this.fetchMatchesPage({
      page: 1,
      cursorMode: false,
      cursor: null,
      history: [],
    });
  }

  resetMatchFilters() {
    this.matchStatus.set('all');
    this.matchPhase.set('all');
    this.matchRound.set('');
    this.appliedMatchFilters.set({ status: 'all', phase: 'all', round: '' });
    void this.fetchMatchesPage({
      page: 1,
      cursorMode: false,
      cursor: null,
      history: [],
    });
  }

  private async fetchMatchesPage(target: {
    page: number;
    cursorMode: boolean;
    cursor: string | null;
    history: (string | null)[];
  }) {
    const id = this.tournamentId;
    if (!id) return;
    const seq = ++this.subSeq;
    const rootSeq = this.loadSeq;
    const f = this.appliedMatchFilters();
    this.subLoading.set(true);
    this.subError.set('');
    try {
      const roundNum = Number.parseInt(f.round, 10);
      const res = await this.api.listTournamentMatches(id, {
        limit: 10,
        status: f.status,
        phase: f.phase,
        ...(Number.isInteger(roundNum) && roundNum >= 1 ? { round: roundNum } : {}),
        ...(target.cursorMode && target.cursor ? { cursor: target.cursor } : { page: target.page }),
      });
      if (seq !== this.subSeq || rootSeq !== this.loadSeq || id !== this.tournamentId) return;
      this.matches.set(res);
      this.matchesPage.set(target.page);
      this.matchesCursorMode.set(target.cursorMode);
      this.matchesActiveCursor.set(target.cursor);
      this.matchesCursorHistory.set(target.history);
    } catch (err) {
      if (seq !== this.subSeq || rootSeq !== this.loadSeq || id !== this.tournamentId) return;
      this.subError.set(adminErrorMessage(err, 'No se pudieron cargar los partidos del torneo.'));
    } finally {
      if (seq === this.subSeq) this.subLoading.set(false);
    }
  }

  nextMatchesPage() {
    const current = this.matches();
    if (!current?.hasNext || this.subLoading()) return;
    if (!this.matchesCursorMode() && this.matchesPage() < 500) {
      void this.fetchMatchesPage({
        page: this.matchesPage() + 1,
        cursorMode: false,
        cursor: null,
        history: [],
      });
      return;
    }
    if (current.nextCursor) {
      void this.fetchMatchesPage({
        page: this.matchesPage(),
        cursorMode: true,
        cursor: current.nextCursor,
        history: [...this.matchesCursorHistory(), this.matchesActiveCursor()],
      });
    }
  }

  prevMatchesPage() {
    if (this.subLoading()) return;
    if (this.matchesCursorMode()) {
      const history = this.matchesCursorHistory();
      if (history.length === 0) return;
      const prev = history[history.length - 1] ?? null;
      const nextHistory = history.slice(0, -1);
      const exitCursor = prev === null && history.length === 1;
      void this.fetchMatchesPage({
        page: this.matchesPage(),
        cursorMode: !exitCursor,
        cursor: exitCursor ? null : prev,
        history: nextHistory,
      });
      return;
    }
    if (this.matchesPage() > 1) {
      void this.fetchMatchesPage({
        page: this.matchesPage() - 1,
        cursorMode: false,
        cursor: null,
        history: [],
      });
    }
  }

  private async fetchMembersPage(target: {
    page: number;
    cursorMode: boolean;
    cursor: string | null;
    history: (string | null)[];
  }) {
    const id = this.tournamentId;
    if (!id) return;
    const seq = ++this.subSeq;
    const rootSeq = this.loadSeq;
    this.subLoading.set(true);
    this.subError.set('');
    try {
      const res = await this.api.listTournamentMembers(id, {
        limit: 10,
        ...(target.cursorMode && target.cursor ? { cursor: target.cursor } : { page: target.page }),
      });
      if (seq !== this.subSeq || rootSeq !== this.loadSeq || id !== this.tournamentId) return;
      this.members.set(res);
      this.membersPage.set(target.page);
      this.membersCursorMode.set(target.cursorMode);
      this.membersActiveCursor.set(target.cursor);
      this.membersCursorHistory.set(target.history);
    } catch (err) {
      if (seq !== this.subSeq || rootSeq !== this.loadSeq || id !== this.tournamentId) return;
      this.subError.set(adminErrorMessage(err, 'No se pudieron cargar los miembros del torneo.'));
    } finally {
      if (seq === this.subSeq) this.subLoading.set(false);
    }
  }

  nextMembersPage() {
    const current = this.members();
    if (!current?.hasNext || this.subLoading()) return;
    if (!this.membersCursorMode() && this.membersPage() < 500) {
      void this.fetchMembersPage({
        page: this.membersPage() + 1,
        cursorMode: false,
        cursor: null,
        history: [],
      });
      return;
    }
    if (current.nextCursor) {
      void this.fetchMembersPage({
        page: this.membersPage(),
        cursorMode: true,
        cursor: current.nextCursor,
        history: [...this.membersCursorHistory(), this.membersActiveCursor()],
      });
    }
  }

  prevMembersPage() {
    if (this.subLoading()) return;
    if (this.membersCursorMode()) {
      const history = this.membersCursorHistory();
      if (history.length === 0) return;
      const prev = history[history.length - 1] ?? null;
      const nextHistory = history.slice(0, -1);
      const exitCursor = prev === null && history.length === 1;
      void this.fetchMembersPage({
        page: this.membersPage(),
        cursorMode: !exitCursor,
        cursor: exitCursor ? null : prev,
        history: nextHistory,
      });
      return;
    }
    if (this.membersPage() > 1) {
      void this.fetchMembersPage({
        page: this.membersPage() - 1,
        cursorMode: false,
        cursor: null,
        history: [],
      });
    }
  }

  private async fetchReportsPage(target: {
    page: number;
    cursorMode: boolean;
    cursor: string | null;
    history: (string | null)[];
  }) {
    const id = this.tournamentId;
    if (!id) return;
    const seq = ++this.subSeq;
    const rootSeq = this.loadSeq;
    this.subLoading.set(true);
    this.subError.set('');
    try {
      const res = await this.api.listTournamentReports(id, {
        limit: 10,
        ...(target.cursorMode && target.cursor ? { cursor: target.cursor } : { page: target.page }),
      });
      if (seq !== this.subSeq || rootSeq !== this.loadSeq || id !== this.tournamentId) return;
      this.reports.set(res);
      this.reportsPage.set(target.page);
      this.reportsCursorMode.set(target.cursorMode);
      this.reportsActiveCursor.set(target.cursor);
      this.reportsCursorHistory.set(target.history);
    } catch (err) {
      if (seq !== this.subSeq || rootSeq !== this.loadSeq || id !== this.tournamentId) return;
      this.subError.set(adminErrorMessage(err, 'No se pudieron cargar las denuncias del torneo.'));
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

  async load() {
    if (!this.tournamentId) return;
    const seq = ++this.loadSeq;
    this.loading.set(true);
    this.error.set('');
    try {
      const [t, m, mem, rep] = await Promise.all([
        this.api.getTournament(this.tournamentId),
        this.api.listTournamentMatches(this.tournamentId, { page: 1, limit: 10 }),
        this.api.listTournamentMembers(this.tournamentId, { page: 1, limit: 10 }),
        this.api.listTournamentReports(this.tournamentId, { page: 1, limit: 10 }),
      ]);
      if (seq !== this.loadSeq) return;
      this.tournament.set(t);
      this.matches.set(m);
      this.members.set(mem);
      this.reports.set(rep);
    } catch (err) {
      if (seq !== this.loadSeq) return;
      this.error.set(adminErrorMessage(err, 'No se pudo cargar el detalle del torneo.'));
    } finally {
      if (seq === this.loadSeq) this.loading.set(false);
    }
  }
}
