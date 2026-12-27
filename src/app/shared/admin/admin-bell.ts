import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { notificationsOutline } from 'ionicons/icons';
import { AdminNotificationsState } from '../../core/api/admin-notifications-state';

@Component({
  selector: 'fc-admin-bell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IonButton, IonIcon],
  template: `
    <span class="admin-bell-wrap">
      <ion-button
        fill="clear"
        class="admin-bell-btn"
        [class.is-active]="isActive()"
        routerLink="/notificaciones"
        [attr.aria-current]="isActive() ? 'page' : null"
        [attr.aria-label]="ariaLabel()"
      >
        <ion-icon slot="icon-only" class="admin-bell-icon" [icon]="bellIcon" aria-hidden="true" />
      </ion-button>
      @if (badgeText()) {
        <span
          class="admin-bell-badge"
          [class.admin-bell-badge-warn]="state.unavailable()"
          aria-hidden="true"
        >
          {{ badgeText() }}
        </span>
      }
    </span>
  `,
})
export class AdminBell {
  readonly state = inject(AdminNotificationsState);
  private readonly router = inject(Router);
  protected readonly bellIcon = notificationsOutline;

  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );

  readonly isActive = computed(() =>
    (this.currentUrl().split(/[?#]/)[0] ?? '').toLowerCase().startsWith('/notificaciones'),
  );

  readonly badgeText = computed(() => {
    if (this.state.unavailable()) return '!';
    const count = this.state.unreadCount();
    if (count === null || count <= 0) return '';
    return count > 99 ? '99+' : String(count);
  });

  readonly ariaLabel = computed(() => {
    if (this.state.unavailable()) {
      return 'Notificaciones administrativas (contador no disponible)';
    }
    const count = this.state.unreadCount();
    if (count === null) return 'Notificaciones administrativas';
    if (count === 0) return 'Notificaciones administrativas, sin avisos pendientes';
    return `Notificaciones administrativas, ${count} sin leer`;
  });
}
