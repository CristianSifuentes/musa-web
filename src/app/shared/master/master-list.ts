import { Component, computed, DestroyRef, inject, input, output, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { isOriginal, MasterTable } from '../../core/config';
import { toApiError } from '../../core/http/api-error';
import { ConfirmService } from '../../core/ui/confirm';
import { ToastService } from '../../core/ui/toasts';
import { DataTable } from '../list/data-table';
import { Column, ListPage } from '../list/list-query';
import { Paginator } from '../list/paginator';
import { agree, capitalize, Noun } from './noun';

/** Una fila tal como la necesita la lista: su id, su nombre y si está activa. */
export interface RowInfo {
  id: number;
  name: string;
  active: boolean;
}

/**
 * La pantalla de lista de cualquier maestro: filtros, tabla, páginas y retirar o reactivar. Quien la usa le da la página ya
 * calculada, venga de Musa o del navegador. Los filtros propios de cada maestro van dentro.
 */
@Component({
  selector: 'app-master-list',
  imports: [DataTable, Paginator, RouterLink],
  template: `
    <div class="page-head">
      <h1 tabindex="-1">{{ title() }}</h1>
      <a class="btn primary" [routerLink]="[path(), 'new']"
        >{{ agree('Nuevo') }} {{ noun().one }}</a
      >
    </div>

    <form class="filters" role="search" (submit)="$event.preventDefault()">
      <label class="filter">
        Buscar
        <input
          class="input"
          type="search"
          maxlength="120"
          [value]="q() ?? ''"
          (input)="search($event)"
        />
      </label>
      <label class="filter">
        Estado
        <select class="input" [value]="status() ?? 'active'" (change)="filterStatus($event)">
          <option value="active">{{ agree('Activos') }}</option>
          <option value="retired">{{ agree('Retirados') }}</option>
          <option value="all">{{ agree('Todos') }}</option>
        </select>
      </label>
      <ng-content select="[filter]" />
    </form>

    @if (error()) {
      <div class="notice error" role="alert">
        <p>{{ message() }}</p>
        <button type="button" class="btn small" (click)="retry.emit()">Reintentar</button>
      </div>
    } @else if (list(); as list) {
      <p class="count muted" role="status">
        {{ list.total }} {{ list.total === 1 ? noun().one : noun().many }}
      </p>
      @if (list.total === 0) {
        <div class="panel">
          <p>
            {{ agree('Ninguno') === 'Ninguna' ? 'Ninguna' : 'Ningún' }} {{ noun().one }} coincide
            con estos filtros.
          </p>
          <button type="button" class="btn small" (click)="clear()">
            Ver {{ agree('todos') }}
          </button>
        </div>
      } @else {
        <app-data-table
          [caption]="title()"
          [columns]="columns()"
          [rows]="list.rows"
          [rowId]="rowId"
          [sortable]="sortable()"
          [sort]="sort()"
          (sortChange)="patch({ sort: $event, page: null })"
        >
          <ng-template #actions let-row>
            @let item = infoOf(row);
            @if (original(item.id)) {
              <span
                class="muted"
                title="Dato original de SQLDeep: se compara con su fuente y no se edita aquí"
                >Solo lectura</span
              >
            } @else {
              <a
                class="btn small"
                [routerLink]="[path(), item.id, 'edit']"
                [attr.aria-label]="'Editar ' + item.name"
                >Editar</a
              >
              <button
                type="button"
                class="btn small"
                [class.danger]="item.active"
                [disabled]="busy() === item.id"
                [attr.aria-label]="(item.active ? 'Retirar ' : 'Reactivar ') + item.name"
                (click)="toggle(item)"
              >
                {{ item.active ? 'Retirar' : 'Reactivar' }}
              </button>
            }
          </ng-template>
        </app-data-table>
        <app-paginator
          [page]="list.page"
          [pages]="list.pages"
          (pageChange)="patch({ page: $event })"
        />
      }
    } @else {
      <p class="muted" role="status">Cargando {{ noun().many }}…</p>
    }
  `,
  styles: `
    .filters {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
      gap: 0.75rem;
      max-width: 52rem;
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
export class MasterList<T> {
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmService);
  private readonly toasts = inject(ToastService);

  readonly noun = input.required<Noun>();
  readonly table = input.required<MasterTable>();
  readonly path = input.required<string>();
  readonly columns = input.required<readonly Column<T>[]>();
  readonly info = input.required<(row: T) => RowInfo>();
  /** Lo que se explica antes de retirar. */
  readonly retireNote = input.required<string>();
  readonly setActive = input.required<(id: number, active: boolean) => Promise<unknown>>();
  /** La página que se ve; sin ella, está cargando. */
  readonly list = input.required<ListPage<T> | undefined>();
  readonly error = input<unknown>();
  readonly sortable = input(true);
  readonly q = input<string>();
  readonly status = input<string>();
  readonly sort = input('');
  /** Milisegundos de pausa al escribir antes de buscar. 0 si la lista ya está en el navegador. */
  readonly searchDelay = input(0);
  readonly retry = output<void>();

  protected readonly busy = signal<number | null>(null);
  protected readonly title = computed(() => capitalize(this.noun().many));
  protected readonly message = computed(() => toApiError(this.error()).message);
  protected readonly rowId = (row: T) => this.info()(row).id;
  protected readonly infoOf = (row: T) => this.info()(row);
  protected readonly original = (id: number) => isOriginal(this.table(), id);
  protected readonly agree = (word: string) => agree(this.noun(), word);
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected search(event: Event): void {
    const text = (event.target as HTMLInputElement).value;
    clearTimeout(this.timer);
    // Cada tecla no debe llenar el historial: por eso reemplaza.
    const apply = () => this.patch({ q: text || null, page: null }, true);
    if (this.searchDelay()) this.timer = setTimeout(apply, this.searchDelay());
    else apply();
  }

  protected filterStatus(event: Event): void {
    const status = (event.target as HTMLSelectElement).value;
    this.patch({ status: status === 'active' ? null : status, page: null });
  }

  protected clear(): void {
    void this.router.navigate([], { queryParams: { status: 'all' } });
  }

  protected patch(queryParams: Record<string, string | number | null>, replaceUrl = false): void {
    void this.router.navigate([], { queryParams, queryParamsHandling: 'merge', replaceUrl });
  }

  protected async toggle({ id, name, active }: RowInfo): Promise<void> {
    const confirmed =
      !active ||
      (await this.confirm.ask({
        title: `¿Retirar ${name}?`,
        body: this.retireNote(),
        confirm: `Retirar ${name}`,
        danger: true,
      }));
    if (!confirmed) return;

    this.busy.set(id);
    try {
      await this.setActive()(id, !active);
      this.toasts.success(`${name}: ${this.agree(active ? 'retirado' : 'reactivado')}.`);
    } catch (error) {
      this.toasts.error(`${name}: ${toApiError(error).message}`);
    } finally {
      this.busy.set(null);
    }
  }
}
