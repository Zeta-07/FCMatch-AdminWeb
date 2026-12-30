import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { AdminConsoleApi } from '../../core/api/admin-console-api';
import { adminErrorMessage } from '../../core/api/admin-auth-api';
import { AdminNotificationsState } from '../../core/api/admin-notifications-state';
import { AdminSession, apiErrorCode } from '../../core/session/admin-session';
import type {
  AdminCaseHideableScope,
  AdminCaseMeasureItem,
  AdminCaseMeasurePage,
  AdminRetainedEvidenceItem,
  AdminRetainedEvidencePage,
  AdminSafetyCaseDetail,
  AdminSafetyCaseHistoryPage,
} from '../../core/api/types.gen';
import { AdminShell } from '../../shared/admin/admin-shell';
import { AdminPager } from '../../shared/admin/admin-pager';
import { AdminStatePanel } from '../../shared/admin/admin-state-panel';
import { AdminStatusBadge, type AdminBadgeTone } from '../../shared/admin/admin-status-badge';
import { bindAdminSessionCleanup } from '../../shared/admin/admin-session-cleanup';
import { AdminAvatar } from '../../shared/admin/admin-avatar';
import {
  AdminConfirmDialog,
  type AdminConfirmMeasureOption,
  type AdminConfirmResult,
} from '../../shared/admin/admin-confirm-dialog';
import {
  AdminSuspensionDialog,
  type AdminSuspensionSubmitPayload,
} from '../../shared/admin/admin-suspension-dialog';
import { AdminEvidenceViewer } from '../../shared/admin/admin-evidence-viewer';
import {
  CASE_CATEGORY_LABELS,
  CASE_EVENT_LABELS,
  CASE_OUTCOME_LABELS,
  CASE_STATUS_LABELS,
  CASE_STATUS_TONES,
  CASE_TARGET_LABELS,
  EVIDENCE_KIND_LABELS,
  EVIDENCE_STATE_LABELS,
  EVIDENCE_STATE_TONES,
  formatLocalDateTime,
  MEASURE_STATUS_LABELS,
  MEASURE_STATUS_TONES,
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
    AdminSuspensionDialog,
    AdminEvidenceViewer,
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
              @if (c.linkedMeasureRef) {
                <div>
                  <dt>Medida vinculada al cierre</dt>
                  <dd class="admin-mono">{{ c.linkedMeasureRef }}</dd>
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

        @if (showEvidenceCard()) {
          <article class="admin-detail-card admin-evidence-card admin-section-gap">
            <div class="admin-card-head">
              <h2 id="evidence-retained-heading" tabindex="-1">Evidencia denunciada</h2>
              <ion-button
                type="button"
                fill="outline"
                size="small"
                class="admin-action-btn"
                [disabled]="evidenceLoading()"
                (click)="loadEvidences()"
              >
                Actualizar
              </ion-button>
            </div>

            @if (evidenceLoading() && evidence() === null && !evidenceError()) {
              <p class="admin-field-help" role="status">Cargando evidencia retenida…</p>
            } @else if (evidenceError()) {
              <p class="feedback error admin-evidence-feedback" role="alert">
                {{ evidenceError() }}
              </p>
              <div class="admin-evidence-actions">
                <ion-button
                  type="button"
                  fill="outline"
                  size="small"
                  class="admin-action-btn"
                  [disabled]="evidenceLoading()"
                  (click)="loadEvidences()"
                >
                  Reintentar
                </ion-button>
              </div>
            } @else {
              @if (evidenceFeedback()) {
                <p
                  class="feedback admin-evidence-feedback"
                  [class.error]="evidenceFeedbackTone() === 'error'"
                  [class.success]="evidenceFeedbackTone() === 'success'"
                  [class.warning]="evidenceFeedbackTone() === 'warning'"
                  [attr.role]="evidenceFeedbackTone() === 'error' ? 'alert' : 'status'"
                >
                  {{ evidenceFeedback() }}
                </p>
              }

              @if (evidenceItems().length > 0) {
                <ul class="admin-evidence-list">
                  @for (ev of evidenceItems(); track ev.id) {
                    <li class="admin-evidence-row">
                      <div class="admin-evidence-info">
                        <div class="admin-evidence-row-head">
                          <strong>{{ evidenceKindLabel(ev.kind) }}</strong>
                          <fc-admin-status-badge
                            [label]="evidenceStateLabel(ev.state)"
                            [tone]="evidenceStateTone(ev.state)"
                          />
                        </div>
                        <div class="admin-evidence-meta">
                          <span>Creada: {{ formatDate(ev.createdAt) }}</span>
                          @if (ev.retentionExpiresAt) {
                            <span
                              >Vigencia de conservación:
                              {{ formatDate(ev.retentionExpiresAt) }}</span
                            >
                          }
                          @if (ev.contentType) {
                            <span>
                              {{ ev.contentType }}
                              @if (ev.sizeBytes) {
                                · {{ ev.sizeBytes }} bytes
                              }
                            </span>
                          }
                        </div>
                      </div>
                      @if (ev.canAccess && ev.state === 'available') {
                        <div class="admin-evidence-actions">
                          <ion-button
                            type="button"
                            size="small"
                            class="admin-action-btn"
                            [id]="'evidence-view-action-' + ev.id"
                            [disabled]="evidenceRequesting() || evidenceLoading()"
                            (click)="requestEvidenceAccess(ev)"
                          >
                            Ver imagen
                          </ion-button>
                        </div>
                      }
                    </li>
                  }
                </ul>
              } @else if (evidenceFallbackState(); as fallbackState) {
                <div class="admin-evidence-legacy">
                  <fc-admin-status-badge
                    [label]="evidenceStateLabel(fallbackState)"
                    [tone]="evidenceStateTone(fallbackState)"
                  />
                  <p class="admin-field-help">
                    {{
                      fallbackState === 'not_retained'
                        ? 'No se pudo conservar la imagen denunciada. Se conservan únicamente los metadatos del expediente.'
                        : 'No hay una copia disponible para consultar desde esta vista.'
                    }}
                  </p>
                </div>
              } @else {
                <p class="admin-field-help">
                  Este expediente no tiene evidencia de imagen retenida.
                </p>
              }
            }
          </article>
        }

        <article class="admin-detail-card admin-section-gap">
          <div class="admin-card-head">
            <h2>Moderación de contenido y medidas vinculadas</h2>
            @if (c.status === 'in_review' && c.reportedUser) {
              <ion-button
                type="button"
                fill="outline"
                size="small"
                class="admin-action-btn"
                [disabled]="acting()"
                (click)="openSuspendDialog()"
              >
                Aplicar suspensión al usuario
              </ion-button>
            }
          </div>

          @if (!c.contentModeration.supported && c.contentModeration.unsupportedReason) {
            <p class="admin-field-help">{{ c.contentModeration.unsupportedReason }}</p>
          } @else if (c.contentModeration.hideableScopes.length > 0) {
            <ul class="admin-scope-list">
              @for (scope of c.contentModeration.hideableScopes; track scope.contentScope) {
                <li class="admin-scope-row">
                  <div>
                    <strong>{{ scope.label }}</strong>
                    <p class="admin-field-help">
                      {{
                        scope.isCurrentlyHidden
                          ? 'Versión exacta oculta actualmente por moderación.'
                          : scope.currentFieldMatches
                            ? 'Coincide con la versión exacta denunciada.'
                            : 'El contenido cambió después de la denuncia.'
                      }}
                    </p>
                    @if (scope.disabledReason && !scope.canHide && !scope.isCurrentlyHidden) {
                      <p class="admin-field-help">{{ scope.disabledReason }}</p>
                    }
                  </div>
                  <ion-button
                    type="button"
                    size="small"
                    color="danger"
                    class="admin-action-btn"
                    [disabled]="acting() || !scope.canHide"
                    (click)="openHideDialog(scope)"
                  >
                    Ocultar versión denunciada
                  </ion-button>
                </li>
              }
            </ul>
          }

          @if (caseMeasures(); as cm) {
            @if (cm.items.length === 0) {
              <p class="admin-muted">Sin medidas registradas vinculadas a este expediente.</p>
            } @else {
              <p class="admin-table-scroll-hint" aria-hidden="true">
                Desliza horizontalmente para ver todas las columnas →
              </p>
              <div class="admin-table-wrap">
                <table class="admin-table">
                  <thead>
                    <tr>
                      <th scope="col">Medida</th>
                      <th scope="col">Descripción</th>
                      <th scope="col">Estado</th>
                      <th scope="col">Fecha</th>
                      <th scope="col">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (m of cm.items; track m.id) {
                      <tr>
                        <td class="admin-mono">{{ m.measureRef }}</td>
                        <td>
                          <strong>{{ m.summary }}</strong>
                          <p class="admin-field-help">{{ m.reason }}</p>
                        </td>
                        <td>
                          <fc-admin-status-badge
                            [label]="measureStatusLabel(m.status)"
                            [tone]="measureStatusTone(m.status)"
                          />
                        </td>
                        <td>{{ formatDate(m.linkedAt) }}</td>
                        <td>
                          @if (m.canRestore) {
                            <ion-button
                              type="button"
                              fill="outline"
                              size="small"
                              class="admin-action-btn admin-table-action-btn"
                              [disabled]="acting()"
                              (click)="openRestoreDialog(m)"
                            >
                              Restaurar versión
                            </ion-button>
                          } @else {
                            <span class="admin-muted">—</span>
                          }
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          }
        </article>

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
                    <div class="admin-card-head">
                      <strong>{{ eventLabel(ev.eventType) }} (v{{ ev.versionAfter }})</strong>
                      <span class="admin-field-help">{{ formatDate(ev.createdAt) }}</span>
                    </div>
                    @if (ev.resolutionOutcome) {
                      <p class="admin-field-help">
                        Resultado: {{ outcomeLabel(ev.resolutionOutcome) }}
                        @if (ev.linkedMeasureRef) {
                          · Medida <span class="admin-mono">{{ ev.linkedMeasureRef }}</span>
                        }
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
          [title]="dialogTitle()"
          [description]="dialogDescription()"
          [confirmLabel]="dialogConfirmLabel()"
          [confirmColor]="dialogMode() === 'hide' ? 'danger' : 'primary'"
          [requireOutcome]="dialogMode() === 'close'"
          [availableMeasures]="closeMeasureOptions()"
          [requireReason]="true"
          [busy]="acting()"
          [error]="dialogError()"
          (cancelled)="closeDialog()"
          (confirmed)="submitDialog($event)"
        />
      }

      @if (detail(); as c) {
        @if (c.reportedUser; as u) {
          @defer (when suspendDialogOpen()) {
            <fc-admin-suspension-dialog
              [open]="suspendDialogOpen()"
              [userId]="u.id"
              [username]="u.username"
              [caseId]="c.id"
              [caseRef]="c.caseRef"
              [busy]="acting()"
              [error]="dialogError()"
              (cancelled)="closeSuspendDialog()"
              (confirmed)="submitCaseSuspend($event)"
            />
          }
        }
      }

      @defer (when viewerOpen() && viewerUrl()) {
        <fc-admin-evidence-viewer
          [open]="viewerOpen()"
          [url]="viewerUrl()"
          [title]="viewerTitle()"
          [description]="viewerDescription()"
          [alt]="viewerAlt()"
          [expiresLabel]="viewerExpiresLabel()"
          (closed)="closeViewer(false)"
        />
      }
    </fc-admin-shell>
  `,
})
export class AdminReportDetailPage extends AccessiblePage {
  private readonly api = inject(AdminConsoleApi);
  private readonly route = inject(ActivatedRoute);
  private readonly notifications = inject(AdminNotificationsState);
  private readonly session = inject(AdminSession);

  readonly detail = signal<AdminSafetyCaseDetail | null>(null);
  readonly history = signal<AdminSafetyCaseHistoryPage | null>(null);
  readonly caseMeasures = signal<AdminCaseMeasurePage | null>(null);
  readonly loading = signal(false);
  readonly historyLoading = signal(false);
  readonly error = signal('');
  readonly historyError = signal('');
  readonly acting = signal(false);
  readonly actionFeedback = signal('');
  readonly actionError = signal('');

  readonly dialogMode = signal<'close' | 'reopen' | 'hide' | 'restore' | null>(null);
  readonly pendingHideScope = signal<AdminCaseHideableScope | null>(null);
  readonly pendingRestoreMeasure = signal<AdminCaseMeasureItem | null>(null);
  readonly suspendDialogOpen = signal(false);
  readonly dialogError = signal('');

  readonly evidence = signal<AdminRetainedEvidencePage | null>(null);
  readonly evidenceLoading = signal(false);
  readonly evidenceError = signal('');
  readonly evidenceSupported = signal(true);
  readonly evidenceRequesting = signal(false);
  readonly evidenceFeedback = signal('');
  readonly evidenceFeedbackTone = signal<'neutral' | 'success' | 'warning' | 'error'>('neutral');
  readonly viewerOpen = signal(false);
  readonly viewerUrl = signal('');
  readonly viewerExpiresAt = signal('');
  readonly viewerItem = signal<AdminRetainedEvidenceItem | null>(null);

  readonly evidenceItems = computed(() => this.evidence()?.items ?? []);
  readonly showEvidenceCard = computed(() => {
    if (!this.evidenceSupported()) return false;
    const c = this.detail();
    if (!c) return false;
    if (this.evidenceItems().length > 0) return true;
    if (c.retainedEvidence === undefined) return false;
    if (c.retainedEvidence) return true;
    return c.targetType === 'avatar' || c.targetType === 'match_evidence';
  });
  readonly evidenceFallbackState = computed(() => {
    if (this.evidenceItems().length > 0) return null;
    const c = this.detail();
    if (!c) return null;
    if (c.retainedEvidence === undefined) return null;
    if (c.retainedEvidence) return c.retainedEvidence.state;
    if (c.targetType === 'avatar' || c.targetType === 'match_evidence') return 'not_retained';
    return null;
  });
  readonly viewerTitle = computed(() => {
    const item = this.viewerItem();
    return item
      ? `Evidencia denunciada · ${this.evidenceKindLabel(item.kind)}`
      : 'Evidencia denunciada';
  });
  readonly viewerDescription = computed(
    () =>
      `Copia privada verificada del expediente ${this.detail()?.caseRef ?? ''}. Visible solo en esta sesión administrativa.`,
  );
  readonly viewerAlt = computed(() => {
    const item = this.viewerItem();
    return item
      ? `Imagen de ${EVIDENCE_KIND_LABELS[item.kind] ?? 'la evidencia denunciada'}`
      : 'Imagen de la evidencia denunciada';
  });
  readonly viewerExpiresLabel = computed(() => formatLocalDateTime(this.viewerExpiresAt()) || '—');

  readonly closeMeasureOptions = computed<readonly AdminConfirmMeasureOption[]>(() =>
    (this.caseMeasures()?.items ?? []).map((m) => ({
      id: m.id,
      label: `${m.measureRef} · ${m.summary}`,
    })),
  );

  readonly dialogTitle = computed(() => {
    switch (this.dialogMode()) {
      case 'close':
        return 'Cerrar expediente';
      case 'reopen':
        return 'Reabrir expediente';
      case 'hide':
        return `Ocultar ${this.pendingHideScope()?.label ?? 'contenido'}`;
      case 'restore':
        return `Restaurar medida ${this.pendingRestoreMeasure()?.measureRef ?? ''}`;
      default:
        return '';
    }
  });

  readonly dialogDescription = computed(() => {
    switch (this.dialogMode()) {
      case 'close':
        return 'Selecciona el resultado y registra el motivo del cierre. Esta decisión quedará en el historial inmutable.';
      case 'reopen':
        return 'El expediente volverá a En revisión. Registra el motivo de la reapertura.';
      case 'hide':
        return 'El ocultamiento aplica exclusivamente sobre la versión exacta denunciada sin alterar marcadores ni membresías.';
      case 'restore':
        return 'Restaura esta medida si la versión exacta sigue vigente. Si existe otra medida activa sobre la misma versión, permanecerá oculta.';
      default:
        return '';
    }
  });

  readonly dialogConfirmLabel = computed(() => {
    switch (this.dialogMode()) {
      case 'close':
        return 'Confirmar cierre';
      case 'reopen':
        return 'Confirmar reapertura';
      case 'hide':
        return 'Confirmar ocultamiento';
      case 'restore':
        return 'Confirmar restauración';
      default:
        return 'Confirmar';
    }
  });

  readonly historyCursor = signal<string | null>(null);
  readonly historyStack = signal<(string | null)[]>([]);

  private caseId = '';
  private loadSeq = 0;
  private historySeq = 0;
  private evidenceSeq = 0;
  private evidenceRequestSeq = 0;
  private viewerSeq = 0;
  private viewerTimer: ReturnType<typeof setTimeout> | undefined;
  private focusTimer: ReturnType<typeof setTimeout> | undefined;
  private pendingEvidenceFocusRestore = false;

  protected readonly formatDate = formatLocalDateTime;

  constructor() {
    super();
    bindAdminSessionCleanup(() => this.clearPrivateState());
  }

  private clearPrivateState() {
    this.loadSeq += 1;
    this.historySeq += 1;
    this.evidenceSeq += 1;
    this.evidenceRequestSeq += 1;
    this.viewerSeq += 1;
    if (this.viewerTimer !== undefined) {
      clearTimeout(this.viewerTimer);
      this.viewerTimer = undefined;
    }
    if (this.focusTimer !== undefined) {
      clearTimeout(this.focusTimer);
      this.focusTimer = undefined;
    }
    this.detail.set(null);
    this.history.set(null);
    this.caseMeasures.set(null);
    this.loading.set(false);
    this.historyLoading.set(false);
    this.acting.set(false);
    this.error.set('');
    this.historyError.set('');
    this.actionFeedback.set('');
    this.actionError.set('');
    this.dialogMode.set(null);
    this.pendingHideScope.set(null);
    this.pendingRestoreMeasure.set(null);
    this.suspendDialogOpen.set(false);
    this.dialogError.set('');
    this.historyCursor.set(null);
    this.historyStack.set([]);
    this.evidence.set(null);
    this.evidenceLoading.set(false);
    this.evidenceError.set('');
    this.evidenceSupported.set(true);
    this.evidenceRequesting.set(false);
    this.evidenceFeedback.set('');
    this.evidenceFeedbackTone.set('neutral');
    this.viewerOpen.set(false);
    this.viewerUrl.set('');
    this.viewerExpiresAt.set('');
    this.viewerItem.set(null);
    this.pendingEvidenceFocusRestore = false;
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

  measureStatusLabel(status: string): string {
    return MEASURE_STATUS_LABELS[status] ?? status;
  }

  measureStatusTone(status: string): AdminBadgeTone {
    return MEASURE_STATUS_TONES[status] ?? 'neutral';
  }

  evidenceKindLabel(kind: string): string {
    return EVIDENCE_KIND_LABELS[kind] ?? kind;
  }

  evidenceStateLabel(state: string): string {
    return EVIDENCE_STATE_LABELS[state] ?? state;
  }

  evidenceStateTone(state: string): AdminBadgeTone {
    return EVIDENCE_STATE_TONES[state] ?? 'neutral';
  }

  private isEvidenceEndpointUnavailable(error: unknown): boolean {
    return error instanceof HttpErrorResponse && (error.status === 404 || error.status === 405);
  }

  async loadEvidences() {
    const id = this.caseId;
    if (!id) return;
    const seq = ++this.evidenceSeq;
    const rootSeq = this.loadSeq;
    const revision = this.session.revision();
    this.evidenceLoading.set(true);
    this.evidenceError.set('');
    try {
      const result = await this.api.listCaseEvidences(id, { page: 1, limit: 10 });
      if (
        seq !== this.evidenceSeq ||
        rootSeq !== this.loadSeq ||
        revision !== this.session.revision() ||
        id !== this.caseId
      )
        return;
      this.evidenceSupported.set(true);
      this.evidence.set(result);
    } catch (err) {
      if (
        seq !== this.evidenceSeq ||
        rootSeq !== this.loadSeq ||
        revision !== this.session.revision() ||
        id !== this.caseId
      )
        return;
      if (this.isEvidenceEndpointUnavailable(err)) {
        this.evidenceSupported.set(false);
        this.evidence.set(null);
        this.evidenceError.set('');
      } else {
        this.evidenceError.set(
          adminErrorMessage(err, 'No se pudo cargar la evidencia retenida del expediente.'),
        );
      }
    } finally {
      if (seq === this.evidenceSeq) this.evidenceLoading.set(false);
    }
  }

  async load() {
    if (!this.caseId) return;
    const seq = ++this.loadSeq;
    const revision = this.session.revision();
    this.loading.set(true);
    this.error.set('');
    try {
      const [detail, history, measures, evidences] = await Promise.all([
        this.api.getCase(this.caseId),
        this.api.listCaseHistory(this.caseId, { limit: 10 }),
        this.api.listCaseMeasures(this.caseId, { page: 1, limit: 50 }),
        this.api
          .listCaseEvidences(this.caseId, { page: 1, limit: 10 })
          .then((value) => ({ ok: true as const, value }))
          .catch((error: unknown) => ({ ok: false as const, error })),
      ]);
      if (seq !== this.loadSeq || revision !== this.session.revision()) return;
      this.detail.set(detail);
      this.history.set(history);
      this.caseMeasures.set(measures);
      if (evidences.ok) {
        this.evidenceSupported.set(true);
        this.evidence.set(evidences.value);
        this.evidenceError.set('');
      } else if (this.isEvidenceEndpointUnavailable(evidences.error)) {
        this.evidenceSupported.set(false);
        this.evidence.set(null);
        this.evidenceError.set('');
      } else {
        this.evidence.set(null);
        this.evidenceError.set(
          adminErrorMessage(
            evidences.error,
            'No se pudo cargar la evidencia retenida del expediente.',
          ),
        );
      }
    } catch (err) {
      if (seq !== this.loadSeq || revision !== this.session.revision()) return;
      this.error.set(adminErrorMessage(err, 'No se pudo cargar el expediente solicitado.'));
    } finally {
      if (seq === this.loadSeq) this.loading.set(false);
    }
  }

  async requestEvidenceAccess(item: AdminRetainedEvidenceItem) {
    if (!item.canAccess || item.state !== 'available' || this.evidenceRequesting()) return;
    const caseId = this.caseId;
    const id = item.id;
    const seq = ++this.evidenceRequestSeq;
    const rootSeq = this.loadSeq;
    const revision = this.session.revision();
    const requestStartedAt = Date.now();
    this.evidenceRequesting.set(true);
    this.evidenceFeedback.set('');
    this.evidenceFeedbackTone.set('neutral');
    try {
      const granted = await this.api.grantEvidenceAccess(caseId, id);
      if (
        seq !== this.evidenceRequestSeq ||
        rootSeq !== this.loadSeq ||
        revision !== this.session.revision() ||
        caseId !== this.caseId ||
        !this.session.authenticated()
      )
        return;
      const elapsedMs = Math.max(0, Date.now() - requestStartedAt);
      this.openViewer(item, granted.url, granted.expiresAt, granted.ttlSeconds, elapsedMs);
    } catch (err) {
      if (
        seq !== this.evidenceRequestSeq ||
        rootSeq !== this.loadSeq ||
        revision !== this.session.revision() ||
        caseId !== this.caseId ||
        !this.session.authenticated()
      )
        return;
      const code = apiErrorCode(err);
      if (code === 'ADMIN_REAUTH_REQUIRED') {
        const ok = await this.session.requestReauthentication(
          'Confirma tu identidad reciente para ver la evidencia retenida.',
        );
        if (
          seq !== this.evidenceRequestSeq ||
          rootSeq !== this.loadSeq ||
          revision !== this.session.revision() ||
          caseId !== this.caseId ||
          !this.session.authenticated()
        )
          return;
        this.evidenceFeedbackTone.set(ok ? 'success' : 'error');
        this.evidenceFeedback.set(
          ok
            ? 'Identidad confirmada. Pulsa de nuevo «Ver imagen» para continuar.'
            : 'Se requiere confirmación de identidad reciente para ver la evidencia.',
        );
      } else {
        this.evidenceFeedbackTone.set('error');
        this.evidenceFeedback.set(
          adminErrorMessage(err, 'No se pudo conceder acceso a la evidencia retenida.'),
        );
        if (
          code === 'EVIDENCE_UNAVAILABLE' ||
          code === 'FEATURE_NOT_ENABLED' ||
          code === 'NOT_FOUND'
        ) {
          void this.loadEvidences();
        }
      }
    } finally {
      if (seq === this.evidenceRequestSeq) this.evidenceRequesting.set(false);
    }
  }

  private openViewer(
    item: AdminRetainedEvidenceItem,
    url: string,
    expiresAt: string,
    ttlSeconds?: number,
    elapsedMs = 0,
  ) {
    this.viewerSeq += 1;
    const viewerRevision = this.viewerSeq;
    if (this.viewerTimer !== undefined) clearTimeout(this.viewerTimer);
    this.viewerItem.set(item);
    this.viewerUrl.set(url);
    this.viewerExpiresAt.set(expiresAt);
    this.viewerOpen.set(true);
    this.evidenceFeedback.set('');
    this.evidenceFeedbackTone.set('neutral');
    // Inmune al desfase del reloj del navegador (AUD4-R3) sin ampliar jamás la vigencia concedida por Backend.
    const maxBudgetMs = 60_000;
    const remaining =
      typeof ttlSeconds === 'number' && Number.isFinite(ttlSeconds) && ttlSeconds > 0
        ? Math.max(0, Math.min(ttlSeconds * 1000, maxBudgetMs) - Math.max(0, elapsedMs))
        : Math.min(maxBudgetMs, Math.max(0, Date.parse(expiresAt) - Date.now()));
    this.viewerTimer = setTimeout(() => {
      if (viewerRevision !== this.viewerSeq) return;
      this.closeViewer(true);
    }, remaining);
  }

  private restoreEvidenceHeadingFocus() {
    if (typeof document === 'undefined') return;
    if (this.focusTimer !== undefined) {
      clearTimeout(this.focusTimer);
      this.focusTimer = undefined;
    }
    const seq = this.viewerSeq;
    const revision = this.session.revision();
    const focusHeading = () => {
      if (
        seq !== this.viewerSeq ||
        revision !== this.session.revision() ||
        !this.session.authenticated()
      ) {
        return;
      }
      document.getElementById('evidence-retained-heading')?.focus({ preventScroll: true });
    };
    queueMicrotask(focusHeading);
    this.focusTimer = setTimeout(() => {
      this.focusTimer = undefined;
      focusHeading();
    }, 150);
  }

  closeViewer(expired: boolean) {
    if (!this.viewerOpen() && !this.viewerUrl() && !expired) {
      if (this.pendingEvidenceFocusRestore) {
        this.pendingEvidenceFocusRestore = false;
        this.restoreEvidenceHeadingFocus();
      }
      return;
    }
    this.viewerSeq += 1;
    if (this.viewerTimer !== undefined) {
      clearTimeout(this.viewerTimer);
      this.viewerTimer = undefined;
    }
    if (this.focusTimer !== undefined) {
      clearTimeout(this.focusTimer);
      this.focusTimer = undefined;
    }
    const wasOpen = this.viewerOpen();
    this.viewerOpen.set(false);
    this.viewerUrl.set('');
    this.viewerExpiresAt.set('');
    this.viewerItem.set(null);
    if (expired) {
      this.pendingEvidenceFocusRestore = wasOpen;
      this.evidenceFeedbackTone.set('warning');
      this.evidenceFeedback.set(
        'La autorización temporal expiró. Vuelve a solicitar «Ver imagen» si lo necesitas.',
      );
    } else {
      this.pendingEvidenceFocusRestore = false;
    }
    this.restoreEvidenceHeadingFocus();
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
    this.pendingHideScope.set(null);
    this.pendingRestoreMeasure.set(null);
    this.dialogMode.set(mode);
  }

  openHideDialog(scope: AdminCaseHideableScope) {
    this.dialogError.set('');
    this.actionError.set('');
    this.actionFeedback.set('');
    this.pendingHideScope.set(scope);
    this.pendingRestoreMeasure.set(null);
    this.dialogMode.set('hide');
  }

  openRestoreDialog(measure: AdminCaseMeasureItem) {
    this.dialogError.set('');
    this.actionError.set('');
    this.actionFeedback.set('');
    this.pendingHideScope.set(null);
    this.pendingRestoreMeasure.set(measure);
    this.dialogMode.set('restore');
  }

  openSuspendDialog() {
    this.dialogError.set('');
    this.actionError.set('');
    this.actionFeedback.set('');
    this.suspendDialogOpen.set(true);
  }

  closeSuspendDialog() {
    if (this.acting()) return;
    this.suspendDialogOpen.set(false);
    this.dialogError.set('');
  }

  closeDialog() {
    if (this.acting()) return;
    this.dialogMode.set(null);
    this.pendingHideScope.set(null);
    this.pendingRestoreMeasure.set(null);
    this.dialogError.set('');
  }

  async submitCaseSuspend(payload: AdminSuspensionSubmitPayload) {
    const current = this.detail();
    const user = current?.reportedUser;
    if (!current || !user || this.acting()) return;
    this.acting.set(true);
    this.dialogError.set('');
    try {
      const created = await this.api.applyUserSuspension(
        user.id,
        {
          mode: payload.mode,
          durationPreset: payload.durationPreset,
          ...(payload.customDurationMinutes !== undefined
            ? { customDurationMinutes: payload.customDurationMinutes }
            : {}),
          reason: payload.reason,
          caseId: current.id,
          confirm: true,
        },
        payload.idempotencyKey,
      );
      this.suspendDialogOpen.set(false);
      this.actionFeedback.set(
        `Medida ${created.measureRef} aplicada y vinculada al expediente ${current.caseRef}.`,
      );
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
        const msg = adminErrorMessage(err, 'No se pudo aplicar la medida al usuario.');
        const code = apiErrorCode(err);
        this.dialogError.set(msg);
        if (code === 'CASE_STATUS_CONFLICT' || code === 'CASE_VERSION_CONFLICT') {
          this.suspendDialogOpen.set(false);
          this.actionError.set(msg);
          void this.load();
        }
      }
    } finally {
      this.acting.set(false);
    }
  }

  async submitDialog(result: AdminConfirmResult) {
    const current = this.detail();
    const mode = this.dialogMode();
    if (!current || !mode || this.acting()) return;
    const id = current.id;
    const rootSeq = this.loadSeq;
    this.acting.set(true);
    this.dialogError.set('');
    try {
      if (mode === 'hide') {
        const scope = this.pendingHideScope();
        if (!scope) return;
        const created = await this.api.hideCaseContent(
          id,
          {
            action: 'hide',
            contentScope: scope.contentScope,
            expectedContentVersion: scope.reportedFieldVersion,
            reason: result.reason,
            confirm: true,
          },
          result.idempotencyKey,
        );
        if (rootSeq !== this.loadSeq || id !== this.caseId) return;
        this.dialogMode.set(null);
        this.pendingHideScope.set(null);
        this.actionFeedback.set(`Ocultamiento ${created.measureRef} aplicado correctamente.`);
        await this.load();
        return;
      }

      if (mode === 'restore') {
        const measure = this.pendingRestoreMeasure();
        if (!measure) return;
        const restored = await this.api.restoreContentAction(
          measure.id,
          { reason: result.reason, confirm: true },
          result.idempotencyKey,
        );
        if (rootSeq !== this.loadSeq || id !== this.caseId) return;
        this.dialogMode.set(null);
        this.pendingRestoreMeasure.set(null);
        this.actionFeedback.set(
          restored.effectiveVisibility === 'hidden'
            ? `Medida ${restored.measure.measureRef} restaurada; el contenido sigue oculto por medidas vigentes (${restored.remainingActiveMeasureRefs.join(', ')}).`
            : `Medida ${restored.measure.measureRef} restaurada correctamente.`,
        );
        await this.load();
        return;
      }

      const updated =
        mode === 'close'
          ? await this.api.closeCase(id, {
              expectedVersion: current.version,
              outcome: result.outcome ?? 'no_action',
              reason: result.reason,
              ...(result.linkedMeasureId ? { linkedMeasureId: result.linkedMeasureId } : {}),
            })
          : await this.api.reopenCase(id, {
              expectedVersion: current.version,
              reason: result.reason,
            });
      if (rootSeq !== this.loadSeq || id !== this.caseId) return;
      this.detail.set(updated);
      this.dialogMode.set(null);
      this.actionFeedback.set(
        mode === 'close'
          ? 'Expediente cerrado correctamente.'
          : 'Expediente reabierto correctamente.',
      );
      await this.loadHistoryPage(null, []);
      void this.notifications.refreshPassive();
    } catch (err) {
      if (rootSeq === this.loadSeq && id === this.caseId) {
        if (apiErrorCode(err) === 'ADMIN_REAUTH_REQUIRED') {
          const ok = await this.session.requestReauthentication(
            'Confirma tu identidad reciente para ejecutar esta acción de moderación.',
          );
          this.dialogError.set(
            ok
              ? 'Identidad confirmada. Pulsa nuevamente para confirmar la operación.'
              : 'Se requiere confirmación de identidad reciente para continuar.',
          );
        } else {
          const msg = adminErrorMessage(
            err,
            'No se pudo completar la operación sobre el expediente.',
          );
          const code = apiErrorCode(err);
          this.dialogError.set(msg);
          if (
            code === 'CASE_VERSION_CONFLICT' ||
            code === 'CASE_STATUS_CONFLICT' ||
            code === 'CONTENT_VERSION_CHANGED'
          ) {
            this.dialogMode.set(null);
            this.pendingHideScope.set(null);
            this.pendingRestoreMeasure.set(null);
            this.actionError.set(msg);
            void this.load();
          }
        }
      }
    } finally {
      this.acting.set(false);
    }
  }

  private handleTransitionError(err: unknown) {
    const msg = adminErrorMessage(err, 'No se pudo actualizar el estado del expediente.');
    this.actionError.set(msg);
    if (apiErrorCode(err) === 'CASE_VERSION_CONFLICT') {
      void this.load();
    }
  }
}
