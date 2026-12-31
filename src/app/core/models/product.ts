export interface Product {
  productId: number;
  productCode: string;
  name: string;
  categoryId: number;
  price: number;
  stock: number;
  description: string | null;
  isActive: boolean;
}

/** Editar un producto no toca ni el precio ni el stock: cada uno tiene su ruta y su evento. */
export type ProductDetails = Pick<Product, 'productCode' | 'name' | 'categoryId' | 'description'>;

export type NewProduct = ProductDetails & Pick<Product, 'price' | 'stock'>;
