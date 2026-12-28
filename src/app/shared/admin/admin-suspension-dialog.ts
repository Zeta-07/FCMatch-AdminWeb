import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonInput } from '@ionic/angular/ion-input';
import { IonModal } from '@ionic/angular/ion-modal';
import { IonSelect } from '@ionic/angular/ion-select';
import { IonSelectOption } from '@ionic/angular/ion-select-option';
import { IonTextarea } from '@ionic/angular/ion-textarea';
import { closeOutline, shieldCheckmarkOutline } from 'ionicons/icons';
import { AdminConsoleApi } from '../../core/api/admin-console-api';
import { adminErrorMessage } from '../../core/api/admin-auth-api';
import type {
  AdminAccountMeasureMode,
  AdminSuspensionDurationPreset,
  AdminUserSuspensionImpactResponse,
} from '../../core/api/types.gen';
import { Feedback } from '../identity/feedback';
import { formatLocalDateTime } from './admin-labels';

export interface AdminSuspensionSubmitPayload {
  readonly mode: AdminAccountMeasureMode;
  readonly durationPreset: AdminSuspensionDurationPreset;
  readonly customDurationMinutes?: number;
  readonly reason: string;
  readonly caseId?: string;
  readonly idempotencyKey: string;
}

const PRESET_MINUTES: Record<Exclude<AdminSuspensionDurationPreset, 'custom'>, number> = {
  '24h': 1_440,
  '3d': 4_320,
  '7d': 10_080,
  '14d': 20_160,
  '30d': 43_200,
};

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `adm-${crypto.randomUUID()}`;
  }
  return `adm-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

@Component({
  selector: 'fc-admin-suspension-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonModal,
    IonButton,
    IonIcon,
    IonSelect,
    IonSelectOption,
    IonInput,
    IonTextarea,
    Feedback,
  ],
  template: `
    <ion-modal
      [isOpen]="open()"
      cssClass="admin-reauth-modal"
      [backdropDismiss]="!busy()"
      (didDismiss)="handleDismiss()"
      aria-labelledby="admin-suspension-title"
    >
      <ng-template>
        <section
          class="admin-modal-panel"
          role="alertdialog"
          aria-labelledby="admin-suspension-title"
          aria-describedby="admin-suspension-desc"
        >
          <header class="admin-modal-header admin-modal-header-compact">
            <div class="admin-modal-heading">
              <span class="admin-modal-icon" aria-hidden="true">
                <ion-icon [icon]="shieldIcon" />
              </span>
              <div>
                <h2 id="admin-suspension-title">Aplicar medida a {{ username() }}</h2>
              </div>
            </div>
            <ion-button
              class="modal-close-btn"
              fill="clear"
              type="button"
              aria-label="Cerrar diálogo de medida"
              [disabled]="busy()"
              (click)="cancelled.emit()"
            >
              <ion-icon slot="icon-only" [icon]="closeIcon" aria-hidden="true" />
            </ion-button>
          </header>

          <div class="admin-modal-body">
            <p id="admin-suspension-desc" class="admin-field-help admin-modal-lead">
              La sanción no altera resultados, tablas, llaves ni membresías deportivas.
              @if (caseRef()) {
                Se vinculará al expediente {{ caseRef() }}.
              }
            </p>
            <form (submit)="submit($event)" novalidate [attr.aria-busy]="busy()">
              <div class="admin-field-group">
                <ion-select
                  fill="outline"
                  label="Modalidad de suspensión"
                  labelPlacement="stacked"
                  interface="popover"
                  [interfaceOptions]="{ cssClass: 'admin-select-popover' }"
                  [value]="mode()"
                  [disabled]="busy()"
                  (ionChange)="onModeChange($event)"
                >
                  <ion-select-option value="restricted">Acceso restringido</ion-select-option>
                  <ion-select-option value="full_block">Bloqueo total</ion-select-option>
                </ion-select>
              </div>

              @if (mode() === 'restricted') {
                <div class="admin-impact-box admin-impact-info" role="note">
                  <strong>Alcance de acceso restringido</strong>
                  <p class="admin-field-help">
                    Conserva partidos y torneos actuales, gestión, inicio de torneos abiertos
                    elegibles, transferencia voluntaria, colaboración, terceros ya delegados y
                    controles de seguridad. Impide crear torneos, publicar borradores, nuevas
                    inscripciones, asumir nuevas organizaciones y acciones sociales.
                  </p>
                </div>
              } @else {
                <div
                  class="admin-impact-box"
                  [class.admin-impact-danger]="impactBlocked()"
                  [class.admin-impact-ok]="!impactLoading() && impact()?.canApplyFullBlock"
                  role="status"
                >
                  <strong>Evaluación de impacto deportivo para bloqueo total</strong>
                  @if (impactLoading()) {
                    <p class="admin-field-help">Verificando compromisos competitivos activos...</p>
                  } @else if (impactError()) {
                    <p class="admin-field-help">{{ impactError() }}</p>
                    <p class="admin-field-help">
                      Ante incertidumbre el bloqueo total permanece deshabilitado.
                    </p>
                  } @else if (impact(); as imp) {
                    @if (imp.canApplyFullBlock) {
                      <p class="admin-field-help">
                        Sin compromisos deportivos activos detectados. El bloqueo total revocará
                        todas las sesiones Web y móvil inmediatamente y se revalidará dentro de la
                        transacción.
                      </p>
                    } @else {
                      <p class="admin-field-help">
                        Bloqueo total no permitido mientras existan compromisos deportivos activos.
                        Utiliza Acceso restringido:
                      </p>
                      <ul class="admin-impact-list">
                        @for (reason of imp.blockingReasons; track reason) {
                          <li>{{ reason }}</li>
                        }
                      </ul>
                    }
                  }
                </div>
              }

              <div class="admin-field-group">
                <ion-select
                  fill="outline"
                  label="Duración"
                  labelPlacement="stacked"
                  interface="popover"
                  [interfaceOptions]="{ cssClass: 'admin-select-popover' }"
                  [value]="durationPreset()"
                  [disabled]="busy()"
                  (ionChange)="onPresetChange($event)"
                >
                  <ion-select-option value="24h">24 horas</ion-select-option>
                  <ion-select-option value="3d">3 días</ion-select-option>
                  <ion-select-option value="7d">7 días</ion-select-option>
                  <ion-select-option value="14d">14 días</ion-select-option>
                  <ion-select-option value="30d">30 días</ion-select-option>
                  <ion-select-option value="custom">Personalizada (1 h–30 d)</ion-select-option>
                </ion-select>
              </div>

              @if (durationPreset() === 'custom') {
                <div class="admin-custom-duration-row">
                  <ion-input
                    fill="outline"
                    type="number"
                    label="Cantidad"
                    labelPlacement="stacked"
                    [min]="1"
                    [max]="customUnit() === 'days' ? 30 : 720"
                    [value]="customValue()"
                    [disabled]="busy()"
                    (ionInput)="onCustomValueInput($event)"
                  />
                  <ion-select
                    fill="outline"
                    label="Unidad"
                    labelPlacement="stacked"
                    interface="popover"
                    [interfaceOptions]="{ cssClass: 'admin-select-popover' }"
                    [value]="customUnit()"
                    [disabled]="busy()"
                    (ionChange)="onCustomUnitChange($event)"
                  >
                    <ion-select-option value="hours">Horas</ion-select-option>
                    <ion-select-option value="days">Días</ion-select-option>
                  </ion-select>
                </div>
              }

              <p class="admin-field-help">
                Vencimiento estimado (hora local): <strong>{{ estimatedExpiryLabel() }}</strong>
              </p>

              <div class="admin-field-group">
                <ion-textarea
                  fill="outline"
                  label="Motivo obligatorio (interno y auditado)"
                  labelPlacement="stacked"
                  [rows]="4"
                  [maxlength]="500"
                  [value]="reason()"
                  [disabled]="busy()"
                  placeholder="Justifica claramente la medida administrativa (mínimo 10 caracteres)."
                  (ionInput)="onReasonInput($event)"
                />
                <p class="admin-field-help" aria-live="polite">
                  {{ trimmedReason().length }} / 500 caracteres (mínimo 10).
                </p>
              </div>

              <fc-feedback
                [error]="error() || localError()"
                [busy]="busy()"
                busyText="Aplicando medida administrativa..."
              />

              <div class="admin-modal-actions">
                <ion-button
                  type="button"
                  fill="outline"
                  class="admin-action-btn"
                  [disabled]="busy()"
                  (click)="cancelled.emit()"
                >
                  Cancelar
                </ion-button>
                <ion-button
                  type="submit"
                  class="admin-action-btn"
                  [color]="mode() === 'full_block' ? 'danger' : 'primary'"
                  [disabled]="busy() || !canSubmit()"
                >
                  {{ mode() === 'full_block' ? 'Aplicar bloqueo total' : 'Aplicar restricción' }}
                </ion-button>
              </div>
            </form>
          </div>
        </section>
      </ng-template>
    </ion-modal>
  `,
})
export class AdminSuspensionDialog {
  private readonly api = inject(AdminConsoleApi);

  protected readonly shieldIcon = shieldCheckmarkOutline;
  protected readonly closeIcon = closeOutline;

  readonly open = input<boolean>(false);
  readonly userId = input.required<string>();
  readonly username = input.required<string>();
  readonly caseId = input<string | null>(null);
  readonly caseRef = input<string | null>(null);
  readonly busy = input<boolean>(false);
  readonly error = input<string>('');

  readonly confirmed = output<AdminSuspensionSubmitPayload>();
  readonly cancelled = output<void>();

  readonly mode = signal<AdminAccountMeasureMode>('restricted');
  readonly durationPreset = signal<AdminSuspensionDurationPreset>('24h');
  readonly customValue = signal<string>('2');
  readonly customUnit = signal<'hours' | 'days'>('hours');
  readonly reason = signal('');
  readonly localError = signal('');

  readonly impact = signal<AdminUserSuspensionImpactResponse | null>(null);
  readonly impactLoading = signal(false);
  readonly impactError = signal('');

  private impactSeq = 0;
  private intentSignature = '';
  private intentKey = '';

  readonly trimmedReason = computed(() => this.reason().trim());

  readonly resolvedMinutes = computed<number | null>(() => {
    const preset = this.durationPreset();
    if (preset !== 'custom') return PRESET_MINUTES[preset];
    const parsed = Number.parseInt(this.customValue().trim(), 10);
    if (!Number.isInteger(parsed) || parsed < 1) return null;
    const minutes = this.customUnit() === 'days' ? parsed * 1_440 : parsed * 60;
    return minutes >= 60 && minutes <= 43_200 ? minutes : null;
  });

  readonly estimatedExpiryLabel = computed(() => {
    const minutes = this.resolvedMinutes();
    if (minutes === null) return 'Duración fuera de rango (1 h a 30 días)';
    return formatLocalDateTime(new Date(Date.now() + minutes * 60_000).toISOString());
  });

  readonly impactBlocked = computed(() => {
    if (this.mode() !== 'full_block') return false;
    if (this.impactLoading() || this.impactError()) return true;
    return this.impact()?.canApplyFullBlock !== true;
  });

  readonly canSubmit = computed(() => {
    const len = this.trimmedReason().length;
    if (len < 10 || len > 500) return false;
    if (this.resolvedMinutes() === null) return false;
    if (this.mode() === 'full_block' && this.impactBlocked()) return false;
    return true;
  });

  constructor() {
    effect(() => {
      const isOpen = this.open();
      const uid = this.userId();
      if (!isOpen) {
        this.impactSeq += 1;
        this.intentSignature = '';
        this.intentKey = '';
        this.mode.set('restricted');
        this.durationPreset.set('24h');
        this.customValue.set('2');
        this.customUnit.set('hours');
        this.reason.set('');
        this.localError.set('');
        this.impact.set(null);
        this.impactError.set('');
        this.impactLoading.set(false);
        return;
      }
      if (uid) {
        void this.loadImpact(uid);
      }
    });
  }

  private async loadImpact(userId: string) {
    const seq = ++this.impactSeq;
    this.impactLoading.set(true);
    this.impactError.set('');
    try {
      const res = await this.api.getUserSuspensionImpact(userId);
      if (seq !== this.impactSeq) return;
      this.impact.set(res);
    } catch (err) {
      if (seq !== this.impactSeq) return;
      this.impactError.set(
        adminErrorMessage(err, 'No se pudo evaluar el impacto deportivo del usuario.'),
      );
    } finally {
      if (seq === this.impactSeq) this.impactLoading.set(false);
    }
  }

  onModeChange(event: CustomEvent<{ value?: string }>) {
    const val = event.detail.value;
    if (val === 'restricted' || val === 'full_block') {
      this.mode.set(val);
      this.localError.set('');
    }
  }

  onPresetChange(event: CustomEvent<{ value?: string }>) {
    const val = event.detail.value;
    if (
      val === '24h' ||
      val === '3d' ||
      val === '7d' ||
      val === '14d' ||
      val === '30d' ||
      val === 'custom'
    ) {
      this.durationPreset.set(val);
      this.localError.set('');
    }
  }

  onCustomValueInput(event: CustomEvent<{ value?: string | null }>) {
    this.customValue.set((event.detail.value ?? '').toString());
    this.localError.set('');
  }

  onCustomUnitChange(event: CustomEvent<{ value?: string }>) {
    const val = event.detail.value;
    if (val === 'hours' || val === 'days') {
      this.customUnit.set(val);
      this.localError.set('');
    }
  }

  onReasonInput(event: CustomEvent<{ value?: string | null }>) {
    this.reason.set(event.detail.value ?? '');
    this.localError.set('');
  }

  submit(event: Event) {
    event.preventDefault();
    if (this.busy()) return;
    const minutes = this.resolvedMinutes();
    if (minutes === null) {
      this.localError.set('La duración personalizada debe estar entre 1 hora y 30 días.');
      return;
    }
    const text = this.trimmedReason();
    if (text.length < 10 || text.length > 500) {
      this.localError.set('Ingresa un motivo entre 10 y 500 caracteres.');
      return;
    }
    if (this.mode() === 'full_block' && this.impactBlocked()) {
      this.localError.set(
        'No se puede aplicar bloqueo total mientras existan compromisos activos o sin verificar.',
      );
      return;
    }
    const linkedCase = this.caseId();
    const signature = JSON.stringify({
      userId: this.userId(),
      caseId: linkedCase ?? null,
      mode: this.mode(),
      durationPreset: this.durationPreset(),
      customDurationMinutes: this.durationPreset() === 'custom' ? minutes : null,
      reason: text,
    });
    if (signature !== this.intentSignature || !this.intentKey) {
      this.intentSignature = signature;
      this.intentKey = generateIdempotencyKey();
    }
    this.confirmed.emit({
      mode: this.mode(),
      durationPreset: this.durationPreset(),
      ...(this.durationPreset() === 'custom' ? { customDurationMinutes: minutes } : {}),
      reason: text,
      ...(linkedCase ? { caseId: linkedCase } : {}),
      idempotencyKey: this.intentKey,
    });
  }

  handleDismiss() {
    if (this.open() && !this.busy()) {
      this.cancelled.emit();
    }
  }
}
