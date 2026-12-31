import { Component, computed, DestroyRef, inject, input, output, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DataTable } from '../../../shared/components/data-table/data-table';
import { Paginator } from '../../../shared/components/paginator/paginator';
import { Column, ListPage } from '../../../shared/utils/list-query';
import { agree, capitalize, Noun } from '../../../shared/utils/noun';
import { ConfirmService } from '../../services/confirm';
import { ToastService } from '../../services/toasts';
import { toApiError } from '../../utils/api-error';
import { isOriginal, MasterTable } from '../../utils/config';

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
  templateUrl: './master-list.html',
  styleUrl: './master-list.css',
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
