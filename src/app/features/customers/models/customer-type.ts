export interface CustomerType {
  customerTypeId: number;
  name: string;
  description: string | null;
  isActive: boolean;
}

export interface CustomerTypeInput {
  name: string;
  description: string | null;
}
