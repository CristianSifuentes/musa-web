import { Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { isOriginal, PAGE_SIZE } from '../../../core/config';
import { toApiError } from '../../../core/http/api-error';
import { ConfirmService } from '../../../core/ui/confirm';
import { ToastService } from '../../../core/ui/toasts';
import { DataTable } from '../../../shared/list/data-table';
import { Column, queryRows } from '../../../shared/list/list-query';
import { Paginator } from '../../../shared/list/paginator';
import { CountriesApi, Country } from './countries-api';

@Component({
  selector: 'app-countries-page',
  imports: [DataTable, Paginator, RouterLink],
  template: `
    <div class="page-head">
      <h1 tabindex="-1">Países</h1>
      <a class="btn primary" routerLink="/countries/new">Nuevo país</a>
    </div>

    <form class="filters" role="search" (submit)="$event.preventDefault()">
      <label>
        Buscar
        <input class="input" type="search" [value]="q() ?? ''" (input)="search($event)" />
      </label>
      <label>
        Estado
        <select class="input" [value]="status() ?? 'active'" (change)="filterStatus($event)">
          <option value="active">Activos</option>
          <option value="retired">Retirados</option>
          <option value="all">Todos</option>
        </select>
      </label>
    </form>

    @if (api.all.error(); as error) {
      <div class="notice error" role="alert">
        <p>{{ message(error) }}</p>
        <button type="button" class="btn small" (click)="api.all.reload()">Reintentar</button>
      </div>
    } @else if (!api.all.hasValue()) {
      <p class="muted" role="status">Cargando países…</p>
    } @else {
      <p class="count muted" role="status">
        {{ list().total }} {{ list().total === 1 ? 'país' : 'países' }}
      </p>
      @if (list().total === 0) {
        <div class="panel">
          <p>Ningún país coincide con estos filtros.</p>
          <button
            type="button"
            class="btn small"
            (click)="patch({ q: null, status: 'all', page: null })"
          >
            Ver todos
          </button>
        </div>
      } @else {
        <app-data-table
          caption="Países"
          [columns]="columns"
          [rows]="list().rows"
          [rowId]="id"
          [sort]="sort() ?? 'name'"
          (sortChange)="patch({ sort: $event, page: null })"
        >
          <ng-template #actions let-row>
            @let country = asCountry(row);
            @if (original(country)) {
              <span
                class="muted"
                title="Dato original de SQLDeep: se compara con su fuente y no se edita aquí"
              >
                Solo lectura
              </span>
            } @else {
              <a
                class="btn small"
                [routerLink]="['/countries', country.countryId, 'edit']"
                [attr.aria-label]="'Editar ' + country.name"
              >
                Editar
              </a>
              <button
                type="button"
                class="btn small"
                [class.danger]="country.isActive"
                [disabled]="busy() === country.countryId"
                [attr.aria-label]="(country.isActive ? 'Retirar ' : 'Reactivar ') + country.name"
                (click)="toggle(country)"
              >
                {{ country.isActive ? 'Retirar' : 'Reactivar' }}
              </button>
            }
          </ng-template>
        </app-data-table>
        <app-paginator
          [page]="list().page"
          [pages]="list().pages"
          (pageChange)="patch({ page: $event })"
        />
      }
    }
  `,
  styles: `
    .filters {
      display: grid;
      grid-template-columns: minmax(0, 22rem) minmax(0, 11rem);
      gap: 0.75rem;
    }
    .filters label {
      display: grid;
      gap: 0.25rem;
      font-size: 0.875rem;
    }
    .count {
      margin: 0.9rem 0 0.4rem;
      font-size: 0.875rem;
    }
    .btn + .btn {
      margin-left: 0.4rem;
    }
    .panel .btn,
    .notice .btn {
      margin-top: 0.75rem;
    }
  `,
})
export class CountriesPage {
  protected readonly api = inject(CountriesApi);
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmService);
  private readonly toasts = inject(ToastService);

  /** La URL es el estado de la lista: se comparte, se recarga y «atrás» funciona. */
  readonly q = input<string>();
  readonly status = input<string>();
  readonly sort = input<string>();
  readonly page = input<string>();

  protected readonly busy = signal<number | null>(null);
  protected readonly columns: Column<Country>[] = [
    { key: 'code', label: 'Código', value: (c) => c.countryCode },
    { key: 'name', label: 'Nombre', value: (c) => c.name },
    { key: 'continent', label: 'Continente', value: (c) => c.continent },
    { key: 'status', label: 'Estado', value: (c) => (c.isActive ? 'Activo' : 'Retirado') },
  ];
  protected readonly id = (country: Country) => country.countryId;
  protected readonly original = (country: Country) => isOriginal('countries', country.countryId);
  protected readonly message = (error: unknown) => toApiError(error).message;
  /** `let-row` no lleva tipo en una plantilla genérica: aquí se recupera, en un solo sitio. */
  protected readonly asCountry = (row: Country) => row;

  protected readonly list = computed(() => {
    const status = this.status() ?? 'active';
    const rows = this.api.all.hasValue() ? this.api.all.value() : [];
    return queryRows(
      rows.filter((c) => status === 'all' || c.isActive === (status !== 'retired')),
      this.columns,
      {
        text: this.q(),
        sort: this.sort() ?? 'name',
        page: Number(this.page()),
        pageSize: PAGE_SIZE,
      },
    );
  });

  protected search(event: Event): void {
    const text = (event.target as HTMLInputElement).value;
    this.patch({ q: text || null, page: null }, true); // cada tecla no debe llenar el historial
  }

  protected filterStatus(event: Event): void {
    const status = (event.target as HTMLSelectElement).value;
    this.patch({ status: status === 'active' ? null : status, page: null });
  }

  protected patch(queryParams: Record<string, string | number | null>, replaceUrl = false): void {
    void this.router.navigate([], { queryParams, queryParamsHandling: 'merge', replaceUrl });
  }

  protected async toggle(country: Country): Promise<void> {
    if (
      country.isActive &&
      !(await this.confirm.ask({
        title: `¿Retirar ${country.name}?`,
        body: 'No se podrá usar en sucursales ni clientes nuevos. Lo que ya lo usa no cambia, y puedes reactivarlo.',
        confirm: `Retirar ${country.name}`,
        danger: true,
      }))
    )
      return;

    this.busy.set(country.countryId);
    try {
      await (country.isActive
        ? this.api.retire(country.countryId)
        : this.api.reactivate(country.countryId));
      this.toasts.success(`${country.name}: ${country.isActive ? 'retirado' : 'reactivado'}.`);
    } catch (error) {
      this.toasts.error(toApiError(error).message);
    } finally {
      this.busy.set(null);
    }
  }
}
