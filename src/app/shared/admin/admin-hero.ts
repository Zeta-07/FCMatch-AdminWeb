import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BrandLogo } from '../design/brand-logo';

@Component({
  selector: 'fc-admin-hero',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BrandLogo],
  template: `<section class="arena-hero admin-hero" aria-label="Panel del propietario de FCMatch">
    <div class="admin-hero-copy">
      <h2 class="arena-display">
        La competición <br class="hero-break" />empieza <br class="hero-break" />contigo.
      </h2>
      <p>Supervisa la plataforma de torneos de FC Mobile</p>
    </div>
    <svg class="arena-pitch" viewBox="0 0 680 420" fill="none" aria-hidden="true">
      <path
        d="M20 20h640v380H20zM340 20v380M20 100h100v220H20M660 100H560v220h100M20 160h45v100H20M660 160h-45v100h45"
        stroke="currentColor"
      />
      <circle cx="340" cy="210" r="66" stroke="currentColor" />
    </svg>
    <fc-brand-logo class="hero-mark" [onDark]="true" [decorative]="true" />
    <p class="hero-caption">Panel del propietario</p>
  </section>`,
})
export class AdminHero {}
