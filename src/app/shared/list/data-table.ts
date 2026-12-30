import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, contentChild, input, output, TemplateRef } from '@angular/core';
import { cellText, Column } from './list-query';

/** Tabla de solo presentación: quien la usa decide qué filas, en qué orden y con qué acciones. */
@Component({
  selector: 'app-data-table',
  imports: [NgTemplateOutlet],
  template: `
    <!-- Los roles se escriben porque en pantallas estrechas las filas pasan a ser fichas y el navegador los perdería. -->
    <table role="table">
      <caption class="visually-hidden">
        {{
          caption()
        }}
      </caption>
      <thead role="rowgroup">
        <tr role="row">
          @for (column of columns(); track column.key) {
            <th
              role="columnheader"
              scope="col"
              [class.numeric]="column.numeric"
              [attr.aria-sort]="ariaSort(column.key)"
            >
              @if (sortable()) {
                <button type="button" (click)="sortChange.emit(nextSort(column.key))">
                  {{ column.label }}<span aria-hidden="true">{{ arrow(column.key) }}</span>
                </button>
              } @else {
                {{ column.label }}
              }
            </th>
          }
          <th role="columnheader" scope="col"><span class="visually-hidden">Acciones</span></th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        @for (row of rows(); track rowId()(row)) {
          <tr role="row">
            @for (column of columns(); track column.key) {
              <td role="cell" [class.numeric]="column.numeric" [attr.data-label]="column.label">
                {{ text(column, row) }}
              </td>
            }
            <td role="cell" class="actions">
              <ng-container *ngTemplateOutlet="actions(); context: { $implicit: row }" />
            </td>
          </tr>
        }
      </tbody>
    </table>
  `,
  styles: `
    :host {
      display: block;
      overflow-x: auto;
      border: 1px solid var(--line);
      border-radius: var(--radius);
      background: var(--surface);
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    th,
    td {
      padding: 0.45rem 0.9rem;
      border-bottom: 1px solid var(--line);
      text-align: left;
    }
    tbody tr:last-child td {
      border-bottom: 0;
    }
    th {
      font-size: 0.8125rem;
      color: var(--muted);
    }
    th button {
      min-height: 2rem;
      padding: 0;
      border: 0;
      background: none;
      font-weight: 600;
      cursor: pointer;
    }
    th span[aria-hidden] {
      display: inline-block;
      width: 1.1em;
      text-align: right;
    }
    .numeric {
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
    .actions {
      text-align: right;
      white-space: nowrap;
    }
    @media (max-width: 40rem) {
      :host {
        border: 0;
        background: none;
      }
      thead {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
      }
      table,
      tbody,
      tr,
      td {
        display: block;
      }
      tr {
        margin-bottom: 0.75rem;
        padding: 0.5rem 0;
        border: 1px solid var(--line);
        border-radius: var(--radius);
        background: var(--surface);
      }
      td,
      .numeric {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        border: 0;
        text-align: right;
      }
      td[data-label]::before {
        content: attr(data-label);
        color: var(--muted);
        text-align: left;
      }
      .actions {
        justify-content: flex-end;
      }
    }
  `,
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
