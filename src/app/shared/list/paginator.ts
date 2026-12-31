import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-paginator',
  template: `
    @if (pages() > 1) {
      <nav aria-label="Páginas">
        <button
          type="button"
          class="link-cta"
          [disabled]="page() <= 1"
          (click)="pageChange.emit(page() - 1)"
        >
          Anterior
        </button>
        <span>Página {{ page() }} de {{ pages() }}</span>
        <button
          type="button"
          class="link-cta"
          [disabled]="page() >= pages()"
          (click)="pageChange.emit(page() + 1)"
        >
          Siguiente
        </button>
      </nav>
    }
  `,
  styles: `
    nav {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 2rem;
      padding-top: 2rem;
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class Paginator {
  readonly page = input.required<number>();
  readonly pages = input.required<number>();
  readonly pageChange = output<number>();
}
