import { Component, input } from '@angular/core';

/** Un círculo que se llena conforme avanza; una cruz si se canceló y un triángulo si falló (D43). */
export type Mark = 'empty' | 'half' | 'most' | 'full' | 'cross' | 'alert';

@Component({
  selector: 'app-status-mark',
  templateUrl: './status-mark.html',
  host: {
    '[class.text-muted]': "mark() === 'cross'",
    '[class.text-error]': "mark() === 'alert'",
  },
  styleUrl: './status-mark.css',
})
export class StatusMark {
  readonly mark = input.required<Mark>();
  readonly label = input.required<string>();
}
