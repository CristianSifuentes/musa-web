import { Component, computed, inject, input } from '@angular/core';
import { EmployeesApi, Employee, BranchesApi } from '../../api/organization';
import { PAGE_SIZE } from '../../core/config';
import { Column, queryRows } from '../../shared/list/list-query';
import { formatDay } from '../../shared/list/format';
import { MasterList, RowInfo } from '../../shared/master/master-list';
import { statusText } from '../../shared/master/noun';
import { nameLookup } from '../../shared/master/options';
import { EMPLOYEE } from './nouns';

@Component({
  selector: 'app-employees-page',
  imports: [MasterList],
  template: `
    <app-master-list
      [noun]="noun"
      table="employees"
      path="/employees"
      retireNote="No podrá atender pedidos nuevos. Los que ya atendió no cambian, y puedes reactivarlo."
      [columns]="columns()"
      [info]="info"
      [setActive]="setActive"
      [list]="list()"
      [error]="api.all.error()"
      [q]="q()"
      [status]="status()"
      [sort]="sort() ?? 'name'"
      (retry)="api.all.reload()"
    />
  `,
})
export class EmployeesPage {
  protected readonly api = inject(EmployeesApi);
  private readonly branches = inject(BranchesApi);
  protected readonly noun = EMPLOYEE;

  /** La URL es el estado de la lista: se comparte, se recarga y «atrás» funciona. */
  readonly q = input<string>();
  readonly status = input<string>();
  readonly sort = input<string>();
  readonly page = input<string>();

  protected readonly columns = computed((): Column<Employee>[] => {
    const branches = this.branches.all.hasValue() ? this.branches.all.value() : [];
    const branch = nameLookup(
      branches,
      (b) => b.branchId,
      (b) => b.name,
    );
    return [
      { key: 'name', label: 'Nombre', value: (r) => `${r.firstName} ${r.lastName}` },
      { key: 'email', label: 'Correo', value: (r) => r.email },
      { key: 'branch', label: 'Sucursal', value: (r) => branch(r.branchId) },
      { key: 'job', label: 'Puesto', value: (r) => r.jobTitle },
      {
        key: 'hired',
        label: 'Ingreso',
        value: (r) => r.hireDate,
        display: (r) => formatDay(r.hireDate),
      },
      { key: 'status', label: 'Estado', value: (r) => statusText(EMPLOYEE, r.isActive) },
    ];
  });
  protected readonly info = (row: Employee): RowInfo => ({
    id: row.employeeId,
    name: `${row.firstName} ${row.lastName}`,
    active: row.isActive,
  });
  protected readonly setActive = (id: number, active: boolean) => this.api.setActive(id, active);

  protected readonly list = computed(() => {
    if (!this.api.all.hasValue()) return undefined;
    const status = this.status() ?? 'active';
    const rows = this.api.all
      .value()
      .filter((row) => status === 'all' || row.isActive === (status !== 'retired'));
    return queryRows(rows, this.columns(), {
      text: this.q(),
      sort: this.sort() ?? 'name',
      page: Number(this.page()),
      pageSize: PAGE_SIZE,
    });
  });

  constructor() {
    this.api.all.reload(); // el maestro se comparte entre páginas: al entrar, se pone al día
  }
}
