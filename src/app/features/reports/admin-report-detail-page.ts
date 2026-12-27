import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { AdminConsoleApi } from '../../core/api/admin-console-api';
import { adminErrorMessage } from '../../core/api/admin-auth-api';
import { AdminNotificationsState } from '../../core/api/admin-notifications-state';
import { apiErrorCode } from '../../core/session/admin-session';
import type { AdminSafetyCaseDetail, AdminSafetyCaseHistoryPage } from '../../core/api/types.gen';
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
  CASE_CATEGORY_LABELS,
  CASE_EVENT_LABELS,
  CASE_OUTCOME_LABELS,
  CASE_STATUS_LABELS,
  CASE_STATUS_TONES,
  CASE_TARGET_LABELS,
  formatLocalDateTime,
} from '../../shared/admin/admin-labels';
import { AccessiblePage } from '../../shared/identity/accessible-page';

@Component({
  selector: 'fc-admin-report-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AdminShell,
    AdminPager,
    AdminStatePanel,
    AdminStatusBadge,
    AdminAvatar,
    AdminConfirmDialog,
    IonButton,
    RouterLink,
  ],
  template: `
    <fc-admin-shell>
      <nav class="admin-breadcrumb" aria-label="Ruta de navegación">
        <a routerLink="/denuncias">← Volver a denuncias</a>
      </nav>

      @if (loading() && !detail()) {
        <fc-admin-state-panel state="loading" message="Cargando expediente..." />
      } @else if (error() && !detail()) {
        <fc-admin-state-panel state="error" [message]="error()" (retry)="load()" />
      } @else if (detail(); as c) {
        <section class="admin-page-head">
          <div>
            <h1 class="arena-display" tabindex="-1">Expediente {{ c.caseRef }}</h1>
            <div class="admin-actions-row">
              <fc-admin-status-badge
                [label]="statusLabel(c.status)"
                [tone]="statusTone(c.status)"
              />
              <span class="admin-muted admin-mono">Revisión v{{ c.version }}</span>
            </div>
          </div>

          <div class="admin-actions-row">
            @if (c.status === 'received') {
              <ion-button
                type="button"
                size="small"
                class="admin-action-btn"
                [disabled]="acting()"
                (click)="startReview()"
              >
                Iniciar revisión
              </ion-button>
            } @else if (c.status === 'in_review') {
              <ion-button
                type="button"
                size="small"
                class="admin-action-btn"
                [disabled]="acting()"
                (click)="openDialog('close')"
              >
                Cerrar expediente
              </ion-button>
            } @else if (c.status === 'closed') {
              <ion-button
                type="button"
                fill="outline"
                size="small"
                class="admin-action-btn"
                [disabled]="acting()"
                (click)="openDialog('reopen')"
              >
                Reabrir expediente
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

        <section class="admin-detail-grid">
          <article class="admin-detail-card">
            <h2>Resumen del expediente</h2>
            <dl class="admin-kv-list">
              <div>
                <dt>Categoría</dt>
                <dd>{{ categoryLabel(c.category) }}</dd>
              </div>
              <div>
                <dt>Objeto denunciado</dt>
                <dd>{{ targetLabel(c.targetType) }}</dd>
              </div>
              <div>
                <dt>Referencia anónima del denunciante</dt>
                <dd class="admin-mono">{{ c.reporterRef }}</dd>
              </div>
              <div>
                <dt>Fecha de recepción</dt>
                <dd>{{ formatDate(c.reportCreatedAt) }}</dd>
              </div>
              <div>
                <dt>Último movimiento</dt>
                <dd>{{ formatDate(c.lastTransitionAt) }}</dd>
              </div>
              @if (c.resolutionOutcome) {
                <div>
                  <dt>Resultado de cierre</dt>
                  <dd>{{ outcomeLabel(c.resolutionOutcome) }}</dd>
                </div>
              }
              @if (c.resolutionReason) {
                <div>
                  <dt>Motivo registrado</dt>
                  <dd>{{ c.resolutionReason }}</dd>
                </div>
              }
            </dl>

            @if (c.detail) {
              <div>
                <p class="admin-field-help">Detalle enviado con la denuncia</p>
                <p class="admin-snapshot-quote">{{ c.detail }}</p>
              </div>
            }
          </article>

          <article class="admin-detail-card">
            <h2>Recursos vinculados</h2>
            @if (c.reportedUser; as u) {
              <div class="admin-user-cell">
                <fc-admin-avatar [name]="u.username" [url]="u.avatarUrl" />
                <div>
                  <a class="admin-row-link" [routerLink]="['/usuarios', u.id]">
                    {{ u.username }}
                  </a>
                  <p class="admin-field-help admin-mono">ID #{{ u.publicNumber }}</p>
                </div>
              </div>
            }
            @if (c.tournamentId) {
              <p>
                Torneo:
                <a class="admin-row-link" [routerLink]="['/torneos', c.tournamentId]">
                  {{ c.tournamentName || 'Ver ficha de torneo' }}
                </a>
              </p>
            }
            @if (c.tournamentId && c.matchId) {
              <p>
                Partido:
                <a
                  class="admin-row-link"
                  [routerLink]="['/torneos', c.tournamentId, 'partidos', c.matchId]"
                >
                  Consultar partido en solo lectura
                </a>
              </p>
            }
          </article>
        </section>

        <section class="admin-detail-grid">
          <article class="admin-detail-card">
            <h2>Versión denunciada (inmutable)</h2>
            <dl class="admin-kv-list">
              <div>
                <dt>Huella de versión</dt>
                <dd class="admin-mono">{{ c.reportedSnapshot.contentVersion.slice(0, 16) }}…</dd>
              </div>
              @if (c.reportedSnapshot.username) {
                <div>
                  <dt>Usuario en el momento</dt>
                  <dd>{{ c.reportedSnapshot.username }}</dd>
                </div>
              }
              @if (c.reportedSnapshot.leagueName) {
                <div>
                  <dt>Liga en el momento</dt>
                  <dd>{{ c.reportedSnapshot.leagueName }}</dd>
                </div>
              }
              @if (c.reportedSnapshot.tournamentName) {
                <div>
                  <dt>Nombre del torneo</dt>
                  <dd>{{ c.reportedSnapshot.tournamentName }}</dd>
                </div>
              }
              @if (c.reportedSnapshot.evidenceContentType) {
                <div>
                  <dt>Evidencia registrada</dt>
                  <dd>
                    {{ c.reportedSnapshot.evidenceContentType }}
                    @if (c.reportedSnapshot.evidenceSize) {
                      ({{ c.reportedSnapshot.evidenceSize }} bytes)
                    }
                  </dd>
                </div>
              }
            </dl>
            @if (c.reportedSnapshot.tournamentDescription) {
              <p class="admin-snapshot-quote">{{ c.reportedSnapshot.tournamentDescription }}</p>
            }
          </article>

          <article class="admin-detail-card">
            <h2>Estado actual del recurso</h2>
            <dl class="admin-kv-list">
              <div>
                <dt>Disponibilidad</dt>
                <dd>{{ c.currentResource.exists ? 'Disponible' : 'No disponible' }}</dd>
              </div>
              @if (c.currentResource.contentChanged !== null) {
                <div>
                  <dt>Comparación con la versión denunciada</dt>
                  <dd>
                    {{
                      c.currentResource.contentChanged
                        ? 'El contenido cambió después de la denuncia'
                        : 'Coincide con la versión denunciada'
                    }}
                  </dd>
                </div>
              }
              @if (c.currentResource.currentSummary) {
                <div>
                  <dt>Resumen actual</dt>
                  <dd>{{ c.currentResource.currentSummary }}</dd>
                </div>
              }
            </dl>
          </article>
        </section>

        <article class="admin-detail-card">
          <h2>Historial del expediente</h2>
          @if (historyError()) {
            <p class="feedback error" role="alert">{{ historyError() }}</p>
          }
          @if (history(); as h) {
            @if (h.items.length === 0) {
              <p class="admin-muted">Sin movimientos registrados.</p>
            } @else {
              <ol class="admin-timeline">
                @for (ev of h.items; track ev.id) {
                  <li>
                    <div class="admin-page-head">
                      <strong>{{ eventLabel(ev.eventType) }} (v{{ ev.versionAfter }})</strong>
                      <span class="admin-field-help">{{ formatDate(ev.createdAt) }}</span>
                    </div>
                    @if (ev.resolutionOutcome) {
                      <p class="admin-field-help">
                        Resultado: {{ outcomeLabel(ev.resolutionOutcome) }}
                      </p>
                    }
                    @if (ev.reason) {
                      <p class="admin-muted">{{ ev.reason }}</p>
                    }
                  </li>
                }
              </ol>

              <fc-admin-pager
                mode="cursor"
                [limit]="h.limit"
                [count]="h.items.length"
                [hasPrev]="historyStack().length > 0"
                [hasNext]="h.hasNext"
                [loading]="historyLoading()"
                (prev)="prevHistory()"
                (next)="nextHistory()"
              />
            }
          }
        </article>
      }

      @defer (when dialogMode() !== null) {
        <fc-admin-confirm-dialog
          [open]="dialogMode() !== null"
          [title]="dialogMode() === 'close' ? 'Cerrar expediente' : 'Reabrir expediente'"
          [description]="
            dialogMode() === 'close'
              ? 'Selecciona el resultado y registra el motivo del cierre. Esta decisión quedará en el historial inmutable.'
              : 'El expediente volverá a En revisión. Registra el motivo de la reapertura.'
          "
          [confirmLabel]="dialogMode() === 'close' ? 'Confirmar cierre' : 'Confirmar reapertura'"
          [requireOutcome]="dialogMode() === 'close'"
          [requireReason]="true"
          [busy]="acting()"
          [error]="dialogError()"
          (cancelled)="closeDialog()"
          (confirmed)="submitDialog($event)"
        />
      }
    </fc-admin-shell>
  `,
})
export class AdminReportDetailPage extends AccessiblePage {
  private readonly api = inject(AdminConsoleApi);
  private readonly route = inject(ActivatedRoute);
  private readonly notifications = inject(AdminNotificationsState);

  readonly detail = signal<AdminSafetyCaseDetail | null>(null);
  readonly history = signal<AdminSafetyCaseHistoryPage | null>(null);
  readonly loading = signal(false);
  readonly historyLoading = signal(false);
  readonly error = signal('');
  readonly historyError = signal('');
  readonly acting = signal(false);
  readonly actionFeedback = signal('');
  readonly actionError = signal('');

  readonly dialogMode = signal<'close' | 'reopen' | null>(null);
  readonly dialogError = signal('');

  readonly historyCursor = signal<string | null>(null);
  readonly historyStack = signal<(string | null)[]>([]);

  private caseId = '';
  private loadSeq = 0;
  private historySeq = 0;

  protected readonly formatDate = formatLocalDateTime;

  constructor() {
    super();
    bindAdminSessionCleanup(() => this.clearPrivateState());
  }

  private clearPrivateState() {
    this.loadSeq += 1;
    this.historySeq += 1;
    this.detail.set(null);
    this.history.set(null);
    this.loading.set(false);
    this.historyLoading.set(false);
    this.acting.set(false);
    this.error.set('');
    this.historyError.set('');
    this.actionFeedback.set('');
    this.actionError.set('');
    this.dialogMode.set(null);
    this.dialogError.set('');
    this.historyCursor.set(null);
    this.historyStack.set([]);
  }

  override ionViewDidEnter() {
    super.ionViewDidEnter();
    this.caseId = this.route.snapshot.paramMap.get('id') ?? '';
    this.clearPrivateState();
    void this.load();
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

  outcomeLabel(outcome: string): string {
    return CASE_OUTCOME_LABELS[outcome] ?? outcome;
  }

  eventLabel(eventType: string): string {
    return CASE_EVENT_LABELS[eventType] ?? eventType;
  }

  async load() {
    if (!this.caseId) return;
    const seq = ++this.loadSeq;
    this.loading.set(true);
    this.error.set('');
    try {
      const [detail, history] = await Promise.all([
        this.api.getCase(this.caseId),
        this.api.listCaseHistory(this.caseId, { limit: 10 }),
      ]);
      if (seq !== this.loadSeq) return;
      this.detail.set(detail);
      this.history.set(history);
    } catch (err) {
      if (seq !== this.loadSeq) return;
      this.error.set(adminErrorMessage(err, 'No se pudo cargar el expediente solicitado.'));
    } finally {
      if (seq === this.loadSeq) this.loading.set(false);
    }
  }

  async loadHistoryPage(
    targetCursor: string | null = this.historyCursor(),
    targetStack: (string | null)[] = this.historyStack(),
  ): Promise<boolean> {
    const id = this.caseId;
    if (!id) return false;
    const seq = ++this.historySeq;
    const rootSeq = this.loadSeq;
    this.historyLoading.set(true);
    this.historyError.set('');
    try {
      const h = await this.api.listCaseHistory(id, {
        limit: 10,
        ...(targetCursor ? { cursor: targetCursor } : {}),
      });
      if (seq !== this.historySeq || rootSeq !== this.loadSeq || id !== this.caseId) return false;
      this.history.set(h);
      this.historyCursor.set(targetCursor);
      this.historyStack.set(targetStack);
      return true;
    } catch (err) {
      if (seq !== this.historySeq || rootSeq !== this.loadSeq || id !== this.caseId) return false;
      this.historyError.set(
        adminErrorMessage(err, 'No se pudo actualizar el historial del expediente.'),
      );
      return false;
    } finally {
      if (seq === this.historySeq) this.historyLoading.set(false);
    }
  }

  nextHistory() {
    const next = this.history()?.nextCursor;
    if (!next || this.historyLoading()) return;
    void this.loadHistoryPage(next, [...this.historyStack(), this.historyCursor()]);
  }

  prevHistory() {
    const stack = this.historyStack();
    if (stack.length === 0 || this.historyLoading()) return;
    const prev = stack[stack.length - 1] ?? null;
    void this.loadHistoryPage(prev, stack.slice(0, -1));
  }

  async startReview() {
    const current = this.detail();
    if (!current || this.acting()) return;
    const id = current.id;
    const rootSeq = this.loadSeq;
    this.acting.set(true);
    this.actionError.set('');
    this.actionFeedback.set('');
    let updated: AdminSafetyCaseDetail;
    try {
      updated = await this.api.startCaseReview(id, {
        expectedVersion: current.version,
      });
    } catch (err) {
      if (rootSeq === this.loadSeq && id === this.caseId) {
        this.handleTransitionError(err);
      }
      this.acting.set(false);
      return;
    }
    if (rootSeq !== this.loadSeq || id !== this.caseId) {
      this.acting.set(false);
      return;
    }
    this.detail.set(updated);
    this.actionFeedback.set('Expediente pasado a En revisión.');
    this.acting.set(false);
    await this.loadHistoryPage(null, []);
    void this.notifications.refreshPassive();
  }

  openDialog(mode: 'close' | 'reopen') {
    this.dialogError.set('');
    this.actionError.set('');
    this.actionFeedback.set('');
    this.dialogMode.set(mode);
  }

  closeDialog() {
    if (this.acting()) return;
    this.dialogMode.set(null);
    this.dialogError.set('');
  }

  async submitDialog(result: AdminConfirmResult) {
    const current = this.detail();
    const mode = this.dialogMode();
    if (!current || !mode || this.acting()) return;
    const id = current.id;
    const rootSeq = this.loadSeq;
    this.acting.set(true);
    this.dialogError.set('');
    let updated: AdminSafetyCaseDetail;
    try {
      updated =
        mode === 'close'
          ? await this.api.closeCase(id, {
              expectedVersion: current.version,
              outcome: result.outcome ?? 'no_action',
              reason: result.reason,
            })
          : await this.api.reopenCase(id, {
              expectedVersion: current.version,
              reason: result.reason,
            });
    } catch (err) {
      if (rootSeq === this.loadSeq && id === this.caseId) {
        const msg = adminErrorMessage(
          err,
          'No se pudo completar la operación sobre el expediente.',
        );
        this.dialogError.set(msg);
        if (apiErrorCode(err) === 'CASE_VERSION_CONFLICT') {
          this.dialogMode.set(null);
          this.actionError.set(msg);
          void this.load();
        }
      }
      this.acting.set(false);
      return;
    }
    if (rootSeq !== this.loadSeq || id !== this.caseId) {
      this.acting.set(false);
      return;
    }
    this.detail.set(updated);
    this.dialogMode.set(null);
    this.actionFeedback.set(
      mode === 'close'
        ? 'Expediente cerrado correctamente.'
        : 'Expediente reabierto correctamente.',
    );
    this.acting.set(false);
    await this.loadHistoryPage(null, []);
    void this.notifications.refreshPassive();
  }

  private handleTransitionError(err: unknown) {
    const msg = adminErrorMessage(err, 'No se pudo actualizar el estado del expediente.');
    this.actionError.set(msg);
    if (apiErrorCode(err) === 'CASE_VERSION_CONFLICT') {
      void this.load();
    }
  }
}
