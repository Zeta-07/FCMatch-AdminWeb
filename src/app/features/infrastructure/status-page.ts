import { Component } from '@angular/core';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { pulseOutline } from 'ionicons/icons';
import { BrandLogo } from '../../shared/design/brand-logo';
import { ThemeToggle } from '../../shared/design/theme-toggle';
import { ApiStatus } from '../../shared/design/api-status';

@Component({
  imports: [
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonToolbar,
    BrandLogo,
    ThemeToggle,
    ApiStatus,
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
        <section class="admin-arena-intro" aria-labelledby="admin-heading">
          <p class="admin-arena-scope">Infraestructura del panel del propietario</p>
          <h1 id="admin-heading" class="arena-display">Base técnica de AdminWeb</h1>
          <p class="admin-arena-description">La conexión con el sistema, en un solo lugar.</p>
        </section>
        <section class="arena-panel admin-arena-connection" aria-labelledby="connection-heading">
          <div class="admin-arena-connection-heading">
            <ion-icon [icon]="connectionIcon" aria-hidden="true" />
            <div>
              <h2 id="connection-heading">Conectividad del sistema</h2>
              <p class="muted">Comprueba la respuesta de la API compartida y PostgreSQL.</p>
            </div>
          </div>
          <fc-api-status />
        </section>
        <p class="muted admin-arena-note">
          Esta vista comprueba la infraestructura. Las funciones de administración todavía no están
          disponibles.
        </p>
      </main>
    </ion-content>
  `,
})
export class StatusPage {
  protected readonly connectionIcon = pulseOutline;
}
