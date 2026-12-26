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
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonModal } from '@ionic/angular/ion-modal';
import { IonSelect } from '@ionic/angular/ion-select';
import { IonSelectOption } from '@ionic/angular/ion-select-option';
import { IonTextarea } from '@ionic/angular/ion-textarea';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { Feedback } from '../identity/feedback';

export interface AdminConfirmResult {
  readonly outcome?: 'no_action' | 'insufficient_evidence';
  readonly reason: string;
}

@Component({
  selector: 'fc-admin-confirm-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonModal,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonButton,
    IonSelect,
    IonSelectOption,
    IonTextarea,
    Feedback,
  ],
  template: `
    <ion-modal
      [isOpen]="open()"
      cssClass="admin-reauth-modal"
      [backdropDismiss]="!busy()"
      (didDismiss)="handleDismiss()"
    >
      <ng-template>
        <ion-header>
          <ion-toolbar>
            <ion-title id="admin-confirm-title">{{ title() }}</ion-title>
          </ion-toolbar>
        </ion-header>
        <ion-content>
          <form
            class="admin-reauth-form"
            role="alertdialog"
            aria-labelledby="admin-confirm-title"
            (submit)="submit($event)"
            novalidate
          >
            <p class="admin-muted">{{ description() }}</p>

            @if (requireOutcome()) {
              <div class="admin-field-group">
                <ion-select
                  fill="outline"
                  label="Resultado del cierre"
                  labelPlacement="stacked"
                  interface="popover"
                  [value]="outcome()"
                  [disabled]="busy()"
                  (ionChange)="onOutcomeChange($event)"
                >
                  <ion-select-option value="no_action"> Sin intervención </ion-select-option>
                  <ion-select-option value="insufficient_evidence">
                    Evidencia insuficiente
                  </ion-select-option>
                </ion-select>
              </div>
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

            <div class="admin-actions-row">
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
                [disabled]="busy() || !canSubmit()"
              >
                {{ confirmLabel() }}
              </ion-button>
            </div>
          </form>
        </ion-content>
      </ng-template>
    </ion-modal>
  `,
})
export class AdminConfirmDialog {
  readonly open = input<boolean>(false);
  readonly title = input.required<string>();
  readonly description = input.required<string>();
  readonly confirmLabel = input<string>('Confirmar');
  readonly requireOutcome = input<boolean>(false);
  readonly requireReason = input<boolean>(true);
  readonly busy = input<boolean>(false);
  readonly error = input<string>('');

  readonly confirmed = output<AdminConfirmResult>();
  readonly cancelled = output<void>();

  readonly outcome = signal<'no_action' | 'insufficient_evidence'>('no_action');
  readonly reason = signal('');
  readonly localError = signal('');

  readonly trimmedReason = computed(() => this.reason().trim());
  readonly canSubmit = computed(() => {
    if (!this.requireReason()) return true;
    const len = this.trimmedReason().length;
    return len >= 10 && len <= 500;
  });

  constructor() {
    effect(() => {
      if (!this.open()) {
        this.reason.set('');
        this.localError.set('');
        this.outcome.set('no_action');
      }
    });
  }

  onOutcomeChange(event: CustomEvent<{ value?: string }>) {
    const val = event.detail.value;
    if (val === 'no_action' || val === 'insufficient_evidence') {
      this.outcome.set(val);
    }
  }

  onReasonInput(event: CustomEvent<{ value?: string | null }>) {
    this.reason.set(event.detail.value ?? '');
    this.localError.set('');
  }

  submit(event: Event) {
    event.preventDefault();
    if (this.busy()) return;
    if (this.requireReason()) {
      const text = this.trimmedReason();
      if (text.length < 10 || text.length > 500) {
        this.localError.set('Ingresa un motivo entre 10 y 500 caracteres.');
        return;
      }
    }
    this.confirmed.emit({
      ...(this.requireOutcome() ? { outcome: this.outcome() } : {}),
      reason: this.trimmedReason(),
    });
  }

  handleDismiss() {
    if (this.open() && !this.busy()) {
      this.cancelled.emit();
    }
  }
}
