import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { AdminConsoleApi } from '../../core/api/admin-console-api';
import { adminErrorMessage } from '../../core/api/admin-auth-api';
import { AdminSession, apiErrorCode } from '../../core/session/admin-session';
import type {
  AdminAccountMeasurePage,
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
  AdminConfirmDialog,
  type AdminConfirmResult,
} from '../../shared/admin/admin-confirm-dialog';
import {
  AdminSuspensionDialog,
  type AdminSuspensionSubmitPayload,
} from '../../shared/admin/admin-suspension-dialog';
import {
  ACCOUNT_STATUS_LABELS,
  ACCOUNT_STATUS_TONES,
  CASE_CATEGORY_LABELS,
  CASE_STATUS_LABELS,
  CASE_STATUS_TONES,
  DURATION_PRESET_LABELS,
  formatLocalDateTime,
  MEASURE_MODE_LABELS,
  MEASURE_STATUS_LABELS,
  MEASURE_STATUS_TONES,
  PARTICIPATION_STATUS_LABELS,
  TOURNAMENT_FORMAT_LABELS,
  TOURNAMENT_STATUS_LABELS,
  TOURNAMENT_STATUS_TONES,
} from '../../shared/admin/admin-labels';
import { AccessiblePage } from '../../shared/identity/accessible-page';

function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `adm-${crypto.randomUUID()}`;
  }
  return `adm-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

@Component({
  selector: 'fc-admin-user-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AdminShell,
    AdminPager,
    AdminStatePanel,
    AdminStatusBadge,
    AdminAvatar,
    AdminConfirmDialog,
    AdminSuspensionDialog,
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
          <div class="admin-actions-row">
            <fc-admin-status-badge
              [label]="accountStatusLabel(u.accountStatus)"
              [tone]="accountStatusTone(u.accountStatus)"
            />
            @if (u.activeMeasure) {
              <ion-button
                type="button"
                fill="outline"
                color="danger"
                size="small"
                class="admin-action-btn"
                [disabled]="acting()"
                (click)="openLiftDialog()"
              >
                Levantar medida
              </ion-button>
            } @else {
              <ion-button
                type="button"
                size="small"
                class="admin-action-btn"
                [disabled]="acting()"
                (click)="openSuspendDialog()"
              >
                Aplicar medida
              </ion-button>
            }
          </div>
        </section>

        @if (actionFeedback()) {
          <p class="feedback success" role="status">{{ actionFeedback() }}</p>
        }
        @if (actionError()) {
          <p class="feedback error" role="alert">{{ actionError() }}</p>
        }

        @if (u.activeMeasure; as am) {
          <article
            class="admin-detail-card admin-measure-banner admin-section-gap"
            [class.admin-measure-banner-danger]="am.mode === 'full_block'"
            role="region"
            aria-label="Medida vigente"
          >
            <div class="admin-card-head">
              <h2>
                Medida vigente · <span class="admin-mono">{{ am.measureRef }}</span>
              </h2>
              <fc-admin-status-badge
                [label]="measureModeLabel(am.mode)"
                [tone]="am.mode === 'full_block' ? 'danger' : 'warning'"
              />
            </div>
            <dl class="admin-kv-list">
              <div>
                <dt>Inicio</dt>
                <dd>{{ formatDate(am.startsAt) }}</dd>
              </div>
              <div>
                <dt>Vencimiento (hora local)</dt>
                <dd>{{ formatDate(am.expiresAt) }}</dd>
              </div>
              @if (am.primaryCaseId && am.primaryCaseRef) {
                <div>
                  <dt>Expediente vinculado</dt>
                  <dd>
                    <a
                      class="admin-row-link admin-mono"
                      [routerLink]="['/denuncias', am.primaryCaseId]"
                    >
                      {{ am.primaryCaseRef }}
                    </a>
                  </dd>
                </div>
              }
            </dl>
            @if (am.reason) {
              <div>
                <p class="admin-field-help">Motivo interno registrado</p>
                <p class="admin-snapshot-quote">{{ am.reason }}</p>
              </div>
            }
          </article>
        }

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
          <ion-button
            type="button"
            size="small"
            class="admin-chip-btn"
            [fill]="tab() === 'measures' ? 'solid' : 'outline'"
            role="tab"
            [attr.aria-selected]="tab() === 'measures'"
            (click)="selectTab('measures')"
          >
            Medidas e historial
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
        } @else if (tab() === 'tournaments') {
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
        } @else {
          @if (measures(); as ms) {
            @if (ms.items.length === 0) {
              <fc-admin-state-panel
                state="empty"
                message="Esta cuenta no registra medidas administrativas."
              />
            } @else {
              <p class="admin-table-scroll-hint" aria-hidden="true">
                Desliza horizontalmente para ver todas las columnas →
              </p>
              <div class="admin-table-wrap">
                <table class="admin-table">
                  <thead>
                    <tr>
                      <th scope="col">Referencia</th>
                      <th scope="col">Modalidad</th>
                      <th scope="col">Estado</th>
                      <th scope="col">Duración</th>
                      <th scope="col">Vencimiento</th>
                      <th scope="col">Expediente</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (m of ms.items; track m.id) {
                      <tr>
                        <td class="admin-mono">{{ m.measureRef }}</td>
                        <td>{{ measureModeLabel(m.mode) }}</td>
                        <td>
                          <fc-admin-status-badge
                            [label]="measureStatusLabel(m.effectiveStatus)"
                            [tone]="measureStatusTone(m.effectiveStatus)"
                          />
                        </td>
                        <td>{{ durationLabel(m.durationPreset, m.durationMinutes) }}</td>
                        <td>{{ formatDate(m.expiresAt) }}</td>
                        <td>
                          @if (m.primaryCaseId && m.primaryCaseRef) {
                            <a
                              class="admin-row-link admin-mono"
                              [routerLink]="['/denuncias', m.primaryCaseId]"
                            >
                              {{ m.primaryCaseRef }}
                            </a>
                          } @else {
                            <span class="admin-muted">—</span>
                          }
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
              <fc-admin-pager
                [mode]="measuresCursorMode() ? 'cursor' : 'page'"
                [page]="ms.page"
                [totalPages]="ms.totalPages"
                [limit]="ms.limit"
                [total]="ms.total"
                [count]="ms.items.length"
                [hasPrev]="measuresCursorHistory().length > 0"
                [hasNext]="ms.hasNext"
                [loading]="subLoading()"
                (prev)="prevMeasuresPage()"
                (next)="nextMeasuresPage()"
              />
            }
          }
        }
      }

      @if (user(); as u) {
        @defer (when suspendDialogOpen()) {
          <fc-admin-suspension-dialog
            [open]="suspendDialogOpen()"
            [userId]="u.id"
            [username]="u.username"
            [busy]="acting()"
            [error]="dialogError()"
            (cancelled)="closeDialogs()"
            (confirmed)="submitSuspend($event)"
          />
        }

        @defer (when liftDialogOpen()) {
          <fc-admin-confirm-dialog
            [open]="liftDialogOpen()"
            title="Levantar medida vigente"
            [description]="
              'Se levantará anticipadamente la medida ' +
              (u.activeMeasure?.measureRef ?? '') +
              '. Registra el motivo obligatorio.'
            "
            confirmLabel="Confirmar levantamiento"
            confirmColor="danger"
            [requireOutcome]="false"
            [requireReason]="true"
            [busy]="acting()"
            [error]="dialogError()"
            (cancelled)="closeDialogs()"
            (confirmed)="submitLift($event)"
          />
        }
      }
    </fc-admin-shell>
  `,
})
export class AdminUserDetailPage extends AccessiblePage {
  private readonly api = inject(AdminConsoleApi);
  private readonly route = inject(ActivatedRoute);
  private readonly session = inject(AdminSession);

  readonly user = signal<AdminUserDetail | null>(null);
  readonly reports = signal<AdminSafetyCasePage | null>(null);
  readonly tournaments = signal<AdminUserTournamentPage | null>(null);
  readonly measures = signal<AdminAccountMeasurePage | null>(null);
  readonly tab = signal<'reports' | 'tournaments' | 'measures'>('reports');
  readonly reportsPage = signal(1);
  readonly reportsCursorMode = signal(false);
  readonly reportsActiveCursor = signal<string | null>(null);
  readonly reportsCursorHistory = signal<(string | null)[]>([]);
  readonly tournamentsPage = signal(1);
  readonly tournamentsCursorMode = signal(false);
  readonly tournamentsActiveCursor = signal<string | null>(null);
  readonly tournamentsCursorHistory = signal<(string | null)[]>([]);
  readonly measuresPage = signal(1);
  readonly measuresCursorMode = signal(false);
  readonly measuresActiveCursor = signal<string | null>(null);
  readonly measuresCursorHistory = signal<(string | null)[]>([]);
  readonly loading = signal(false);
  readonly subLoading = signal(false);
  readonly acting = signal(false);
  readonly error = signal('');
  readonly subError = signal('');
  readonly actionFeedback = signal('');
  readonly actionError = signal('');
  readonly dialogError = signal('');
  readonly suspendDialogOpen = signal(false);
  readonly liftDialogOpen = signal(false);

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
    this.measures.set(null);
    this.loading.set(false);
    this.subLoading.set(false);
    this.acting.set(false);
    this.error.set('');
    this.subError.set('');
    this.actionFeedback.set('');
    this.actionError.set('');
    this.dialogError.set('');
    this.suspendDialogOpen.set(false);
    this.liftDialogOpen.set(false);
    this.reportsPage.set(1);
    this.reportsCursorMode.set(false);
    this.reportsActiveCursor.set(null);
    this.reportsCursorHistory.set([]);
    this.tournamentsPage.set(1);
    this.tournamentsCursorMode.set(false);
    this.tournamentsActiveCursor.set(null);
    this.tournamentsCursorHistory.set([]);
    this.measuresPage.set(1);
    this.measuresCursorMode.set(false);
    this.measuresActiveCursor.set(null);
    this.measuresCursorHistory.set([]);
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

  accountStatusLabel(s: string) {
    return ACCOUNT_STATUS_LABELS[s] ?? s;
  }
  accountStatusTone(s: string): AdminBadgeTone {
    return ACCOUNT_STATUS_TONES[s] ?? 'neutral';
  }
  measureModeLabel(m: string) {
    return MEASURE_MODE_LABELS[m] ?? m;
  }
  measureStatusLabel(s: string) {
    return MEASURE_STATUS_LABELS[s] ?? s;
  }
  measureStatusTone(s: string): AdminBadgeTone {
    return MEASURE_STATUS_TONES[s] ?? 'neutral';
  }
  durationLabel(preset: string, minutes: number) {
    if (preset !== 'custom') return DURATION_PRESET_LABELS[preset] ?? preset;
    if (minutes % 1440 === 0) return `${minutes / 1440} día(s)`;
    return `${Math.round(minutes / 60)} h`;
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

  selectTab(next: 'reports' | 'tournaments' | 'measures') {
    this.tab.set(next);
  }

  openSuspendDialog() {
    this.dialogError.set('');
    this.actionError.set('');
    this.actionFeedback.set('');
    this.suspendDialogOpen.set(true);
  }

  openLiftDialog() {
    this.dialogError.set('');
    this.actionError.set('');
    this.actionFeedback.set('');
    this.liftDialogOpen.set(true);
  }

  closeDialogs() {
    if (this.acting()) return;
    this.suspendDialogOpen.set(false);
    this.liftDialogOpen.set(false);
    this.dialogError.set('');
  }

  async submitSuspend(payload: AdminSuspensionSubmitPayload) {
    const u = this.user();
    if (!u || this.acting()) return;
    this.acting.set(true);
    this.dialogError.set('');
    try {
      const created = await this.api.applyUserSuspension(
        u.id,
        {
          mode: payload.mode,
          durationPreset: payload.durationPreset,
          ...(payload.customDurationMinutes !== undefined
            ? { customDurationMinutes: payload.customDurationMinutes }
            : {}),
          reason: payload.reason,
          ...(payload.caseId ? { caseId: payload.caseId } : {}),
          confirm: true,
        },
        payload.idempotencyKey,
      );
      this.suspendDialogOpen.set(false);
      this.actionFeedback.set(`Medida ${created.measureRef} aplicada correctamente.`);
      await this.load();
    } catch (err) {
      if (apiErrorCode(err) === 'ADMIN_REAUTH_REQUIRED') {
        const ok = await this.session.requestReauthentication(
          'Confirma tu identidad reciente para aplicar medidas administrativas.',
        );
        this.dialogError.set(
          ok
            ? 'Identidad confirmada. Pulsa nuevamente el botón para confirmar la medida.'
            : 'Se requiere confirmación de identidad reciente para aplicar esta medida.',
        );
      } else {
        this.dialogError.set(adminErrorMessage(err, 'No se pudo aplicar la medida al usuario.'));
      }
    } finally {
      this.acting.set(false);
    }
  }

  async submitLift(result: AdminConfirmResult) {
    const u = this.user();
    const active = u?.activeMeasure;
    if (!u || !active || this.acting()) return;
    this.acting.set(true);
    this.dialogError.set('');
    try {
      const lifted = await this.api.liftUserSuspension(
        u.id,
        active.id,
        { reason: result.reason, confirm: true },
        newIdempotencyKey(),
      );
      this.liftDialogOpen.set(false);
      this.actionFeedback.set(`Medida ${lifted.measureRef} levantada correctamente.`);
      await this.load();
    } catch (err) {
      if (apiErrorCode(err) === 'ADMIN_REAUTH_REQUIRED') {
        const ok = await this.session.requestReauthentication(
          'Confirma tu identidad reciente para levantar una medida vigente.',
        );
        this.dialogError.set(
          ok
            ? 'Identidad confirmada. Pulsa nuevamente para confirmar el levantamiento.'
            : 'Se requiere confirmación de identidad reciente para levantar esta medida.',
        );
      } else {
        this.dialogError.set(adminErrorMessage(err, 'No se pudo levantar la medida vigente.'));
      }
    } finally {
      this.acting.set(false);
    }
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

  private async fetchMeasuresPage(target: {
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
      const res = await this.api.listUserMeasures(id, {
        limit: 10,
        ...(target.cursorMode && target.cursor ? { cursor: target.cursor } : { page: target.page }),
      });
      if (seq !== this.subSeq || rootSeq !== this.loadSeq || id !== this.userId) return;
      this.measures.set(res);
      this.measuresPage.set(target.page);
      this.measuresCursorMode.set(target.cursorMode);
      this.measuresActiveCursor.set(target.cursor);
      this.measuresCursorHistory.set(target.history);
    } catch (err) {
      if (seq !== this.subSeq || rootSeq !== this.loadSeq || id !== this.userId) return;
      this.subError.set(adminErrorMessage(err, 'No se pudo cargar el historial de medidas.'));
    } finally {
      if (seq === this.subSeq) this.subLoading.set(false);
    }
  }

  nextMeasuresPage() {
    const current = this.measures();
    if (!current?.hasNext || this.subLoading()) return;
    if (!this.measuresCursorMode() && this.measuresPage() < 500) {
      void this.fetchMeasuresPage({
        page: this.measuresPage() + 1,
        cursorMode: false,
        cursor: null,
        history: [],
      });
      return;
    }
    if (current.nextCursor) {
      void this.fetchMeasuresPage({
        page: this.measuresPage(),
        cursorMode: true,
        cursor: current.nextCursor,
        history: [...this.measuresCursorHistory(), this.measuresActiveCursor()],
      });
    }
  }

  prevMeasuresPage() {
    if (this.subLoading()) return;
    if (this.measuresCursorMode()) {
      const history = this.measuresCursorHistory();
      if (history.length === 0) return;
      const prev = history[history.length - 1] ?? null;
      const nextHistory = history.slice(0, -1);
      const exitCursor = prev === null && history.length === 1;
      void this.fetchMeasuresPage({
        page: this.measuresPage(),
        cursorMode: !exitCursor,
        cursor: exitCursor ? null : prev,
        history: nextHistory,
      });
      return;
    }
    if (this.measuresPage() > 1) {
      void this.fetchMeasuresPage({
        page: this.measuresPage() - 1,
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
      const [user, reports, tournaments, measures] = await Promise.all([
        this.api.getUser(this.userId),
        this.api.listUserReports(this.userId, { page: 1, limit: 10 }),
        this.api.listUserTournaments(this.userId, { page: 1, limit: 10 }),
        this.api.listUserMeasures(this.userId, { page: 1, limit: 10 }),
      ]);
      if (seq !== this.loadSeq) return;
      this.user.set(user);
      this.reports.set(reports);
      this.tournaments.set(tournaments);
      this.measures.set(measures);
    } catch (err) {
      if (seq !== this.loadSeq) return;
      this.error.set(adminErrorMessage(err, 'No se pudo cargar la ficha del usuario.'));
    } finally {
      if (seq === this.loadSeq) this.loading.set(false);
    }
  }
}
