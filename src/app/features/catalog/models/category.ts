export interface Category {
  categoryId: number;
  name: string;
  description: string | null;
  isActive: boolean;
}

export interface CategoryInput {
  name: string;
  description: string | null;
}
