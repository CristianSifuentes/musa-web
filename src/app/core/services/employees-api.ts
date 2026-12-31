import { Injectable } from '@angular/core';
import { Employee, EmployeeInput } from '../models/employee';
import { ActiveFlagApi } from './master-api';

@Injectable({ providedIn: 'root' })
export class EmployeesApi extends ActiveFlagApi<Employee, EmployeeInput> {
  constructor() {
    super('/api/organization/employees');
  }
  protected idOf(row: Employee): number {
    return row.employeeId;
  }
}
