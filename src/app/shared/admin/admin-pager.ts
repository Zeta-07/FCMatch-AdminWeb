import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';

@Component({
  selector: 'fc-admin-pager',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonButton],
  template: `
    @if (visible()) {
      <nav class="admin-pager" aria-label="Paginación de resultados">
        <p class="admin-pager-summary" aria-live="polite">{{ summary() }}</p>
        <div class="admin-pager-actions">
          <ion-button
            type="button"
            fill="outline"
            size="small"
            class="admin-pager-btn"
            [disabled]="loading() || !canPrev()"
            (click)="prev.emit()"
          >
            Anterior
          </ion-button>
          <ion-button
            type="button"
            fill="outline"
            size="small"
            class="admin-pager-btn"
            [disabled]="loading() || !canNext()"
            (click)="next.emit()"
          >
            Siguiente
          </ion-button>
        </div>
      </nav>
    }
  `,
})
export class AdminPager {
  readonly mode = input<'page' | 'cursor'>('page');
  readonly page = input<number | null>(1);
  readonly totalPages = input<number | null>(null);
  readonly limit = input<number>(20);
  readonly total = input<number | null>(null);
  readonly count = input<number>(0);
  readonly hasPrev = input<boolean>(false);
  readonly hasNext = input<boolean>(false);
  readonly loading = input<boolean>(false);

  readonly prev = output<void>();
  readonly next = output<void>();

  readonly canPrev = computed(() => {
    if (this.mode() === 'cursor') return this.hasPrev();
    return (this.page() ?? 1) > 1;
  });

  readonly canNext = computed(() => this.hasNext());

  readonly visible = computed(() => {
    if (this.count() === 0 && !this.canPrev()) return false;
    return this.canPrev() || this.canNext() || (this.total() ?? 0) > this.limit();
  });

  readonly summary = computed(() => {
    if (this.mode() === 'page' && this.total() !== null && this.page() !== null) {
      const total = this.total()!;
      if (total === 0) return 'Sin resultados';
      const currentPage = this.page()!;
      const pages = this.totalPages() ?? Math.max(1, Math.ceil(total / Math.max(1, this.limit())));
      const start = (currentPage - 1) * this.limit() + 1;
      const end = Math.min(start + this.count() - 1, total);
      return `Página ${currentPage} de ${pages} · Mostrando ${start}–${end} de ${total}`;
    }
    const count = this.count();
    if (count === 0) return 'Sin resultados';
    const unit = count === 1 ? 'elemento' : 'elementos';
    return this.hasNext()
      ? `Mostrando ${count} ${unit} · Hay más resultados`
      : `Mostrando ${count} ${unit}`;
  });
}
