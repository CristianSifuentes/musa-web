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
  templateUrl: './toasts.html',
  styleUrl: './toasts.css',
})
export class Toasts {
  protected readonly service = inject(ToastService);
}
