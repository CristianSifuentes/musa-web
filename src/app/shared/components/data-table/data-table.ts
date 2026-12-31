import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, contentChild, input, output, TemplateRef } from '@angular/core';
import { cellText, Column } from '../../utils/list-query';
import { StatusMark } from '../status-mark/status-mark';
import { Thumb } from '../thumb/thumb';

/** Tabla de solo presentación: quien la usa decide qué filas, en qué orden y con qué acciones. */
@Component({
  selector: 'app-data-table',
  imports: [NgTemplateOutlet, StatusMark, Thumb],
  templateUrl: './data-table.html',
  styleUrl: './data-table.css',
})
export class DataTable<T> {
  readonly caption = input.required<string>();
  readonly columns = input.required<readonly Column<T>[]>();
  readonly rows = input.required<readonly T[]>();
  readonly rowId = input.required<(row: T) => number>();
  /** Las listas que pagina Musa llegan ordenadas y no se reordenan aquí: solo se ordenaría la página visible. */
  readonly sortable = input(true);
  readonly sort = input<string>('');
  protected readonly text = cellText;
  readonly sortChange = output<string>();
  protected readonly actions = contentChild.required<TemplateRef<{ $implicit: T }>>('actions');

  private readonly current = computed(() => ({
    key: this.sort().replace(/^-/, ''),
    descending: this.sort().startsWith('-'),
  }));

  protected nextSort(key: string): string {
    return this.current().key === key && !this.current().descending ? `-${key}` : key;
  }

  protected ariaSort(key: string): 'ascending' | 'descending' | null {
    if (this.current().key !== key) return null;
    return this.current().descending ? 'descending' : 'ascending';
  }

  protected arrow(key: string): string {
    if (this.current().key !== key) return '';
    return this.current().descending ? '↓' : '↑';
  }
}
