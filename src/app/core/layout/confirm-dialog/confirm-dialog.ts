import { afterRenderEffect, Component, ElementRef, inject, viewChild } from '@angular/core';
import { ConfirmService } from '../../services/confirm';

/** Un solo diálogo para toda la aplicación. El `<dialog>` nativo ya atrapa el foco y lo devuelve al cerrar. */
@Component({
  selector: 'app-confirm',
  templateUrl: './confirm-dialog.html',
  styleUrl: './confirm-dialog.css',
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
