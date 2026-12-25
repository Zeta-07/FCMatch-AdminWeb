import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { pulseOutline, shieldCheckmarkOutline } from 'ionicons/icons';
import { AdminShell } from '../../shared/admin/admin-shell';
import { AccessiblePage } from '../../shared/identity/accessible-page';
import { AdminSession } from '../../core/session/admin-session';

@Component({
  selector: 'app-admin-home-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AdminShell, RouterLink, IonButton, IonIcon],
  template: `
    <fc-admin-shell>
      <section class="admin-page-stack" aria-labelledby="admin-home-title">
        <section class="admin-arena-intro">
          <p class="admin-arena-scope">Panel del propietario · Etapa 1</p>
          <h1 id="admin-home-title" class="arena-display">Base administrativa protegida</h1>
          <p class="admin-arena-description">
            Sesión única del propietario con 2FA y auditoría aislada.
          </p>
        </section>

        @if (notice()) {
          <p class="feedback" role="status">{{ notice() }}</p>
        }

        <div class="admin-summary-grid">
          <article class="arena-panel admin-info-card">
            <h2>Sesión del propietario</h2>
            @if (session.session(); as current) {
              <dl class="admin-facts">
                <div>
                  <dt>Titular</dt>
                  <dd>{{ current.admin.displayName }}</dd>
                </div>
                <div>
                  <dt>Método MFA</dt>
                  <dd>
                    {{
                      current.authMethod === 'totp' ? 'Aplicación TOTP' : 'Código de recuperación'
                    }}
                  </dd>
                </div>
                <div>
                  <dt>Inactividad (30 min)</dt>
                  <dd>{{ formatLocal(current.idleExpiresAt) }}</dd>
                </div>
                <div>
                  <dt>Límite absoluto (8 h)</dt>
                  <dd>{{ formatLocal(current.sessionExpiresAt) }}</dd>
                </div>
                <div>
                  <dt>Reautenticación</dt>
                  <dd>
                    {{
                      current.recentAuthExpiresAt
                        ? 'Vigente hasta ' + formatLocal(current.recentAuthExpiresAt)
                        : 'Requerida para cambios'
                    }}
                  </dd>
                </div>
                <div>
                  <dt>Códigos de recuperación</dt>
                  <dd>{{ current.remainingRecoveryCodes }} de 10</dd>
                </div>
              </dl>
            }
          </article>

          <article class="arena-panel admin-info-card">
            <h2>Accesos de Etapa 1</h2>
            <p class="muted">
              Administra la seguridad de tu cuenta o comprueba la conectividad del servicio.
            </p>
            <div class="admin-quick-links">
              <ion-button routerLink="/seguridad">
                <ion-icon slot="start" [icon]="securityIcon" aria-hidden="true" />
                <span>Gestionar seguridad</span>
              </ion-button>
              <ion-button routerLink="/sistema" fill="outline">
                <ion-icon slot="start" [icon]="systemIcon" aria-hidden="true" />
                <span>Consultar sistema</span>
              </ion-button>
            </div>
            <details class="admin-details">
              <summary>Próximos módulos (Etapa 2)</summary>
              <p class="muted">
                Denuncias, supervisión de usuarios y torneos, auditoría, notificaciones y la barra
                lateral definitiva se habilitarán en la Etapa 2.
              </p>
            </details>
          </article>
        </div>
      </section>
    </fc-admin-shell>
  `,
})
export class AdminHomePage extends AccessiblePage {
  protected readonly session = inject(AdminSession);
  protected readonly securityIcon = shieldCheckmarkOutline;
  protected readonly systemIcon = pulseOutline;

  readonly notice = computed(() => this.session.notice());

  formatLocal(iso: string): string {
    try {
      return new Intl.DateTimeFormat('es', {
        dateStyle: 'short',
        timeStyle: 'short',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  }
}
