import { Component, input } from '@angular/core';
import { IonSpinner } from '@ionic/angular/ion-spinner';

@Component({
  selector: 'fc-feedback',
  imports: [IonSpinner],
  template: `@if (busy()) {
      <p class="feedback" role="status"><ion-spinner aria-hidden="true" /> Procesando…</p>
    }
    @if (error()) {
      <p class="feedback error" role="alert">{{ error() }}</p>
    }
    @if (message()) {
      <p class="feedback" role="status">{{ message() }}</p>
    }`,
})
export class Feedback {
  readonly busy = input(false);
  readonly error = input('');
  readonly message = input('');
}
