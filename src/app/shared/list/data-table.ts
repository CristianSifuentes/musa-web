import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, contentChild, input, output, TemplateRef } from '@angular/core';
import { cellText, Column } from './list-query';
import { StatusMark } from './status-mark';
import { Thumb } from './thumb';

/** Tabla de solo presentación: quien la usa decide qué filas, en qué orden y con qué acciones. */
@Component({
  selector: 'app-data-table',
  imports: [NgTemplateOutlet, StatusMark, Thumb],
  template: `
    <!-- Los roles se escriben porque en pantallas estrechas las filas pasan a ser fichas y el navegador los perdería. -->
    <table role="table">
      <caption class="sr-only">
        {{
          caption()
        }}
      </caption>
      <thead role="rowgroup">
        <tr role="row">
          @for (column of columns(); track column.key) {
            <th
              class="label-caps"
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
          <th role="columnheader" scope="col"><span class="sr-only">Acciones</span></th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        @for (row of rows(); track rowId()(row)) {
          <tr role="row">
            @for (column of columns(); track column.key) {
              <td role="cell" [class.numeric]="column.numeric" [attr.data-label]="column.label">
                @if (column.mark; as mark) {
                  <app-status-mark [mark]="mark(row)" [label]="text(column, row)" />
                } @else if (column.thumb; as thumb) {
                  <span class="pictured"
                    ><app-thumb [image]="thumb(row)" />{{ text(column, row) }}</span
                  >
                } @else {
                  {{ text(column, row) }}
                }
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
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    th,
    td {
      height: 2.75rem;
      padding: 0 1.25rem 0 0;
      border-bottom: 1px solid var(--color-line);
      text-align: left;
    }
    th {
      height: 2.25rem;
      border-color: var(--color-ink);
      color: var(--color-muted);
    }
    th:last-child,
    td:last-child {
      padding-right: 0;
    }
    tbody tr {
      transition: background-color 0.15s;
    }
    tbody tr:hover {
      background: var(--color-surface);
    }
    th button {
      min-height: 1.75rem;
      padding: 0;
      text-transform: inherit;
      cursor: pointer;
    }
    th button:hover {
      color: var(--color-ink);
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
    .pictured {
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 0.3rem 0;
    }
    @media (width < 40rem) {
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
        padding: 0.9rem 0;
        border-bottom: 1px solid var(--color-line);
      }
      td,
      .numeric {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        height: auto;
        padding: 0.2rem 0;
        border: 0;
        text-align: right;
        overflow-wrap: anywhere;
      }
      td[data-label]::before {
        content: attr(data-label);
        color: var(--color-muted);
        text-align: left;
      }
      .actions {
        justify-content: flex-end;
        padding-top: 0.6rem;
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
