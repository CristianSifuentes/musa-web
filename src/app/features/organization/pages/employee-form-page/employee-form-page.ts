import { Component, computed, effect, inject, untracked } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormActions } from '../../../../core/master/form-actions/form-actions';
import { FormShell } from '../../../../core/master/form-shell/form-shell';
import { MasterFormPage } from '../../../../core/master/master-form';
import { BranchesApi } from '../../../../core/services/branches-api';
import { EmployeesApi } from '../../../../core/services/employees-api';
import { Field, InputA11y } from '../../../../shared/components/field/field';
import { activeOptions } from '../../../../shared/utils/options';
import { chosen, email, notBlank, notFuture, todayUtc } from '../../../../shared/utils/validators';
import { EMPLOYEE } from '../../models/nouns';

@Component({
  selector: 'app-employee-form-page',
  imports: [ReactiveFormsModule, Field, InputA11y, FormShell, FormActions],
  templateUrl: './employee-form-page.html',
})
export class EmployeeFormPage extends MasterFormPage {
  private readonly api = inject(EmployeesApi);
  private readonly branches = inject(BranchesApi);
  protected readonly noun = EMPLOYEE;
  protected readonly path = '/employees';

  protected readonly form = inject(NonNullableFormBuilder).group({
    firstName: ['', [notBlank, Validators.maxLength(60)]],
    lastName: ['', [notBlank, Validators.maxLength(60)]],
    email: ['', [notBlank, email, Validators.maxLength(120)]],
    branchId: [0, chosen],
    jobTitle: ['', [notBlank, Validators.maxLength(60)]],
    hireDate: ['', [Validators.required, notFuture]],
  });

  private readonly rows = computed(() => (this.api.all.hasValue() ? this.api.all.value() : []));
  protected readonly row = computed(() => this.rows().find((r) => r.employeeId === this.editing()));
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
    effect(() => {
      const row = this.row();
      // Si los datos se recargan mientras alguien escribe, no se pisa lo que lleva escrito.
      if (row && untracked(() => !this.form.dirty)) this.form.reset(row);
    });
  }

  protected async send(id: number | null): Promise<string> {
    const input = { ...this.form.getRawValue(), isActive: this.row()?.isActive ?? true };
    const saved = await (id === null ? this.api.create(input) : this.api.update(id, input));
    return `${saved.firstName} ${saved.lastName}`;
  }
}
