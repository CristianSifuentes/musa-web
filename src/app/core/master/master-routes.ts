import { Type } from '@angular/core';
import { Routes } from '@angular/router';
import { confirmUnsavedChanges } from '../guards/unsaved-changes';

type Load = () => Promise<Type<unknown>>;

/** Cada maestro tiene las mismas tres rutas: lista, alta y edición. */
export function masterRoutes(
  titles: { list: string; create: string; edit: string },
  list: Load,
  form: Load,
): Routes {
  return [
    { path: '', pathMatch: 'full', title: `${titles.list} · Musa`, loadComponent: list },
    {
      path: 'new',
      title: `${titles.create} · Musa`,
      loadComponent: form,
      canDeactivate: [confirmUnsavedChanges],
    },
    {
      path: ':id/edit',
      title: `${titles.edit} · Musa`,
      loadComponent: form,
      canDeactivate: [confirmUnsavedChanges],
    },
  ];
}
