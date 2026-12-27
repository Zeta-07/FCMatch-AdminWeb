import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { IonSpinner } from '@ionic/angular/ion-spinner';

@Component({
  selector: 'fc-admin-state-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonButton, IonSpinner],
  template: `
    @if (state() === 'loading') {
      <div class="admin-state-box" role="status" aria-live="polite">
        <ion-spinner name="crescent" aria-hidden="true" />
        <p>{{ message() || 'Cargando información...' }}</p>
      </div>
    } @else if (state() === 'error') {
      <div class="admin-state-box admin-state-error" role="alert">
        <p>{{ message() || 'No se pudo cargar la información solicitada.' }}</p>
        @if (showRetry()) {
          <ion-button
            type="button"
            fill="outline"
            size="small"
            class="admin-action-btn"
            (click)="retry.emit()"
          >
            Reintentar
          </ion-button>
        }
      </div>
    } @else if (state() === 'empty') {
      <div class="admin-state-box" role="status">
        <p>{{ message() || 'No hay registros que coincidan con los criterios actuales.' }}</p>
      </div>
    }
  `,
})
export class AdminStatePanel {
  readonly state = input.required<'loading' | 'error' | 'empty'>();
  readonly message = input<string>('');
  readonly showRetry = input<boolean>(true);
  readonly retry = output<void>();
}
