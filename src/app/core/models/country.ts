export interface Country {
  countryId: number;
  countryCode: string;
  name: string;
  continent: string;
  isActive: boolean;
}

export type CountryInput = Omit<Country, 'countryId' | 'isActive'>;
