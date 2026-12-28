import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonModal } from '@ionic/angular/ion-modal';
import { IonSelect } from '@ionic/angular/ion-select';
import { IonSelectOption } from '@ionic/angular/ion-select-option';
import { IonTextarea } from '@ionic/angular/ion-textarea';
import { closeOutline, shieldCheckmarkOutline } from 'ionicons/icons';
import { Feedback } from '../identity/feedback';

export interface AdminConfirmMeasureOption {
  readonly id: string;
  readonly label: string;
}

export interface AdminConfirmResult {
  readonly outcome?: 'no_action' | 'insufficient_evidence' | 'measure_applied';
  readonly linkedMeasureId?: string;
  readonly reason: string;
  readonly idempotencyKey: string;
}

function generateConfirmIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `adm-${crypto.randomUUID()}`;
  }
  return `adm-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

@Component({
  selector: 'fc-admin-confirm-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonModal, IonButton, IonIcon, IonSelect, IonSelectOption, IonTextarea, Feedback],
  template: `
    <ion-modal
      [isOpen]="open()"
      cssClass="admin-reauth-modal"
      [backdropDismiss]="!busy()"
      (didDismiss)="handleDismiss()"
      aria-labelledby="admin-confirm-title"
    >
      <ng-template>
        <section
          class="admin-modal-panel"
          role="alertdialog"
          aria-labelledby="admin-confirm-title"
          aria-describedby="admin-confirm-desc"
        >
          <header class="admin-modal-header">
            <div class="admin-modal-heading">
              <span class="admin-modal-icon" aria-hidden="true">
                <ion-icon [icon]="shieldIcon" />
              </span>
              <div>
                <h2 id="admin-confirm-title">{{ title() }}</h2>
                <p id="admin-confirm-desc" class="muted">{{ description() }}</p>
              </div>
            </div>
            <ion-button
              class="modal-close-btn"
              fill="clear"
              type="button"
              aria-label="Cerrar diálogo"
              [disabled]="busy()"
              (click)="cancelled.emit()"
            >
              <ion-icon slot="icon-only" [icon]="closeIcon" aria-hidden="true" />
            </ion-button>
          </header>

          <div class="admin-modal-body">
            <form (submit)="submit($event)" novalidate [attr.aria-busy]="busy()">
              @if (requireOutcome()) {
                <div class="admin-field-group">
                  <ion-select
                    fill="outline"
                    label="Resultado del cierre"
                    labelPlacement="stacked"
                    interface="popover"
                    [interfaceOptions]="{ cssClass: 'admin-select-popover' }"
                    [value]="outcome()"
                    [disabled]="busy()"
                    (ionChange)="onOutcomeChange($event)"
                  >
                    <ion-select-option value="no_action"> Sin intervención </ion-select-option>
                    <ion-select-option value="insufficient_evidence">
                      Evidencia insuficiente
                    </ion-select-option>
                    @if (availableMeasures().length > 0) {
                      <ion-select-option value="measure_applied">
                        Medida aplicada
                      </ion-select-option>
                    }
                  </ion-select>
                </div>

                @if (outcome() === 'measure_applied') {
                  <div class="admin-field-group">
                    <ion-select
                      fill="outline"
                      label="Medida registrada vinculada"
                      labelPlacement="stacked"
                      interface="popover"
                      [interfaceOptions]="{ cssClass: 'admin-select-popover' }"
                      [value]="linkedMeasureId()"
                      [disabled]="busy()"
                      (ionChange)="onMeasureChange($event)"
                    >
                      @for (m of availableMeasures(); track m.id) {
                        <ion-select-option [value]="m.id">{{ m.label }}</ion-select-option>
                      }
                    </ion-select>
                  </div>
                }
              }

              @if (requireReason()) {
                <div class="admin-field-group">
                  <ion-textarea
                    fill="outline"
                    label="Motivo obligatorio"
                    labelPlacement="stacked"
                    [rows]="4"
                    [maxlength]="500"
                    [value]="reason()"
                    [disabled]="busy()"
                    placeholder="Describe brevemente la justificación de esta decisión (mínimo 10 caracteres)."
                    (ionInput)="onReasonInput($event)"
                  />
                  <p class="admin-field-help" aria-live="polite">
                    {{ trimmedReason().length }} / 500 caracteres (mínimo 10).
                  </p>
                </div>
              }

              <fc-feedback
                [error]="error() || localError()"
                [busy]="busy()"
                busyText="Guardando decisión..."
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
                  [color]="confirmColor()"
                  [disabled]="busy() || !canSubmit()"
                >
                  {{ confirmLabel() }}
                </ion-button>
              </div>
            </form>
          </div>
        </section>
      </ng-template>
    </ion-modal>
  `,
})
export class AdminConfirmDialog {
  protected readonly shieldIcon = shieldCheckmarkOutline;
  protected readonly closeIcon = closeOutline;

  readonly open = input<boolean>(false);
  readonly title = input.required<string>();
  readonly description = input.required<string>();
  readonly confirmLabel = input<string>('Confirmar');
  readonly confirmColor = input<'primary' | 'danger'>('primary');
  readonly requireOutcome = input<boolean>(false);
  readonly availableMeasures = input<readonly AdminConfirmMeasureOption[]>([]);
  readonly requireReason = input<boolean>(true);
  readonly busy = input<boolean>(false);
  readonly error = input<string>('');

  readonly confirmed = output<AdminConfirmResult>();
  readonly cancelled = output<void>();

  readonly outcome = signal<'no_action' | 'insufficient_evidence' | 'measure_applied'>('no_action');
  readonly linkedMeasureId = signal('');
  readonly reason = signal('');
  readonly localError = signal('');
  private intentSignature = '';
  private intentKey = '';

  readonly trimmedReason = computed(() => this.reason().trim());
  readonly canSubmit = computed(() => {
    if (this.requireOutcome() && this.outcome() === 'measure_applied' && !this.linkedMeasureId()) {
      return false;
    }
    if (!this.requireReason()) return true;
    const len = this.trimmedReason().length;
    return len >= 10 && len <= 500;
  });

  constructor() {
    effect(() => {
      if (!this.open()) {
        this.intentSignature = '';
        this.intentKey = '';
        this.reason.set('');
        this.localError.set('');
        this.outcome.set('no_action');
        this.linkedMeasureId.set('');
      }
    });
  }

  onOutcomeChange(event: CustomEvent<{ value?: string }>) {
    const val = event.detail.value;
    if (val === 'no_action' || val === 'insufficient_evidence' || val === 'measure_applied') {
      this.outcome.set(val);
      if (val === 'measure_applied' && !this.linkedMeasureId()) {
        this.linkedMeasureId.set(this.availableMeasures()[0]?.id ?? '');
      }
      this.localError.set('');
    }
  }

  onMeasureChange(event: CustomEvent<{ value?: string }>) {
    this.linkedMeasureId.set((event.detail.value ?? '').toString());
    this.localError.set('');
  }

  onReasonInput(event: CustomEvent<{ value?: string | null }>) {
    this.reason.set(event.detail.value ?? '');
    this.localError.set('');
  }

  submit(event: Event) {
    event.preventDefault();
    if (this.busy()) return;
    if (this.requireOutcome() && this.outcome() === 'measure_applied' && !this.linkedMeasureId()) {
      this.localError.set('Selecciona la medida registrada vinculada al expediente.');
      return;
    }
    if (this.requireReason()) {
      const text = this.trimmedReason();
      if (text.length < 10 || text.length > 500) {
        this.localError.set('Ingresa un motivo entre 10 y 500 caracteres.');
        return;
      }
    }
    const reason = this.trimmedReason();
    const signature = JSON.stringify({
      title: this.title(),
      description: this.description(),
      outcome: this.requireOutcome() ? this.outcome() : null,
      linkedMeasureId:
        this.requireOutcome() && this.outcome() === 'measure_applied'
          ? this.linkedMeasureId()
          : null,
      reason,
    });
    if (signature !== this.intentSignature || !this.intentKey) {
      this.intentSignature = signature;
      this.intentKey = generateConfirmIdempotencyKey();
    }
    this.confirmed.emit({
      ...(this.requireOutcome() ? { outcome: this.outcome() } : {}),
      ...(this.requireOutcome() && this.outcome() === 'measure_applied'
        ? { linkedMeasureId: this.linkedMeasureId() }
        : {}),
      reason,
      idempotencyKey: this.intentKey,
    });
  }

  handleDismiss() {
    if (this.open() && !this.busy()) {
      this.cancelled.emit();
    }
  }
}
