import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink],
  template: `
    <div class="page-head"><h1 tabindex="-1">Esta página no existe</h1></div>
    <a routerLink="/">Ir al inicio</a>
  `,
})
export class NotFoundPage {}
