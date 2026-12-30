import { Injectable, signal } from '@angular/core';

type Theme = 'light' | 'dark';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly current = signal<Theme>(this.initial());
  readonly theme = this.current.asReadonly();

  toggle(): void {
    const next = this.current() === 'dark' ? 'light' : 'dark';
    this.current.set(next);
    document.documentElement.dataset['theme'] = next;
    try {
      localStorage.setItem('musa.theme', next);
    } catch {
      // Sin almacenamiento, el tema dura lo que la pestaña.
    }
  }

  private initial(): Theme {
    const chosen = document.documentElement.dataset['theme'];
    if (chosen === 'light' || chosen === 'dark') return chosen;
    return globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
}
