import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { AdminConsoleApi } from '../../core/api/admin-console-api';
import { adminErrorMessage } from '../../core/api/admin-auth-api';
import type {
  AdminMatchPage,
  AdminSafetyCasePage,
  AdminTournamentDetail,
  AdminTournamentMemberPage,
} from '../../core/api/types.gen';
import { AdminShell } from '../../shared/admin/admin-shell';
import { AdminPager } from '../../shared/admin/admin-pager';
import { AdminStatePanel } from '../../shared/admin/admin-state-panel';
import { AdminStatusBadge, type AdminBadgeTone } from '../../shared/admin/admin-status-badge';
import { AdminAvatar } from '../../shared/admin/admin-avatar';
import {
  CASE_CATEGORY_LABELS,
  CASE_STATUS_LABELS,
  CASE_STATUS_TONES,
  formatLocalDateTime,
  MATCH_STATUS_LABELS,
  MATCH_STATUS_TONES,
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

        @if (tab() === 'matches' && matches(); as mPage) {
          @if (mPage.items.length === 0) {
            <fc-admin-state-panel
              state="empty"
              message="Este torneo aún no tiene partidos generados."
            />
          } @else {
            <div class="admin-table-wrap">
              <table class="admin-table">
                <thead>
                  <tr>
                    <th scope="col">Cruce</th>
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
              mode="page"
              [page]="mPage.page"
              [limit]="mPage.limit"
              [total]="mPage.total"
              [count]="mPage.items.length"
              [hasNext]="mPage.hasNext"
              [loading]="subLoading()"
              (prev)="changeMatchesPage(-1)"
              (next)="changeMatchesPage(1)"
            />
          }
        }

        @if (tab() === 'members' && members(); as memPage) {
          @if (memPage.items.length === 0) {
            <fc-admin-state-panel state="empty" message="No hay miembros registrados." />
          } @else {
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
              mode="page"
              [page]="memPage.page"
              [limit]="memPage.limit"
              [total]="memPage.total"
              [count]="memPage.items.length"
              [hasNext]="memPage.hasNext"
              [loading]="subLoading()"
              (prev)="changeMembersPage(-1)"
              (next)="changeMembersPage(1)"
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
              mode="page"
              [page]="rPage.page"
              [limit]="rPage.limit"
              [total]="rPage.total"
              [count]="rPage.items.length"
              [hasNext]="rPage.hasNext"
              [loading]="subLoading()"
              (prev)="changeReportsPage(-1)"
              (next)="changeReportsPage(1)"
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
  readonly matchesPage = signal(1);
  readonly membersPage = signal(1);
  readonly reportsPage = signal(1);
  readonly loading = signal(false);
  readonly subLoading = signal(false);
  readonly error = signal('');

  private tournamentId = '';
  private loadSeq = 0;

  protected readonly formatDate = formatLocalDateTime;

  override ionViewDidEnter() {
    super.ionViewDidEnter();
    this.tournamentId = this.route.snapshot.paramMap.get('id') ?? '';
    this.tab.set('matches');
    this.matchesPage.set(1);
    this.membersPage.set(1);
    this.reportsPage.set(1);
    void this.load();
  }

  ionViewWillLeave() {
    this.loadSeq += 1;
    this.tournament.set(null);
    this.matches.set(null);
    this.members.set(null);
    this.reports.set(null);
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

  async changeMatchesPage(delta: number) {
    const next = Math.max(1, this.matchesPage() + delta);
    this.matchesPage.set(next);
    this.subLoading.set(true);
    try {
      this.matches.set(
        await this.api.listTournamentMatches(this.tournamentId, { page: next, limit: 10 }),
      );
    } finally {
      this.subLoading.set(false);
    }
  }

  async changeMembersPage(delta: number) {
    const next = Math.max(1, this.membersPage() + delta);
    this.membersPage.set(next);
    this.subLoading.set(true);
    try {
      this.members.set(
        await this.api.listTournamentMembers(this.tournamentId, { page: next, limit: 10 }),
      );
    } finally {
      this.subLoading.set(false);
    }
  }

  async changeReportsPage(delta: number) {
    const next = Math.max(1, this.reportsPage() + delta);
    this.reportsPage.set(next);
    this.subLoading.set(true);
    try {
      this.reports.set(
        await this.api.listTournamentReports(this.tournamentId, { page: next, limit: 10 }),
      );
    } finally {
      this.subLoading.set(false);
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
