import { inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { ConfirmService } from '../../core/ui/confirm';

export interface HasUnsavedChanges {
  hasUnsavedChanges(): boolean;
}

export const confirmUnsavedChanges: CanDeactivateFn<HasUnsavedChanges> = (page) =>
  !page.hasUnsavedChanges() ||
  inject(ConfirmService).ask({
    title: '¿Salir sin guardar?',
    body: 'Los cambios de este formulario se perderán.',
    confirm: 'Salir sin guardar',
    cancel: 'Seguir editando',
    danger: true,
  });
