import { Component, input } from '@angular/core';

export interface ThumbImage {
  /** Null si no hay foto: se enseñan las iniciales. */
  src: string | null;
  initials: string;
}

/** La foto pequeña de una pieza. Decora: el nombre siempre va escrito al lado. */
@Component({
  selector: 'app-thumb',
  template: `
    @if (image().src; as src) {
      <img [src]="src" alt="" loading="lazy" />
    } @else {
      <span class="text-muted" aria-hidden="true">{{ image().initials }}</span>
    }
  `,
  styles: `
    :host {
      flex: none;
      width: var(--thumb, 1.95rem);
      aspect-ratio: 3 / 4;
      background: var(--color-surface);
    }
    img,
    span {
      display: flex;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    span {
      align-items: center;
      justify-content: center;
      font-size: 0.6875rem;
      font-weight: 600;
    }
  `,
})
export class Thumb {
  readonly image = input.required<ThumbImage>();
}
