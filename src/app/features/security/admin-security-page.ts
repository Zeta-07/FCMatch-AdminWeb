import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { disabled, form, FormField, required, submit, validate } from '@angular/forms/signals';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import {
  copyOutline,
  keyOutline,
  lockClosedOutline,
  logOutOutline,
  refreshOutline,
  shieldCheckmarkOutline,
  terminalOutline,
} from 'ionicons/icons';
import { AdminShell } from '../../shared/admin/admin-shell';
import { bindAdminSessionCleanup } from '../../shared/admin/admin-session-cleanup';
import { TotpQr } from '../../shared/admin/totp-qr';
import { AccessiblePage } from '../../shared/identity/accessible-page';
import { TextField } from '../../shared/identity/text-field';
import { Feedback } from '../../shared/identity/feedback';
import { passwordValid, totpValid } from '../../shared/identity/validators';
import { AdminSession, apiErrorCode } from '../../core/session/admin-session';
import { AdminAuthApi, adminErrorMessage } from '../../core/api/admin-auth-api';
import type { AdminTotpSetupResponse } from '../../core/api/types.gen';

@Component({
  selector: 'app-admin-security-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AdminShell, TotpQr, TextField, Feedback, FormField, IonButton, IonIcon],
  template: `
    <fc-admin-shell>
      <section class="admin-page-stack" aria-labelledby="admin-security-title">
        <header class="admin-page-header">
          <div>
            <p class="admin-eyebrow">Panel del propietario</p>
            <h1 id="admin-security-title" class="arena-display">Seguridad</h1>
            <p class="muted">
              Contraseña, autenticador TOTP, códigos de recuperación y sesión activa.
            </p>
          </div>
          <div class="admin-reauth-status">
            @if (session.hasRecentAuth()) {
              <span class="admin-status-badge tone-success">
                <ion-icon [icon]="shieldIcon" aria-hidden="true" />
                <span>Reautenticación vigente</span>
              </span>
            } @else {
              <span class="admin-status-badge tone-warning">
                <ion-icon [icon]="lockIcon" aria-hidden="true" />
                <span>Reautenticación requerida para cambios</span>
              </span>
            }
            <ion-button
              type="button"
              fill="outline"
              [disabled]="busy()"
              (click)="openManualReauth()"
            >
              Confirmar identidad ahora
            </ion-button>
          </div>
        </header>

        <div class="admin-security-grid">
          <!-- 1. Cambio de contraseña -->
          <section class="arena-panel admin-security-card" aria-labelledby="sec-password-title">
            <div class="admin-card-header">
              <ion-icon [icon]="lockIcon" aria-hidden="true" />
              <div>
                <h2 id="sec-password-title">Cambiar contraseña</h2>
                <p class="muted">
                  Requiere reautenticación reciente. Al confirmar se cerrará tu sesión actual.
                </p>
              </div>
            </div>

            <form (submit)="submitPassword($event)" novalidate [attr.aria-busy]="pwdBusy()">
              <fc-text-field
                label="Contraseña actual"
                type="password"
                autocomplete="current-password"
                [formField]="pwdFields.currentPassword"
              />
              <fc-text-field
                label="Nueva contraseña"
                type="password"
                autocomplete="new-password"
                helper="Entre 12 y 128 caracteres, distinta de la actual."
                [formField]="pwdFields.newPassword"
              />
              <fc-text-field
                label="Confirmar nueva contraseña"
                type="password"
                autocomplete="new-password"
                [formField]="pwdFields.confirmPassword"
              />
              <fc-feedback [busy]="pwdBusy()" [error]="pwdError()" [message]="pwdMessage()" />
              <ion-button type="submit" [disabled]="pwdBusy()">
                Actualizar contraseña y cerrar sesión
              </ion-button>
            </form>
          </section>

          <!-- 2. Rotación voluntaria de TOTP -->
          <section class="arena-panel admin-security-card" aria-labelledby="sec-totp-title">
            <div class="admin-card-header">
              <ion-icon [icon]="shieldIcon" aria-hidden="true" />
              <div>
                <h2 id="sec-totp-title">Rotación voluntaria de TOTP</h2>
                <p class="muted">
                  Tu autenticador actual sigue activo hasta confirmar un código del nuevo.
                </p>
              </div>
            </div>

            @if (!totpSetup()) {
              <p class="muted">
                Estado:
                <strong>
                  {{
                    session.session()?.totpConfigured
                      ? 'Autenticador TOTP activo y verificado'
                      : 'No configurado'
                  }}
                </strong>
              </p>
              <fc-feedback [busy]="totpBusy()" [error]="totpError()" [message]="totpMessage()" />
              <div class="admin-action-row">
                <ion-button type="button" [disabled]="totpBusy()" (click)="startTotpRotation()">
                  <ion-icon slot="start" [icon]="refreshIcon" aria-hidden="true" />
                  <span>Iniciar rotación de TOTP</span>
                </ion-button>
              </div>
            } @else {
              @if (totpSetup(); as setup) {
                <div class="admin-totp-setup-box">
                  <p class="admin-setup-step">
                    <strong>Paso 1:</strong> Escanea este código QR generado localmente con tu
                    aplicación autenticadora.
                  </p>
                  <fc-totp-qr [uri]="setup.otpauthUri" />
                  <details class="admin-details">
                    <summary>Configuración manual (clave Base32 y URI)</summary>
                    <p class="muted">RFC 6238 · SHA-1 · 6 dígitos · 30 s.</p>
                    <dl class="admin-secret-list">
                      <div>
                        <dt>Clave manual (Base32)</dt>
                        <dd class="admin-mono-value">{{ setup.manualSecret }}</dd>
                      </div>
                      <div>
                        <dt>URI otpauth</dt>
                        <dd class="admin-mono-value">{{ setup.otpauthUri }}</dd>
                      </div>
                    </dl>
                    <div class="admin-action-row">
                      <ion-button
                        type="button"
                        fill="outline"
                        (click)="copyTotpText(setup.manualSecret, 'Clave manual copiada.')"
                      >
                        <ion-icon slot="start" [icon]="copyIcon" aria-hidden="true" />
                        <span>Copiar clave manual</span>
                      </ion-button>
                      <ion-button
                        type="button"
                        fill="outline"
                        (click)="copyTotpText(setup.otpauthUri, 'URI otpauth copiada.')"
                      >
                        <ion-icon slot="start" [icon]="copyIcon" aria-hidden="true" />
                        <span>Copiar URI otpauth</span>
                      </ion-button>
                    </div>
                  </details>
                </div>

                <form
                  (submit)="confirmTotpRotation($event)"
                  novalidate
                  [attr.aria-busy]="totpBusy()"
                >
                  <fc-text-field
                    label="Código del nuevo autenticador (6 dígitos)"
                    type="text"
                    inputmode="numeric"
                    autocomplete="one-time-code"
                    [maxlength]="6"
                    [digitsOnly]="true"
                    placeholder="000000"
                    helper="Revoca el autenticador previo y genera 10 códigos nuevos."
                    [formField]="totpFields.code"
                  />
                  <fc-feedback
                    [busy]="totpBusy()"
                    [error]="totpError()"
                    [message]="totpMessage()"
                  />
                  <div class="admin-action-row">
                    <ion-button type="submit" [disabled]="totpBusy()">
                      Confirmar nuevo autenticador
                    </ion-button>
                    <ion-button
                      type="button"
                      fill="outline"
                      [disabled]="totpBusy()"
                      (click)="cancelTotpRotation()"
                    >
                      Cancelar rotación
                    </ion-button>
                  </div>
                </form>
              }
            }
          </section>

          <!-- 3. Códigos de recuperación -->
          <section class="arena-panel admin-security-card" aria-labelledby="sec-recovery-title">
            <div class="admin-card-header">
              <ion-icon [icon]="keyIcon" aria-hidden="true" />
              <div>
                <h2 id="sec-recovery-title">Códigos de recuperación</h2>
                <p class="muted">
                  Disponibles:
                  <strong>{{ session.session()?.remainingRecoveryCodes ?? 0 }} de 10</strong>.
                  Regenerar invalida los códigos previos.
                </p>
              </div>
            </div>

            @if (revealedCodes().length > 0) {
              <div
                class="admin-codes-panel"
                role="region"
                aria-label="Nuevos códigos de recuperación"
              >
                <p class="admin-codes-warning">
                  <strong>Guarda estos 10 códigos ahora.</strong> No volverán a mostrarse al salir.
                </p>
                <ol class="admin-codes-grid">
                  @for (code of revealedCodes(); track code) {
                    <li class="admin-mono-value">{{ code }}</li>
                  }
                </ol>
                <div class="admin-action-row">
                  <ion-button type="button" fill="outline" (click)="copyAllCodes()">
                    <ion-icon slot="start" [icon]="copyIcon" aria-hidden="true" />
                    <span>Copiar los 10 códigos</span>
                  </ion-button>
                  <ion-button type="button" fill="clear" (click)="clearRevealedCodes()">
                    Ocultar códigos
                  </ion-button>
                </div>
              </div>
            }

            <fc-feedback
              [busy]="recoveryBusy()"
              [error]="recoveryError()"
              [message]="recoveryMessage()"
            />

            <div class="admin-action-row">
              <ion-button
                type="button"
                fill="outline"
                [disabled]="recoveryBusy()"
                (click)="regenerateCodes()"
              >
                <ion-icon slot="start" [icon]="refreshIcon" aria-hidden="true" />
                <span>Regenerar 10 códigos de recuperación</span>
              </ion-button>
            </div>
          </section>

          <!-- 4. Sesión única y recuperación excepcional CLI -->
          <section class="arena-panel admin-security-card" aria-labelledby="sec-session-title">
            <div class="admin-card-header">
              <ion-icon [icon]="terminalIcon" aria-hidden="true" />
              <div>
                <h2 id="sec-session-title">Sesión única y recuperación excepcional</h2>
                <p class="muted">
                  Sesión única activa compatible con varias pestañas. El refresco automático no
                  extiende la inactividad (30 min).
                </p>
              </div>
            </div>

            <details class="admin-details">
              <summary>Recuperación excepcional por CLI</summary>
              <p class="muted">
                Sin recuperación por correo. Ante pérdida total del acceso, ejecuta
                <code>admin:recover</code> desde el servidor: revoca todas las sesiones y exige
                verificar un nuevo factor MFA.
              </p>
            </details>

            <fc-feedback [busy]="logoutBusy()" [error]="logoutError()" />

            <div class="admin-action-row">
              <ion-button
                type="button"
                fill="outline"
                class="danger-action"
                [disabled]="logoutBusy()"
                (click)="logoutAll()"
              >
                <ion-icon slot="start" [icon]="logoutIcon" aria-hidden="true" />
                <span>Revocar sesión y cerrar en todas las pestañas</span>
              </ion-button>
            </div>
          </section>
        </div>
      </section>
    </fc-admin-shell>
  `,
})
export class AdminSecurityPage extends AccessiblePage {
  protected readonly session = inject(AdminSession);
  private readonly api = inject(AdminAuthApi);

  protected readonly shieldIcon = shieldCheckmarkOutline;
  protected readonly lockIcon = lockClosedOutline;
  protected readonly keyIcon = keyOutline;
  protected readonly refreshIcon = refreshOutline;
  protected readonly copyIcon = copyOutline;
  protected readonly logoutIcon = logOutOutline;
  protected readonly terminalIcon = terminalOutline;

  readonly pwdBusy = signal(false);
  readonly pwdError = signal('');
  readonly pwdMessage = signal('');

  readonly totpBusy = signal(false);
  readonly totpError = signal('');
  readonly totpMessage = signal('');
  readonly totpSetup = signal<AdminTotpSetupResponse | undefined>(undefined);

  readonly recoveryBusy = signal(false);
  readonly recoveryError = signal('');
  readonly recoveryMessage = signal('');
  readonly revealedCodes = signal<readonly string[]>([]);

  readonly logoutBusy = signal(false);
  readonly logoutError = signal('');

  readonly busy = () =>
    this.pwdBusy() || this.totpBusy() || this.recoveryBusy() || this.logoutBusy();

  readonly pwdModel = signal({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  readonly pwdFields = form(this.pwdModel, (p) => {
    disabled(p, () => this.pwdBusy());
    required(p.currentPassword, { message: 'Escribe tu contraseña actual.' });
    validate(p.newPassword, ({ value }) =>
      passwordValid(value())
        ? undefined
        : { kind: 'password', message: 'Usa entre 12 y 128 caracteres válidos.' },
    );
    validate(p.confirmPassword, ({ value }) =>
      value() === this.pwdModel().newPassword
        ? undefined
        : { kind: 'match', message: 'La confirmación no coincide con la nueva contraseña.' },
    );
  });

  readonly totpModel = signal({ code: '' });
  readonly totpFields = form(this.totpModel, (p) => {
    disabled(p, () => this.totpBusy());
    validate(p.code, ({ value }) =>
      totpValid(value())
        ? undefined
        : { kind: 'totp', message: 'Introduce exactamente 6 dígitos numéricos.' },
    );
  });

  constructor() {
    super();
    bindAdminSessionCleanup(() => this.clearSensitiveState());
  }

  private clearSensitiveState() {
    this.totpSetup.set(undefined);
    this.revealedCodes.set([]);
    this.pwdModel.set({ currentPassword: '', newPassword: '', confirmPassword: '' });
    this.totpModel.set({ code: '' });
    this.pwdError.set('');
    this.pwdMessage.set('');
    this.totpError.set('');
    this.totpMessage.set('');
    this.recoveryError.set('');
    this.recoveryMessage.set('');
    this.logoutError.set('');
  }

  ionViewDidLeave() {
    // Privacy DOM cleanup: clear sensitive one-time secrets/codes when leaving Seguridad.
    this.clearSensitiveState();
  }

  async openManualReauth() {
    const ok = await this.session.requestReauthentication(
      'Confirma tu contraseña y código TOTP (vigente 15 min).',
    );
    if (ok) {
      this.pwdMessage.set('Identidad confirmada por 15 minutos.');
    }
  }

  private async ensureRecentAuthPrompt(reason: string): Promise<boolean> {
    if (this.session.hasRecentAuth()) return true;
    return this.session.requestReauthentication(reason);
  }

  submitPassword(event: Event) {
    event.preventDefault();
    if (this.pwdBusy()) return;
    this.pwdFields().markAsTouched();
    void submit(this.pwdFields, async () => {
      this.pwdError.set('');
      this.pwdMessage.set('');
      if (
        !(await this.ensureRecentAuthPrompt(
          'Cambiar la contraseña del propietario requiere reautenticación reciente.',
        ))
      ) {
        return;
      }
      this.pwdBusy.set(true);
      const value = this.pwdModel();
      try {
        await this.api.changePassword({
          currentPassword: value.currentPassword,
          newPassword: value.newPassword,
        });
        this.pwdModel.set({ currentPassword: '', newPassword: '', confirmPassword: '' });
        this.session.notifyClosed(
          'Contraseña actualizada. Inicia sesión nuevamente con tu nueva contraseña.',
        );
      } catch (error) {
        if (error instanceof HttpErrorResponse && apiErrorCode(error) === 'ADMIN_REAUTH_REQUIRED') {
          this.pwdError.set('Ventana vencida. Confirma tu identidad y reenvía.');
          await this.session.requestReauthentication(
            'Confirma tu identidad para cambiar la contraseña.',
          );
        } else {
          this.pwdError.set(adminErrorMessage(error, 'No se pudo actualizar la contraseña.'));
        }
      } finally {
        this.pwdFields.currentPassword().reset('');
        this.pwdBusy.set(false);
      }
    });
  }

  async startTotpRotation() {
    if (this.totpBusy()) return;
    this.totpError.set('');
    this.totpMessage.set('');
    if (
      !(await this.ensureRecentAuthPrompt(
        'Iniciar la rotación del autenticador TOTP requiere reautenticación reciente.',
      ))
    ) {
      return;
    }
    this.totpBusy.set(true);
    try {
      const setup = await this.api.startTotpSetup();
      this.totpSetup.set(setup);
    } catch (error) {
      if (error instanceof HttpErrorResponse && apiErrorCode(error) === 'ADMIN_REAUTH_REQUIRED') {
        this.totpError.set('Confirma tu identidad y vuelve a iniciar.');
        await this.session.requestReauthentication();
      } else {
        this.totpError.set(adminErrorMessage(error, 'No se pudo iniciar la rotación TOTP.'));
      }
    } finally {
      this.totpBusy.set(false);
    }
  }

  confirmTotpRotation(event: Event) {
    event.preventDefault();
    if (this.totpBusy()) return;
    this.totpFields().markAsTouched();
    void submit(this.totpFields, async () => {
      this.totpError.set('');
      this.totpMessage.set('');
      if (
        !(await this.ensureRecentAuthPrompt(
          'Confirmar el nuevo autenticador TOTP requiere reautenticación reciente.',
        ))
      ) {
        return;
      }
      this.totpBusy.set(true);
      try {
        const result = await this.api.confirmTotpSetup(this.totpModel().code.trim());
        this.totpSetup.set(undefined);
        this.totpModel.set({ code: '' });
        this.revealedCodes.set(result.recoveryCodes);
        this.totpMessage.set('TOTP actualizado. Guarda los 10 nuevos códigos abajo.');
        const current = this.session.session();
        if (current) {
          this.session.session.set({
            ...current,
            totpConfigured: true,
            remainingRecoveryCodes: result.remainingRecoveryCodes,
          });
        }
      } catch (error) {
        if (error instanceof HttpErrorResponse && apiErrorCode(error) === 'ADMIN_REAUTH_REQUIRED') {
          this.totpError.set('Confirma tu identidad y reenvía el código.');
          await this.session.requestReauthentication();
        } else {
          this.totpError.set(adminErrorMessage(error, 'Código inválido o expirado.'));
        }
      } finally {
        this.totpFields.code().reset('');
        this.totpBusy.set(false);
      }
    });
  }

  async cancelTotpRotation() {
    if (this.totpBusy()) return;
    this.totpBusy.set(true);
    this.totpError.set('');
    this.totpMessage.set('');
    try {
      await this.api.cancelTotpSetup();
      this.totpSetup.set(undefined);
      this.totpModel.set({ code: '' });
      this.totpMessage.set(
        'Rotación cancelada en el servidor. Tu autenticador actual sigue activo.',
      );
    } catch (error) {
      this.totpError.set(
        adminErrorMessage(error, 'No se pudo cancelar la rotación pendiente en el servidor.'),
      );
    } finally {
      this.totpBusy.set(false);
    }
  }

  async regenerateCodes() {
    if (this.recoveryBusy()) return;
    this.recoveryError.set('');
    this.recoveryMessage.set('');
    if (
      !(await this.ensureRecentAuthPrompt(
        'Regenerar los códigos de recuperación revocará los anteriores y requiere reautenticación reciente.',
      ))
    ) {
      return;
    }
    this.recoveryBusy.set(true);
    try {
      const result = await this.api.regenerateRecoveryCodes();
      this.revealedCodes.set(result.recoveryCodes);
      this.recoveryMessage.set(
        'Se generaron 10 nuevos códigos de recuperación y se revocaron los anteriores.',
      );
      const current = this.session.session();
      if (current) {
        this.session.session.set({
          ...current,
          remainingRecoveryCodes: result.remainingRecoveryCodes,
        });
      }
    } catch (error) {
      if (error instanceof HttpErrorResponse && apiErrorCode(error) === 'ADMIN_REAUTH_REQUIRED') {
        this.recoveryError.set('Confirma tu identidad y vuelve a regenerar.');
        await this.session.requestReauthentication();
      } else {
        this.recoveryError.set(adminErrorMessage(error, 'No se pudieron regenerar los códigos.'));
      }
    } finally {
      this.recoveryBusy.set(false);
    }
  }

  clearRevealedCodes() {
    this.revealedCodes.set([]);
  }

  async copyTotpText(text: string, confirmation: string) {
    try {
      await navigator.clipboard.writeText(text);
      this.totpError.set('');
      this.totpMessage.set(confirmation);
    } catch {
      this.totpError.set('No se pudo copiar. Cópialo manualmente.');
    }
  }

  async copyAllCodes() {
    await this.copyText(this.revealedCodes().join('\n'), '10 códigos copiados.');
  }

  async copyText(text: string, confirmation: string) {
    try {
      await navigator.clipboard.writeText(text);
      this.recoveryError.set('');
      this.recoveryMessage.set(confirmation);
    } catch {
      this.recoveryError.set('No se pudo copiar. Cópialo manualmente.');
    }
  }

  async logoutAll() {
    if (this.logoutBusy()) return;
    this.logoutBusy.set(true);
    this.logoutError.set('');
    try {
      await this.session.logout(true);
    } catch (error) {
      this.logoutError.set(
        adminErrorMessage(
          error,
          'No se pudo confirmar el cierre en el servidor. Tu sesión puede seguir activa; reintenta.',
        ),
      );
    } finally {
      this.logoutBusy.set(false);
    }
  }
}
