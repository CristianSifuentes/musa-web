import { Injectable } from '@angular/core';
import { ActiveFlagApi, RetirableApi } from './master-api';

export interface Country {
  countryId: number;
  countryCode: string;
  name: string;
  continent: string;
  isActive: boolean;
}
export type CountryInput = Omit<Country, 'countryId' | 'isActive'>;

export interface Branch {
  branchId: number;
  name: string;
  city: string;
  countryId: number;
  address: string;
  isActive: boolean;
}
export type BranchInput = Omit<Branch, 'branchId'>;

export interface Employee {
  employeeId: number;
  firstName: string;
  lastName: string;
  email: string;
  branchId: number;
  /** AAAA-MM-DD, sin hora ni zona. */
  hireDate: string;
  jobTitle: string;
  isActive: boolean;
}
export type EmployeeInput = Omit<Employee, 'employeeId'>;

@Injectable({ providedIn: 'root' })
export class CountriesApi extends RetirableApi<Country, CountryInput> {
  constructor() {
    super('/api/organization/countries');
  }
}

@Injectable({ providedIn: 'root' })
export class BranchesApi extends ActiveFlagApi<Branch, BranchInput> {
  constructor() {
    super('/api/organization/branches');
  }
  protected idOf(row: Branch): number {
    return row.branchId;
  }
}

@Injectable({ providedIn: 'root' })
export class EmployeesApi extends ActiveFlagApi<Employee, EmployeeInput> {
  constructor() {
    super('/api/organization/employees');
  }
  protected idOf(row: Employee): number {
    return row.employeeId;
  }
}
