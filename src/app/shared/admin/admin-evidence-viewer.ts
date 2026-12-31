import {
  ChangeDetectionStrategy,
  Component,
  effect,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonModal } from '@ionic/angular/ion-modal';
import { closeOutline, imageOutline } from 'ionicons/icons';

@Component({
  selector: 'fc-admin-evidence-viewer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonModal, IonButton, IonIcon],
  template: `
    <ion-modal
      class="admin-reauth-modal admin-evidence-modal"
      [isOpen]="open()"
      [backdropDismiss]="true"
      (didDismiss)="closed.emit()"
      aria-labelledby="admin-evidence-viewer-title"
    >
      <ng-template>
        <section
          class="admin-modal-panel admin-evidence-panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-evidence-viewer-title"
          aria-describedby="admin-evidence-viewer-desc"
        >
          <header class="admin-modal-header admin-modal-header-compact">
            <div class="admin-modal-heading">
              <span class="admin-modal-icon" aria-hidden="true">
                <ion-icon [icon]="imageIcon" />
              </span>
              <div>
                <h2 id="admin-evidence-viewer-title">{{ title() }}</h2>
              </div>
            </div>
            <ion-button
              class="modal-close-btn"
              fill="clear"
              type="button"
              aria-label="Cerrar vista de imagen"
              (click)="close()"
            >
              <ion-icon slot="icon-only" [icon]="closeIcon" aria-hidden="true" />
            </ion-button>
          </header>
          <div class="admin-modal-body admin-evidence-body">
            <p id="admin-evidence-viewer-desc" class="admin-field-help admin-evidence-meta-note">
              {{ description() }} Enlace temporal de solo lectura vigente hasta
              {{ expiresLabel() }}. No se refresca automáticamente.
            </p>
            @if (imageError()) {
              <p class="feedback error" role="alert">
                No se pudo cargar la imagen. El enlace puede haber expirado o el almacenamiento no
                está disponible.
              </p>
            } @else if (url()) {
              <div class="admin-evidence-frame">
                <img
                  class="admin-evidence-image"
                  [src]="url()"
                  [alt]="alt()"
                  referrerpolicy="no-referrer"
                  decoding="async"
                  (load)="imageLoaded.set(true)"
                  (error)="onImageError()"
                />
                @if (!imageLoaded()) {
                  <p class="admin-field-help" role="status">Cargando imagen…</p>
                }
              </div>
            }
            <div class="admin-modal-actions admin-evidence-footer">
              <ion-button
                type="button"
                fill="outline"
                size="small"
                class="admin-action-btn"
                (click)="close()"
              >
                Cerrar
              </ion-button>
            </div>
          </div>
        </section>
      </ng-template>
    </ion-modal>
  `,
})
export class AdminEvidenceViewer {
  protected readonly imageIcon = imageOutline;
  protected readonly closeIcon = closeOutline;

  readonly open = input<boolean>(false);
  readonly url = input<string>('');
  readonly title = input.required<string>();
  readonly description = input.required<string>();
  readonly alt = input<string>('Imagen de la evidencia denunciada');
  readonly expiresLabel = input<string>('—');

  readonly closed = output<void>();

  private readonly modal = viewChild(IonModal);
  readonly imageLoaded = signal(false);
  readonly imageError = signal(false);

  constructor() {
    effect(() => {
      const currentUrl = this.url();
      const isOpen = this.open();
      this.imageLoaded.set(false);
      this.imageError.set(false);
      void currentUrl;
      void isOpen;
    });
  }

  onImageError() {
    this.imageError.set(true);
  }

  close() {
    void this.modal()
      ?.dismiss()
      .catch(() => {
        this.closed.emit();
      });
  }
}
