import {
  afterRenderEffect,
  Component,
  ElementRef,
  inject,
  Injectable,
  signal,
  viewChild,
} from '@angular/core';

export interface ConfirmRequest {
  title: string;
  body: string;
  confirm: string;
  cancel?: string;
  danger?: boolean;
}

@Injectable({ providedIn: 'root' })
export class ConfirmService {
  private resolve?: (ok: boolean) => void;
  private readonly current = signal<ConfirmRequest | null>(null);
  readonly request = this.current.asReadonly();

  ask(request: ConfirmRequest): Promise<boolean> {
    this.answer(false); // una pregunta nueva cancela la anterior
    this.current.set(request);
    return new Promise((resolve) => (this.resolve = resolve));
  }

  answer(ok: boolean): void {
    this.current.set(null);
    this.resolve?.(ok);
    this.resolve = undefined;
  }
}

/** Un solo diálogo para toda la aplicación. El `<dialog>` nativo ya atrapa el foco y lo devuelve al cerrar. */
@Component({
  selector: 'app-confirm',
  template: `
    <dialog
      #dialog
      class="motion-safe:animate-dialog-in"
      aria-labelledby="confirm-title"
      (close)="closed()"
    >
      @if (service.request(); as request) {
        <h2 id="confirm-title" class="text-headline">{{ request.title }}</h2>
        <p class="text-muted">{{ request.body }}</p>
        <div class="actions">
          <button type="button" class="btn btn-secondary" autofocus (click)="service.answer(false)">
            {{ request.cancel ?? 'Cancelar' }}
          </button>
          <button
            type="button"
            class="btn"
            [class.btn-danger]="request.danger"
            [class.btn-primary]="!request.danger"
            (click)="service.answer(true)"
          >
            {{ request.confirm }}
          </button>
        </div>
      }
    </dialog>
  `,
  styles: `
    dialog {
      width: min(32rem, calc(100vw - 2rem));
      margin: auto;
      padding: clamp(1.5rem, 5vw, 2.5rem);
      border: 1px solid var(--color-line);
      background: var(--color-canvas);
      color: var(--color-ink);
      overflow-wrap: anywhere;
    }
    dialog::backdrop {
      background: rgb(0 0 0 / 55%);
    }
    p {
      margin: 1rem 0 1.75rem;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 0.75rem;
    }
    .btn {
      white-space: normal;
    }
  `,
})
export class ConfirmDialog {
  protected readonly service = inject(ConfirmService);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  /**
   * Escape cuenta como «no». Se escucha `close` y no `cancel` porque Chrome puede cerrar sin emitir `cancel`. Si el
   * diálogo ya se abrió otra vez, el aviso es del anterior y no responde a la pregunta nueva.
   */
  protected closed(): void {
    if (!this.dialog().nativeElement.open) this.service.answer(false);
  }

  constructor() {
    // Después de pintar: si se abre antes, el diálogo aún no tiene botones y el foco se queda sin sitio.
    afterRenderEffect(() => {
      const dialog = this.dialog().nativeElement;
      if (this.service.request()) dialog.showModal();
      else if (dialog.open) dialog.close();
    });
  }
}
