export interface Customer {
  customerId: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  countryId: number;
  city: string;
  customerTypeId: number;
  registeredOn: string;
  isActive: boolean;
}

export type CustomerInput = Omit<Customer, 'customerId' | 'registeredOn'>;

export const CUSTOMERS_URL = '/api/customers/customers';
