import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AdminConsoleApi } from '../../core/api/admin-console-api';
import { adminErrorMessage } from '../../core/api/admin-auth-api';
import type { AdminMatchDetail } from '../../core/api/types.gen';
import { AdminShell } from '../../shared/admin/admin-shell';
import { AdminStatePanel } from '../../shared/admin/admin-state-panel';
import { AdminStatusBadge, type AdminBadgeTone } from '../../shared/admin/admin-status-badge';
import { bindAdminSessionCleanup } from '../../shared/admin/admin-session-cleanup';
import {
  formatLocalDateTime,
  MATCH_STATUS_LABELS,
  MATCH_STATUS_TONES,
  matchLegLabel,
  matchStageLabel,
  TOURNAMENT_STATUS_LABELS,
} from '../../shared/admin/admin-labels';
import { AccessiblePage } from '../../shared/identity/accessible-page';

@Component({
  selector: 'fc-admin-match-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AdminShell, AdminStatePanel, AdminStatusBadge, RouterLink],
  template: `
    <fc-admin-shell>
      <nav class="admin-breadcrumb" aria-label="Ruta de navegación">
        @if (match(); as m) {
          <a [routerLink]="['/torneos', m.tournamentId]">← Volver al torneo</a>
        } @else {
          <a routerLink="/partidos">← Volver a partidos</a>
        }
      </nav>

      @if (loading() && !match()) {
        <fc-admin-state-panel state="loading" message="Cargando ficha del partido..." />
      } @else if (error() && !match()) {
        <fc-admin-state-panel state="error" [message]="error()" (retry)="load()" />
      } @else if (match(); as m) {
        <section class="admin-page-head">
          <div>
            <h1 class="arena-display" tabindex="-1">
              {{ m.homeUser?.username || 'Por definir' }} vs
              {{ m.awayUser?.username || 'Por definir' }}
            </h1>
            <p class="admin-muted">
              Supervisión deportiva en solo lectura ·
              {{ stageLabel(m.phase, m.roundNumber, m.groupNumber, m.tournamentFormat) }} ·
              {{ legLabel(m.leg, m.phase) }}
            </p>
          </div>
          <fc-admin-status-badge
            [label]="matchStatusLabel(m.status)"
            [tone]="matchStatusTone(m.status)"
          />
        </section>

        <section class="admin-detail-grid">
          <article class="admin-detail-card">
            <h2>Resultado y estado</h2>
            <dl class="admin-kv-list">
              <div>
                <dt>Torneo</dt>
                <dd>
                  <a class="admin-row-link" [routerLink]="['/torneos', m.tournamentId]">
                    {{ m.tournamentName || 'Ver torneo' }}
                  </a>
                </dd>
              </div>
              <div>
                <dt>Estado del torneo</dt>
                <dd>{{ tournamentStatusLabel(m.tournamentStatus) }}</dd>
              </div>
              <div>
                <dt>Fase y jornada</dt>
                <dd>{{ stageLabel(m.phase, m.roundNumber, m.groupNumber, m.tournamentFormat) }}</dd>
              </div>
              <div>
                <dt>Instancia del cruce</dt>
                <dd>{{ legLabel(m.leg, m.phase) }}</dd>
              </div>
              <div>
                <dt>Marcador confirmado</dt>
                <dd class="admin-mono">
                  {{
                    m.confirmedHomeScore !== null && m.confirmedAwayScore !== null
                      ? m.confirmedHomeScore + ' - ' + m.confirmedAwayScore
                      : 'Sin confirmar'
                  }}
                </dd>
              </div>
              <div>
                <dt>Marcador reportado</dt>
                <dd class="admin-mono">
                  {{
                    m.reportedHomeScore !== null && m.reportedAwayScore !== null
                      ? m.reportedHomeScore + ' - ' + m.reportedAwayScore
                      : 'Sin reporte'
                  }}
                </dd>
              </div>
              <div>
                <dt>Confirmado el</dt>
                <dd>{{ formatDate(m.confirmedAt) }}</dd>
              </div>
              <div>
                <dt>Reportado el</dt>
                <dd>{{ formatDate(m.reportedAt) }}</dd>
              </div>
            </dl>
          </article>

          <article class="admin-detail-card">
            <h2>Disputa y metadatos</h2>
            <dl class="admin-kv-list">
              <div>
                <dt>Disputa activa</dt>
                <dd>{{ m.hasActiveDispute ? 'Sí' : 'No' }}</dd>
              </div>
              <div>
                <dt>Evidencias asociadas</dt>
                <dd class="admin-mono">{{ m.evidenceCount }}</dd>
              </div>
              <div>
                <dt>Denuncias vinculadas</dt>
                <dd class="admin-mono">{{ m.relatedReportsCount }}</dd>
              </div>
              <div>
                <dt>Apertura de disputa</dt>
                <dd>{{ formatDate(m.disputeOpenedAt) }}</dd>
              </div>
              <div>
                <dt>Resolución de disputa</dt>
                <dd>{{ formatDate(m.disputeResolvedAt) }}</dd>
              </div>
            </dl>
            @if (m.disputeReason) {
              <div>
                <p class="admin-field-help">Motivo de disputa</p>
                <p class="admin-snapshot-quote">{{ m.disputeReason }}</p>
              </div>
            }
          </article>
        </section>
      }
    </fc-admin-shell>
  `,
})
export class AdminMatchDetailPage extends AccessiblePage {
  private readonly api = inject(AdminConsoleApi);
  private readonly route = inject(ActivatedRoute);

  readonly match = signal<AdminMatchDetail | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  private matchId = '';
  private loadSeq = 0;

  protected readonly formatDate = formatLocalDateTime;
  protected readonly stageLabel = matchStageLabel;
  protected readonly legLabel = matchLegLabel;

  constructor() {
    super();
    bindAdminSessionCleanup(() => this.clearPrivateState());
  }

  private clearPrivateState() {
    this.loadSeq += 1;
    this.match.set(null);
    this.loading.set(false);
    this.error.set('');
  }

  override ionViewDidEnter() {
    super.ionViewDidEnter();
    this.matchId = this.route.snapshot.paramMap.get('matchId') ?? '';
    this.clearPrivateState();
    void this.load();
  }

  ionViewWillLeave() {
    this.clearPrivateState();
  }

  matchStatusLabel(s: string) {
    return MATCH_STATUS_LABELS[s] ?? s;
  }
  matchStatusTone(s: string): AdminBadgeTone {
    return MATCH_STATUS_TONES[s] ?? 'neutral';
  }
  tournamentStatusLabel(s: string) {
    return TOURNAMENT_STATUS_LABELS[s] ?? s;
  }

  async load() {
    if (!this.matchId) return;
    const seq = ++this.loadSeq;
    this.loading.set(true);
    this.error.set('');
    try {
      const detail = await this.api.getMatch(this.matchId);
      if (seq !== this.loadSeq) return;
      this.match.set(detail);
    } catch (err) {
      if (seq !== this.loadSeq) return;
      this.error.set(adminErrorMessage(err, 'No se pudo cargar el detalle del partido.'));
    } finally {
      if (seq === this.loadSeq) this.loading.set(false);
    }
  }
}
