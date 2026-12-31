import { Injectable } from '@angular/core';
import { Branch, BranchInput } from '../models/branch';
import { ActiveFlagApi } from './master-api';

@Injectable({ providedIn: 'root' })
export class BranchesApi extends ActiveFlagApi<Branch, BranchInput> {
  constructor() {
    super('/api/organization/branches');
  }
  protected idOf(row: Branch): number {
    return row.branchId;
  }
}
