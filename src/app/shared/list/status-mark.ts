import { Component, input } from '@angular/core';

/** Un círculo que se llena conforme avanza; una cruz si se canceló y un triángulo si falló (D43). */
export type Mark = 'empty' | 'half' | 'most' | 'full' | 'cross' | 'alert';

@Component({
  selector: 'app-status-mark',
  template: `
    <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" aria-hidden="true">
      @switch (mark()) {
        @case ('cross') {
          <path d="m1 1 10 10M11 1 1 11" />
        }
        @case ('alert') {
          <path d="M6 .5 12 11.5H0ZM6 4.5v3.5M6 9.2v1" />
        }
        @default {
          <circle cx="6" cy="6" r="5.5" [attr.fill]="mark() === 'full' ? 'currentColor' : null" />
          @if (mark() === 'half') {
            <path d="M6 .5a5.5 5.5 0 0 1 0 11Z" fill="currentColor" />
          } @else if (mark() === 'most') {
            <path d="M6 6V.5A5.5 5.5 0 1 1 .5 6Z" fill="currentColor" />
          }
        }
      }</svg
    >{{ label() }}
  `,
  host: {
    '[class.text-muted]': "mark() === 'cross'",
    '[class.text-error]': "mark() === 'alert'",
  },
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 0.6rem;
      white-space: nowrap;
    }
    svg {
      flex: none;
      width: 0.8rem;
      height: 0.8rem;
      overflow: visible;
    }
  `,
})
export class StatusMark {
  readonly mark = input.required<Mark>();
  readonly label = input.required<string>();
}
