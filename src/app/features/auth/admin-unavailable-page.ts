import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { cloudOfflineOutline, refreshOutline } from 'ionicons/icons';
import { BrandLogo } from '../../shared/design/brand-logo';
import { ThemeToggle } from '../../shared/design/theme-toggle';
import { AccessiblePage } from '../../shared/identity/accessible-page';
import { Feedback } from '../../shared/identity/feedback';
import { AdminSession } from '../../core/session/admin-session';

@Component({
  selector: 'app-admin-unavailable-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonHeader,
    IonToolbar,
    IonButtons,
    IonContent,
    IonButton,
    IonIcon,
    BrandLogo,
    ThemeToggle,
    Feedback,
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
      <main class="page-shell admin-arena-shell">
        <section class="arena-panel admin-unavailable-card" aria-labelledby="unavailable-title">
          <div class="admin-unavailable-heading">
            <span class="admin-status-badge tone-warning">
              <ion-icon [icon]="offlineIcon" aria-hidden="true" />
              <span>Indisponibilidad temporal de la API</span>
            </span>
            <h1 id="unavailable-title" class="arena-display">No se pudo confirmar la conexión</h1>
            <p class="muted">
              {{
                session.unavailabilityMessage() ||
                  'La API administrativa no responde. Tu sesión no ha sido revocada.'
              }}
            </p>
          </div>

          <div class="admin-detail-box">
            @if (session.refreshFailure() === 'ambiguous') {
              <p>
                <strong>Corte ambiguo durante la renovación.</strong>
                No reintentamos automáticamente para proteger tu sesión; vuelve a iniciar sesión si
                el servicio ya respondió.
              </p>
            } @else {
              <p>
                <strong>Tu sesión no fue consumida.</strong>
                Cuando el servicio vuelva a responder podrás continuar sin autenticarte de nuevo.
              </p>
            }
          </div>

          <details class="admin-details">
            <summary>Detalles técnicos del estado</summary>
            @if (session.refreshFailure() === 'ambiguous') {
              <p class="muted">
                Estado: resultado de renovación ambiguo. Se interrumpió el transporte durante la
                rotación del token de refresco; evitar el reenvío automático previene revocaciones
                por detección de reutilización.
              </p>
            } @else {
              <p class="muted">
                Estado: rollback confirmado o fallo previo al envío de renovación. El servidor no
                consumió el token vigente ni revocó la familia de sesión.
              </p>
            }
          </details>

          <fc-feedback [busy]="checking()" [message]="probeNote()" />

          <div class="admin-action-row">
            <ion-button type="button" [disabled]="checking()" (click)="retryConnection()">
              <ion-icon slot="start" [icon]="refreshIcon" aria-hidden="true" />
              <span>Comprobar disponibilidad</span>
            </ion-button>
            <ion-button type="button" fill="outline" [disabled]="checking()" (click)="goToLogin()">
              Volver a iniciar sesión
            </ion-button>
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
export class AdminUnavailablePage extends AccessiblePage {
  protected readonly session = inject(AdminSession);
  private readonly router = inject(Router);
  protected readonly offlineIcon = cloudOfflineOutline;
  protected readonly refreshIcon = refreshOutline;

  readonly checking = signal(false);
  readonly probeNote = signal('');

  async retryConnection() {
    if (this.checking()) return;
    this.checking.set(true);
    this.probeNote.set('');
    try {
      const outcome = await this.session.probeAvailability();
      if (outcome === 'authenticated') {
        await this.router.navigateByUrl(this.session.returnUrl() || '/inicio', {
          replaceUrl: true,
        });
      } else if (outcome === 'unauthenticated') {
        await this.router.navigateByUrl('/iniciar-sesion', { replaceUrl: true });
      } else {
        this.probeNote.set(this.session.unavailabilityMessage());
      }
    } finally {
      this.checking.set(false);
    }
  }

  goToLogin() {
    this.session.clearToUnauthenticated(true);
  }
}
