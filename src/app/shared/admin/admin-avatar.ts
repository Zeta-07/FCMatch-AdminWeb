import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { IonIcon } from '@ionic/angular/ion-icon';
import { personOutline } from 'ionicons/icons';

@Component({
  selector: 'fc-admin-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonIcon],
  template: `
    <span class="admin-avatar" [class.admin-avatar-lg]="size() === 'lg'" [attr.aria-label]="name()">
      @if (safeUrl() && !failed()) {
        <img
          [src]="safeUrl()"
          [alt]="'Avatar de ' + name()"
          loading="lazy"
          (error)="failed.set(true)"
        />
      } @else if (initials()) {
        <span aria-hidden="true">{{ initials() }}</span>
      } @else {
        <ion-icon [icon]="personIcon" aria-hidden="true" />
      }
    </span>
  `,
})
export class AdminAvatar {
  readonly name = input<string>('Usuario');
  readonly url = input<string | null | undefined>(null);
  readonly size = input<'sm' | 'lg'>('sm');

  readonly failed = signal(false);
  protected readonly personIcon = personOutline;

  readonly safeUrl = computed(() => {
    const raw = this.url();
    if (!raw) return null;
    return /^https?:\/\//i.test(raw) ? raw : null;
  });

  readonly initials = computed(() => {
    const clean = this.name().trim();
    if (!clean) return '';
    return clean.slice(0, 2).toUpperCase();
  });
}
