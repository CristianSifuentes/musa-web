import { Routes } from '@angular/router';
import { confirmUnsavedChanges } from './shared/form/unsaved-changes';

const countryForm = () =>
  import('./features/organization/countries/country-form-page').then((m) => m.CountryFormPage);

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Inicio · Musa',
    loadComponent: () => import('./features/home/home-page').then((m) => m.HomePage),
  },
  {
    path: 'countries',
    title: 'Países · Musa',
    loadComponent: () =>
      import('./features/organization/countries/countries-page').then((m) => m.CountriesPage),
  },
  {
    path: 'countries/new',
    title: 'Nuevo país · Musa',
    loadComponent: countryForm,
    canDeactivate: [confirmUnsavedChanges],
  },
  {
    path: 'countries/:id/edit',
    title: 'Editar país · Musa',
    loadComponent: countryForm,
    canDeactivate: [confirmUnsavedChanges],
  },
  {
    path: '**',
    title: 'Página no encontrada · Musa',
    loadComponent: () => import('./features/home/not-found-page').then((m) => m.NotFoundPage),
  },
];
