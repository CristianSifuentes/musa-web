import { Component, computed, effect, inject, untracked } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { BranchesApi, EmployeesApi } from '../../api/organization';
import { Field, InputA11y } from '../../shared/form/field';
import { chosen, email, notBlank, notFuture, todayUtc } from '../../shared/form/validators';
import { FormActions, FormShell, MasterFormPage } from '../../shared/master/master-form';
import { activeOptions } from '../../shared/master/options';
import { EMPLOYEE } from './nouns';

@Component({
  selector: 'app-employee-form-page',
  imports: [ReactiveFormsModule, Field, InputA11y, FormShell, FormActions],
  template: `
    <app-form-shell
      [noun]="noun"
      table="employees"
      [path]="path"
      [id]="editing()"
      [ready]="ready()"
      [missing]="missing()"
      [name]="name()"
      [error]="error()"
      (retry)="reload()"
    >
      <form class="panel form" [formGroup]="form" (ngSubmit)="save()">
        <div class="pair">
          <app-field for="first-name" label="Nombre" [control]="form.controls.firstName">
            <input appInput id="first-name" formControlName="firstName" autocomplete="off" />
          </app-field>
          <app-field for="last-name" label="Apellido" [control]="form.controls.lastName">
            <input appInput id="last-name" formControlName="lastName" autocomplete="off" />
          </app-field>
        </div>
        <app-field for="email" label="Correo" [control]="form.controls.email">
          <input appInput id="email" formControlName="email" autocomplete="off" type="email" />
        </app-field>
        <app-field for="branch" label="Sucursal" [control]="form.controls.branchId">
          <select appInput id="branch" formControlName="branchId">
            <option [ngValue]="0" disabled>Elige una sucursal</option>
            @for (option of branchOptions(); track option.id) {
              <option [ngValue]="option.id">{{ option.label }}</option>
            }
          </select>
        </app-field>
        <div class="pair">
          <app-field for="job" label="Puesto" [control]="form.controls.jobTitle">
            <input appInput id="job" formControlName="jobTitle" autocomplete="off" />
          </app-field>
          <app-field for="hired" label="Fecha de ingreso" [control]="form.controls.hireDate">
            <input
              appInput
              id="hired"
              formControlName="hireDate"
              autocomplete="off"
              type="date"
              [max]="today"
            />
          </app-field>
        </div>
        <app-form-actions [noun]="noun" [path]="path" [saving]="saving()" [problem]="problem()" />
      </form>
    </app-form-shell>
  `,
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
