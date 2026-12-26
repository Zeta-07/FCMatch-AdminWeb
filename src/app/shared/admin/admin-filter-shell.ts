import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { chevronDownOutline, chevronUpOutline, optionsOutline } from 'ionicons/icons';

@Component({
  selector: 'fc-admin-filter-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonButton, IonIcon],
  template: `
    <div class="admin-filter-shell" [class.is-open]="open()">
      <div class="admin-filter-toggle-row">
        <ion-button
          type="button"
          fill="outline"
          size="small"
          class="admin-action-btn admin-filter-toggle-btn"
          [attr.aria-expanded]="open()"
          (click)="open.set(!open())"
        >
          <ion-icon slot="start" [icon]="filterIcon" aria-hidden="true" />
          <span>
            {{ label() }}
            @if (activeCount() > 0) {
              ({{ activeCount() }})
            }
          </span>
          <ion-icon slot="end" [icon]="open() ? upIcon : downIcon" aria-hidden="true" />
        </ion-button>
      </div>
      <div class="admin-filter-shell-body">
        <ng-content />
      </div>
    </div>
  `,
})
export class AdminFilterShell {
  readonly label = input<string>('Filtros');
  readonly activeCount = input<number>(0);
  readonly open = signal(false);

  protected readonly filterIcon = optionsOutline;
  protected readonly downIcon = chevronDownOutline;
  protected readonly upIcon = chevronUpOutline;
}
