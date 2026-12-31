import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink],
  template: `
    <div class="py-32 text-center">
      <h1 class="text-headline" tabindex="-1">Esta página no existe</h1>
      <a class="btn btn-primary mt-8" routerLink="/">Ir al inicio</a>
    </div>
  `,
})
export class NotFoundPage {}
