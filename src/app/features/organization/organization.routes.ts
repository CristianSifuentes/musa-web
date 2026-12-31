import { masterRoutes } from '../../core/master/master-routes';

export const COUNTRY_ROUTES = masterRoutes(
  { list: 'Países', create: 'Nuevo país', edit: 'Editar país' },
  () => import('./pages/countries-page/countries-page').then((m) => m.CountriesPage),
  () => import('./pages/country-form-page/country-form-page').then((m) => m.CountryFormPage),
);

export const BRANCH_ROUTES = masterRoutes(
  { list: 'Sucursales', create: 'Nueva sucursal', edit: 'Editar sucursal' },
  () => import('./pages/branches-page/branches-page').then((m) => m.BranchesPage),
  () => import('./pages/branch-form-page/branch-form-page').then((m) => m.BranchFormPage),
);

export const EMPLOYEE_ROUTES = masterRoutes(
  { list: 'Empleados', create: 'Nuevo empleado', edit: 'Editar empleado' },
  () => import('./pages/employees-page/employees-page').then((m) => m.EmployeesPage),
  () => import('./pages/employee-form-page/employee-form-page').then((m) => m.EmployeeFormPage),
);
