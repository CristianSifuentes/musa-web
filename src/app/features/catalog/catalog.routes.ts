import { masterRoutes } from '../../core/master/master-routes';

export const PRODUCT_ROUTES = masterRoutes(
  { list: 'Productos', create: 'Nuevo producto', edit: 'Editar producto' },
  () => import('./pages/products-page/products-page').then((m) => m.ProductsPage),
  () => import('./pages/product-form-page/product-form-page').then((m) => m.ProductFormPage),
);

export const CATEGORY_ROUTES = masterRoutes(
  { list: 'Categorías', create: 'Nueva categoría', edit: 'Editar categoría' },
  () => import('./pages/categories-page/categories-page').then((m) => m.CategoriesPage),
  () => import('./pages/category-form-page/category-form-page').then((m) => m.CategoryFormPage),
);
