import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { correction, generate } from 'lean-qr/nano';
import { toSvgPath } from 'lean-qr/extras/svg';

const QUIET_ZONE_MODULES = 4;

@Component({
  selector: 'fc-totp-qr',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (qr(); as data) {
      <div class="admin-totp-qr-wrap">
        <svg
          class="admin-totp-qr"
          [attr.viewBox]="'0 0 ' + data.total + ' ' + data.total"
          shape-rendering="crispEdges"
          role="img"
          aria-label="Código QR para configurar tu aplicación autenticadora TOTP"
        >
          <rect
            class="admin-totp-qr-bg"
            x="0"
            y="0"
            [attr.width]="data.total"
            [attr.height]="data.total"
          />
          <g [attr.transform]="'translate(' + data.pad + ',' + data.pad + ')'">
            <path class="admin-totp-qr-fg" [attr.d]="data.path" />
          </g>
        </svg>
      </div>
    }
  `,
})
export class TotpQr {
  readonly uri = input.required<string>();

  readonly qr = computed(() => {
    const value = this.uri().trim();
    if (!value) return undefined;
    const matrix = generate(value, { minCorrectionLevel: correction.M });
    return {
      pad: QUIET_ZONE_MODULES,
      total: matrix.size + QUIET_ZONE_MODULES * 2,
      path: toSvgPath(matrix),
    };
  });
}
