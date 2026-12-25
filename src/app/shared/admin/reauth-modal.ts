import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { form, FormField, required, submit, validate } from '@angular/forms/signals';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonModal } from '@ionic/angular/ion-modal';
import { closeOutline, shieldCheckmarkOutline } from 'ionicons/icons';
import { AdminSession } from '../../core/session/admin-session';
import { adminErrorMessage } from '../../core/api/admin-auth-api';
import { TextField } from '../identity/text-field';
import { Feedback } from '../identity/feedback';
import { totpValid } from '../identity/validators';

@Component({
  selector: 'fc-reauth-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonModal, IonButton, IonIcon, TextField, Feedback, FormField],
  template: `<ion-modal
    class="admin-reauth-modal"
    [isOpen]="session.reauthDialog().open"
    (didDismiss)="handleDismiss()"
    aria-labelledby="admin-reauth-title"
  >
    <ng-template>
      <section class="admin-modal-panel" role="dialog" aria-labelledby="admin-reauth-title">
        <header class="admin-modal-header">
          <div class="admin-modal-heading">
            <span class="admin-modal-icon" aria-hidden="true">
              <ion-icon [icon]="shieldIcon" />
            </span>
            <div>
              <h2 id="admin-reauth-title">Confirmar identidad reciente</h2>
              <p class="muted">{{ session.reauthDialog().reason }}</p>
            </div>
          </div>
          <ion-button
            class="modal-close-btn"
            fill="clear"
            type="button"
            aria-label="Cerrar diálogo de reautenticación"
            (click)="cancel()"
          >
            <ion-icon slot="icon-only" [icon]="closeIcon" aria-hidden="true" />
          </ion-button>
        </header>
        <div class="admin-modal-body">
          <form (submit)="confirm($event)" novalidate [attr.aria-busy]="busy()">
            <fc-text-field
              label="Contraseña actual"
              type="password"
              autocomplete="current-password"
              [formField]="fields.password"
            />
            <fc-text-field
              label="Código TOTP (6 dígitos)"
              type="text"
              inputmode="numeric"
              autocomplete="one-time-code"
              [maxlength]="6"
              [digitsOnly]="true"
              helper="Introduce el código actual de tu aplicación autenticadora."
              [formField]="fields.totpCode"
            />
            <fc-feedback [busy]="busy()" [error]="error()" />
            <div class="admin-modal-actions">
              <ion-button type="button" fill="outline" [disabled]="busy()" (click)="cancel()">
                Cancelar
              </ion-button>
              <ion-button type="submit" [disabled]="busy()">Confirmar identidad</ion-button>
            </div>
          </form>
        </div>
      </section>
    </ng-template>
  </ion-modal>`,
})
export class ReauthModal {
  protected readonly session = inject(AdminSession);
  protected readonly shieldIcon = shieldCheckmarkOutline;
  protected readonly closeIcon = closeOutline;

  readonly busy = signal(false);
  readonly error = signal('');
  readonly model = signal({ password: '', totpCode: '' });
  readonly fields = form(this.model, (p) => {
    required(p.password, { message: 'Escribe tu contraseña actual.' });
    validate(p.totpCode, ({ value }) =>
      totpValid(value())
        ? undefined
        : { kind: 'totp', message: 'Introduce exactamente 6 dígitos numéricos.' },
    );
  });

  confirm(event: Event) {
    event.preventDefault();
    if (this.busy()) return;
    this.fields().markAsTouched();
    void submit(this.fields, async () => {
      this.busy.set(true);
      this.error.set('');
      const value = this.model();
      try {
        await this.session.reauthenticate(value.password, value.totpCode.trim());
        this.resetForm();
        this.session.finishReauthentication(true);
      } catch (error) {
        this.error.set(
          adminErrorMessage(error, 'No se pudo confirmar tu identidad. Revisa tus datos.'),
        );
        this.fields.totpCode().reset('');
      } finally {
        this.busy.set(false);
      }
    });
  }

  cancel() {
    if (this.busy()) return;
    this.resetForm();
    this.session.finishReauthentication(false);
  }

  handleDismiss() {
    if (this.session.reauthDialog().open) {
      this.resetForm();
      this.session.finishReauthentication(false);
    }
  }

  private resetForm() {
    this.model.set({ password: '', totpCode: '' });
    this.error.set('');
  }
}
