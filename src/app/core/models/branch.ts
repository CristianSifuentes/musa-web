export interface Branch {
  branchId: number;
  name: string;
  city: string;
  countryId: number;
  address: string;
  isActive: boolean;
}

export type BranchInput = Omit<Branch, 'branchId'>;
