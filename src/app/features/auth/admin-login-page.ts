import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { disabled, email, form, FormField, required, submit } from '@angular/forms/signals';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { BrandLogo } from '../../shared/design/brand-logo';
import { ThemeToggle } from '../../shared/design/theme-toggle';
import { AdminHero } from '../../shared/admin/admin-hero';
import { AccessiblePage } from '../../shared/identity/accessible-page';
import { TextField } from '../../shared/identity/text-field';
import { Feedback } from '../../shared/identity/feedback';
import { AdminSession, isApiUnavailableError } from '../../core/session/admin-session';
import { adminErrorMessage } from '../../core/api/admin-auth-api';

@Component({
  selector: 'app-admin-login-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonHeader,
    IonToolbar,
    IonButtons,
    IonContent,
    IonButton,
    BrandLogo,
    ThemeToggle,
    AdminHero,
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
        <fc-admin-hero />
        <section class="arena-panel admin-auth-card" aria-labelledby="admin-login-title">
          <header class="admin-form-heading">
            <p class="admin-eyebrow">Panel del propietario</p>
            <h1 id="admin-login-title">Iniciar sesión</h1>
            <p class="muted">Ingresa tus credenciales para continuar al segundo factor.</p>
          </header>

          <form (submit)="send($event)" novalidate [attr.aria-busy]="busy()">
            <fc-text-field
              label="Correo administrativo"
              type="email"
              inputmode="email"
              autocomplete="email"
              [formField]="fields.email"
            />
            <fc-text-field
              label="Contraseña"
              type="password"
              autocomplete="current-password"
              [formField]="fields.password"
            />
            <fc-feedback [busy]="busy()" [error]="error()" [message]="message()" />
            <ion-button type="submit" expand="block" [disabled]="busy()">Continuar</ion-button>
          </form>

          <p class="admin-auth-note muted">
            Acceso restringido al propietario. Sin registro público.
          </p>
          <details class="admin-details">
            <summary>¿Perdiste tu contraseña o autenticador?</summary>
            <p class="muted">
              No existe recuperación por correo. Ejecuta <code>admin:recover</code> desde el
              servidor para restablecer el acceso y verificar un nuevo factor MFA.
            </p>
          </details>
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
export class AdminLoginPage extends AccessiblePage {
  private readonly session = inject(AdminSession);
  private readonly router = inject(Router);

  readonly busy = signal(false);
  readonly error = signal('');
  readonly message = signal('');
  readonly model = signal({ email: '', password: '' });
  readonly fields = form(this.model, (p) => {
    disabled(p, () => this.busy());
    required(p.email, { message: 'Escribe tu correo administrativo.' });
    email(p.email, { message: 'Escribe un correo válido.' });
    required(p.password, { message: 'Escribe tu contraseña.' });
  });

  ionViewWillEnter() {
    const notice = this.session.notice();
    if (notice) {
      this.message.set(notice);
      this.session.notice.set('');
    }
  }

  ionViewDidLeave() {
    this.model.set({ email: '', password: '' });
    this.error.set('');
    this.message.set('');
  }

  send(event: Event) {
    event.preventDefault();
    if (this.busy()) return;
    this.fields().markAsTouched();
    void submit(this.fields, async () => {
      this.busy.set(true);
      this.error.set('');
      this.message.set('');
      const value = this.model();
      try {
        await this.session.loginStep1({
          email: value.email.trim(),
          password: value.password,
        });
        await this.router.navigateByUrl('/verificacion-mfa', { replaceUrl: true });
      } catch (error) {
        if (isApiUnavailableError(error)) {
          this.error.set('API no disponible temporalmente. Reintenta en unos instantes.');
        } else if (error instanceof HttpErrorResponse && error.status === 401) {
          this.error.set('Correo o contraseña incorrectos.');
        } else {
          this.error.set(adminErrorMessage(error, 'No se pudo iniciar sesión.'));
        }
      } finally {
        this.fields.password().reset('');
        this.busy.set(false);
      }
    });
  }
}
