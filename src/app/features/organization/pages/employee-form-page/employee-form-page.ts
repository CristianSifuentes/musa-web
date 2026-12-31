import { Component, computed, inject } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import { FormActions } from '../../../../core/master/form-actions/form-actions';
import { FormShell } from '../../../../core/master/form-shell/form-shell';
import { MasterSignalForm } from '../../../../core/master/master-signal-form';
import { BranchesApi } from '../../../../core/services/branches-api';
import { EmployeesApi } from '../../../../core/services/employees-api';
import { SignalField, SignalInput } from '../../../../shared/components/signal-field/signal-field';
import { editable } from '../../../../shared/utils/editable';
import { activeOptions } from '../../../../shared/utils/options';
import { email, maxChars, notBlank, notFuture, todayUtc } from '../../../../shared/utils/rules';
import { EMPLOYEE } from '../../models/nouns';

interface EmployeeModel {
  firstName: string;
  lastName: string;
  email: string;
  /** El id, como texto: una lista desplegable solo da texto. Se convierte al enviar. */
  branchId: string;
  jobTitle: string;
  hireDate: string;
}

@Component({
  selector: 'app-employee-form-page',
  imports: [FormField, SignalField, SignalInput, FormShell, FormActions],
  templateUrl: './employee-form-page.html',
})
export class EmployeeFormPage extends MasterSignalForm<EmployeeModel> {
  private readonly api = inject(EmployeesApi);
  private readonly branches = inject(BranchesApi);
  protected readonly noun = EMPLOYEE;
  protected readonly path = '/employees';

  private readonly rows = computed(() => (this.api.all.hasValue() ? this.api.all.value() : []));
  protected readonly row = computed(() => this.rows().find((r) => r.employeeId === this.editing()));

  private readonly model = editable(this.row, (row): EmployeeModel => ({
    firstName: row?.firstName ?? '',
    lastName: row?.lastName ?? '',
    email: row?.email ?? '',
    branchId: row ? String(row.branchId) : '',
    jobTitle: row?.jobTitle ?? '',
    hireDate: row?.hireDate ?? '',
  }));
  protected readonly form = form(this.model, (p) => {
    notBlank(p.firstName);
    maxChars(p.firstName, 60);
    notBlank(p.lastName);
    maxChars(p.lastName, 60);
    notBlank(p.email);
    email(p.email);
    maxChars(p.email, 120);
    notBlank(p.branchId);
    notBlank(p.jobTitle);
    maxChars(p.jobTitle, 60);
    notBlank(p.hireDate);
    notFuture(p.hireDate);
  });

  protected readonly error = computed(() => this.api.all.error() ?? this.branches.all.error());
  protected readonly ready = computed(
    () => this.api.all.hasValue() && this.branches.all.hasValue(),
  );
  protected readonly missing = computed(
    () => this.editing() !== null && this.api.all.hasValue() && !this.row(),
  );

  protected reload(): void {
    this.api.all.reload();
    this.branches.all.reload();
  }

  protected readonly today = todayUtc();
  protected readonly name = computed(() =>
    this.row() ? `${this.row()!.firstName} ${this.row()!.lastName}` : '',
  );
  protected readonly branchOptions = computed(() =>
    activeOptions(
      this.branches.all.hasValue() ? this.branches.all.value() : [],
      (b) => b.branchId,
      (b) => b.name,
      this.row()?.branchId,
    ),
  );

  constructor() {
    super();
    this.branches.all.reload();
  }

  protected async send(id: number | null): Promise<string> {
    const value = this.model();
    const input = {
      ...value,
      branchId: Number(value.branchId),
      isActive: this.row()?.isActive ?? true,
    };
    const saved = await (id === null ? this.api.create(input) : this.api.update(id, input));
    return `${saved.firstName} ${saved.lastName}`;
  }
}
