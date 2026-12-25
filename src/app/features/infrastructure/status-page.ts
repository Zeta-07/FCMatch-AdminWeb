import { ChangeDetectionStrategy, Component } from '@angular/core';
import { IonIcon } from '@ionic/angular/ion-icon';
import { pulseOutline } from 'ionicons/icons';
import { AdminShell } from '../../shared/admin/admin-shell';
import { AccessiblePage } from '../../shared/identity/accessible-page';
import { ApiStatus } from '../../shared/design/api-status';

@Component({
  selector: 'app-admin-status-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AdminShell, IonIcon, ApiStatus],
  template: `
    <fc-admin-shell>
      <section class="admin-page-stack" aria-labelledby="admin-heading">
        <section class="admin-arena-intro">
          <p class="admin-arena-scope">Infraestructura del panel del propietario</p>
          <h1 id="admin-heading" class="arena-display">Sistema</h1>
          <p class="admin-arena-description">
            Comprobación de conectividad básica con la API compartida y PostgreSQL.
          </p>
        </section>
        <section class="arena-panel admin-arena-connection" aria-labelledby="connection-heading">
          <div class="admin-arena-connection-heading">
            <ion-icon [icon]="connectionIcon" aria-hidden="true" />
            <div>
              <h2 id="connection-heading">Conectividad del sistema</h2>
              <p class="muted">
                Verifica la respuesta de <code>/api/v1/health</code>. La señal de almacenamiento,
                correo y tareas programadas se incorporará en la Etapa 2.
              </p>
            </div>
          </div>
          <fc-api-status />
        </section>
      </section>
    </fc-admin-shell>
  `,
})
export class StatusPage extends AccessiblePage {
  protected readonly connectionIcon = pulseOutline;
}
