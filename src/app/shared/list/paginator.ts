import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-paginator',
  template: `
    @if (pages() > 1) {
      <nav aria-label="Páginas">
        <button
          type="button"
          class="btn small"
          [disabled]="page() <= 1"
          (click)="pageChange.emit(page() - 1)"
        >
          Anterior
        </button>
        <span>Página {{ page() }} de {{ pages() }}</span>
        <button
          type="button"
          class="btn small"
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
      justify-content: flex-end;
      gap: 0.75rem;
      margin-top: 0.75rem;
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class Paginator {
  readonly page = input.required<number>();
  readonly pages = input.required<number>();
  readonly pageChange = output<number>();
}
