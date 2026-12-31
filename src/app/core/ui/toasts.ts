import { Component, inject, Injectable, signal } from '@angular/core';

interface Toast {
  id: number;
  text: string;
  error: boolean;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 0;
  private readonly list = signal<Toast[]>([]);
  readonly toasts = this.list.asReadonly();

  success(text: string): void {
    const id = this.add(text, false);
    setTimeout(() => this.dismiss(id), 6000);
  }

  /** Un error se queda hasta que se cierra: puede necesitar más tiempo de lectura. */
  error(text: string): void {
    this.add(text, true);
  }

  dismiss(id: number): void {
    this.list.update((list) => list.filter((toast) => toast.id !== id));
  }

  private add(text: string, error: boolean): number {
    const id = this.nextId++;
    this.list.update((list) => [...list, { id, text, error }]);
    return id;
  }
}

@Component({
  selector: 'app-toasts',
  template: `
    <div role="status" aria-live="polite">
      @for (toast of service.toasts(); track toast.id) {
        <div class="toast motion-safe:animate-fade-in" [class.error]="toast.error">
          <span>{{ toast.text }}</span>
          <button type="button" class="link-cta" (click)="service.dismiss(toast.id)">Cerrar</button>
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      position: fixed;
      z-index: 10;
      right: 1rem;
      bottom: 1rem;
      left: 1rem;
      pointer-events: none;
    }
    .toast {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1.5rem;
      max-width: 30rem;
      margin: 0.5rem 0 0 auto;
      padding: 1rem 1.25rem;
      border: 1px solid var(--color-ink);
      background: var(--color-ink);
      color: var(--color-canvas);
      pointer-events: auto;
    }
    .toast.error {
      border-color: var(--color-error);
      background: var(--color-canvas);
      color: var(--color-error);
    }
  `,
})
export class Toasts {
  protected readonly service = inject(ToastService);
}
