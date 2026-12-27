import { Component, input } from '@angular/core';

export type AdminBadgeTone = 'success' | 'warning' | 'danger' | 'locked' | 'info' | 'neutral';

@Component({
  selector: 'fc-admin-status-badge',
  standalone: true,
  template: `
    <span class="admin-pill" [attr.data-tone]="tone()">
      <span class="admin-pill-dot" aria-hidden="true"></span>
      <span>{{ label() }}</span>
    </span>
  `,
})
export class AdminStatusBadge {
  readonly label = input.required<string>();
  readonly tone = input<AdminBadgeTone>('neutral');
}
