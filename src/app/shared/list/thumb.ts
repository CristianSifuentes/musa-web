import { Component, input } from '@angular/core';

export interface ThumbImage {
  /** Null si no hay foto: se enseñan las iniciales. */
  src: string | null;
  initials: string;
}

/** La foto pequeña de una pieza. Decora: el nombre siempre va escrito al lado. */
@Component({
  selector: 'app-thumb',
  templateUrl: './thumb.html',
  styleUrl: './thumb.css',
})
export class Thumb {
  readonly image = input.required<ThumbImage>();
}
