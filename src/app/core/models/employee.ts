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
