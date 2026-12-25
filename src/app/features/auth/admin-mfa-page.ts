import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { disabled, form, FormField, submit, validate } from '@angular/forms/signals';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { BrandLogo } from '../../shared/design/brand-logo';
import { ThemeToggle } from '../../shared/design/theme-toggle';
import { ArenaHero } from '../../shared/design/arena-hero';
import { AccessiblePage } from '../../shared/identity/accessible-page';
import { TextField } from '../../shared/identity/text-field';
import { Feedback } from '../../shared/identity/feedback';
import { recoveryCodeValid, totpValid } from '../../shared/identity/validators';
import { AdminSession, isApiUnavailableError } from '../../core/session/admin-session';
import { adminErrorMessage } from '../../core/api/admin-auth-api';

@Component({
  selector: 'app-admin-mfa-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonHeader,
    IonToolbar,
    IonButtons,
    IonContent,
    IonButton,
    RouterLink,
    BrandLogo,
    ThemeToggle,
    ArenaHero,
    TextField,
    Feedback,
    FormField,
  ],
  template: `
    <ion-header class="admin-arena-header">
      <ion-toolbar>
        <div class="admin-arena-toolbar">
          <div class="admin-arena-identity">
            <div class="arena-brand"><fc-brand-logo /><span>FCMatch</span></div>
            <span class="admin-arena-context">AdminWeb</span>
          </div>
          <ion-buttons><fc-theme-toggle /></ion-buttons>
        </div>
      </ion-toolbar>
    </ion-header>

    <ion-content class="admin-arena-content">
      <main class="admin-auth-shell">
        <fc-arena-hero />
        <section class="arena-panel admin-auth-card" aria-labelledby="admin-mfa-title">
          <header class="admin-form-heading">
            <p class="admin-eyebrow">Segundo factor obligatorio</p>
            <h1 id="admin-mfa-title">
              {{ mode() === 'totp' ? 'Verificación TOTP' : 'Código de recuperación' }}
            </h1>
            <p class="muted">
              @if (mode() === 'totp') {
                Introduce el código de 6 dígitos generado por tu aplicación autenticadora.
              } @else {
                Introduce uno de tus códigos de recuperación de un solo uso. El acceso con código de
                respaldo exigirá reautenticación para operaciones sensibles.
              }
            </p>
          </header>

          @if (mode() === 'totp') {
            <form (submit)="submitTotp($event)" novalidate [attr.aria-busy]="busy()">
              <fc-text-field
                label="Código TOTP (6 dígitos)"
                type="text"
                inputmode="numeric"
                autocomplete="one-time-code"
                [maxlength]="6"
                [digitsOnly]="true"
                placeholder="000000"
                helper="Conserva los ceros iniciales. Cada código solo puede usarse una vez."
                [formField]="totpFields.code"
              />
              <fc-feedback [busy]="busy()" [error]="error()" />
              <ion-button type="submit" expand="block" [disabled]="busy()">
                Verificar y entrar
              </ion-button>
            </form>
          } @else {
            <form (submit)="submitRecovery($event)" novalidate [attr.aria-busy]="busy()">
              <fc-text-field
                label="Código de recuperación"
                type="text"
                autocomplete="off"
                placeholder="XXXX-XXXX-XXXX-XXXX"
                helper="16 caracteres Base32 (se consumirá de inmediato)."
                [formField]="recoveryFields.code"
              />
              <fc-feedback [busy]="busy()" [error]="error()" />
              <ion-button type="submit" expand="block" [disabled]="busy()">
                Usar código de recuperación
              </ion-button>
            </form>
          }

          <div class="admin-mfa-alternatives">
            <ion-button
              type="button"
              fill="clear"
              class="admin-mfa-toggle-btn"
              [disabled]="busy()"
              (click)="toggleMode()"
            >
              {{ mode() === 'totp' ? 'Usar código de recuperación' : 'Volver a verificación TOTP' }}
            </ion-button>
            <a class="admin-back-link" routerLink="/iniciar-sesion" (click)="cancelChallenge()">
              Volver a iniciar sesión
            </a>
          </div>
        </section>
      </main>
    </ion-content>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      height: 100%;
      min-height: 0;
      min-width: 0;
      container-type: inline-size;
    }
    ion-content {
      flex: 1;
    }
  `,
})
export class AdminMfaPage extends AccessiblePage {
  private readonly session = inject(AdminSession);
  private readonly router = inject(Router);

  readonly mode = signal<'totp' | 'recovery'>('totp');
  readonly busy = signal(false);
  readonly error = signal('');

  readonly totpModel = signal({ code: '' });
  readonly totpFields = form(this.totpModel, (p) => {
    disabled(p, () => this.busy());
    validate(p.code, ({ value }) =>
      totpValid(value())
        ? undefined
        : { kind: 'totp', message: 'Introduce exactamente 6 dígitos numéricos.' },
    );
  });

  readonly recoveryModel = signal({ code: '' });
  readonly recoveryFields = form(this.recoveryModel, (p) => {
    disabled(p, () => this.busy());
    validate(p.code, ({ value }) =>
      recoveryCodeValid(value())
        ? undefined
        : { kind: 'recovery', message: 'Formato inválido (16 caracteres Base32).' },
    );
  });

  ionViewDidLeave() {
    this.totpModel.set({ code: '' });
    this.recoveryModel.set({ code: '' });
    this.error.set('');
  }

  toggleMode() {
    this.error.set('');
    this.mode.update((m) => (m === 'totp' ? 'recovery' : 'totp'));
  }

  cancelChallenge() {
    this.session.clearToUnauthenticated(false);
  }

  submitTotp(event: Event) {
    event.preventDefault();
    if (this.busy()) return;
    this.totpFields().markAsTouched();
    void submit(this.totpFields, async () => {
      this.busy.set(true);
      this.error.set('');
      const value = this.totpModel();
      try {
        await this.session.verifyTotp(value.code.trim());
        await this.router.navigateByUrl(this.session.returnUrl() || '/inicio', {
          replaceUrl: true,
        });
      } catch (error) {
        this.handleMfaError(error);
      } finally {
        this.totpFields.code().reset('');
        this.busy.set(false);
      }
    });
  }

  submitRecovery(event: Event) {
    event.preventDefault();
    if (this.busy()) return;
    this.recoveryFields().markAsTouched();
    void submit(this.recoveryFields, async () => {
      this.busy.set(true);
      this.error.set('');
      const value = this.recoveryModel();
      try {
        const view = await this.session.verifyRecoveryCode(value.code.trim());
        this.session.notice.set(
          `Accediste con un código de recuperación. Te quedan ${view.remainingRecoveryCodes} códigos disponibles.`,
        );
        await this.router.navigateByUrl(this.session.returnUrl() || '/inicio', {
          replaceUrl: true,
        });
      } catch (error) {
        this.handleMfaError(error);
      } finally {
        this.recoveryFields.code().reset('');
        this.busy.set(false);
      }
    });
  }

  private handleMfaError(error: unknown) {
    if (isApiUnavailableError(error)) {
      this.error.set(
        'La API no está disponible temporalmente. Conserva el desafío y vuelve a intentarlo.',
      );
      return;
    }
    if (error instanceof HttpErrorResponse && error.status === 401) {
      const message = adminErrorMessage(error, 'Código inválido.');
      this.error.set(message);
      if (message.includes('invalidado') || message.includes('expiró')) {
        this.session.clearToUnauthenticated(true, message);
      }
      return;
    }
    this.error.set(adminErrorMessage(error, 'No se pudo completar la verificación.'));
  }
}
