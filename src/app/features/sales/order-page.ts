import { httpResource } from '@angular/common/http';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ProductsApi } from '../../api/catalog';
import { CustomerNames } from '../../api/customers';
import { BranchesApi, EmployeesApi } from '../../api/organization';
import { Order, ORDERS_URL, OrdersApi } from '../../api/sales';
import { toApiError } from '../../core/http/api-error';
import { ConfirmRequest, ConfirmService } from '../../core/ui/confirm';
import { ToastService } from '../../core/ui/toasts';
import { Field, InputA11y } from '../../shared/form/field';
import { HasUnsavedChanges } from '../../shared/form/unsaved-changes';
import { notBlank } from '../../shared/form/validators';
import { formatInteger, formatMoment, formatMoney } from '../../shared/list/format';
import { nameLookup } from '../../shared/master/options';
import { actionsFor, OrderAction, STATUS_LABEL } from './order-rules';

@Component({
  selector: 'app-order-page',
  imports: [ReactiveFormsModule, RouterLink, Field, InputA11y],
  template: `
    <div class="page-head">
      <h1 tabindex="-1">Pedido {{ id() }}</h1>
      <button type="button" class="btn" (click)="resource.reload()">Actualizar</button>
    </div>

    @if (missing()) {
      <p class="notice">
        Ventas no tiene el pedido {{ id() }}. Los 200 pedidos históricos de SQLDeep solo están en
        Reportes.
        <a routerLink="/orders">Volver a pedidos</a>
      </p>
    } @else if (resource.error(); as error) {
      <p class="notice error" role="alert">{{ message(error) }}</p>
    } @else if (order(); as order) {
      <div class="layout">
        <section class="panel" aria-label="Datos del pedido">
          <dl>
            <div>
              <dt>Estado</dt>
              <dd>
                <strong>{{ label(order) }}</strong>
              </dd>
            </div>
            @if (order.reason) {
              <div>
                <dt>Motivo</dt>
                <dd>{{ order.reason }}</dd>
              </div>
            }
            <div>
              <dt>Fecha</dt>
              <dd>{{ moment(order.orderDate) }}</dd>
            </div>
            <div>
              <dt>Cliente</dt>
              <dd>{{ customers.name(order.customerId) }}</dd>
            </div>
            @if (order.branchId !== null) {
              <div>
                <dt>Sucursal</dt>
                <dd>{{ branch()(order.branchId) }}</dd>
              </div>
              <div>
                <dt>Empleado</dt>
                <dd>{{ employee()(order.employeeId!) }}</dd>
              </div>
            }
            @if (order.delivery; as to) {
              <div>
                <dt>Envío</dt>
                <dd>{{ to.street }}, {{ to.city }}, {{ to.country }}</dd>
              </div>
            }
            @if (order.trackingNumber) {
              <div>
                <dt>Guía</dt>
                <dd>{{ order.trackingNumber }}</dd>
              </div>
            }
            @if (order.notes) {
              <div>
                <dt>Notas</dt>
                <dd>{{ order.notes }}</dd>
              </div>
            }
          </dl>
          <div class="scroll">
            <table>
              <caption class="visually-hidden">
                Productos del pedido
              </caption>
              <thead>
                <tr>
                  <th scope="col">Producto</th>
                  <th scope="col">Cantidad</th>
                  <th scope="col">Precio</th>
                  <th scope="col">Importe</th>
                </tr>
              </thead>
              <tbody>
                @for (line of order.lines; track line.orderLineId) {
                  <tr>
                    <td>{{ product()(line.productId) }}</td>
                    <td>{{ integer(line.quantity) }}</td>
                    <td>{{ money(line.unitPrice) }}</td>
                    <td>{{ money(line.quantity * line.unitPrice) }}</td>
                  </tr>
                }
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row" colspan="3">Total</th>
                  <td>
                    <strong>{{ money(order.total) }}</strong>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        <section class="side" aria-label="Acciones">
          @if (problem()) {
            <p class="notice error" role="alert">{{ problem() }}</p>
          }
          @if (!actions().length) {
            <p class="muted">Este pedido ya terminó: no admite cambios.</p>
          }
          @if (can('pay')) {
            <button type="button" class="btn primary" [disabled]="busy()" (click)="pay(order)">
              Marcar como pagado
            </button>
          }
          @if (can('dispatch')) {
            <form class="panel form" [formGroup]="dispatchForm" (ngSubmit)="dispatch(order)">
              <app-field
                for="tracking"
                label="Número de guía"
                [control]="dispatchForm.controls.trackingNumber"
              >
                <input appInput id="tracking" formControlName="trackingNumber" autocomplete="off" />
              </app-field>
              <div>
                <button type="submit" class="btn primary" [disabled]="busy()">Despachar</button>
              </div>
            </form>
          }
          @if (can('complete')) {
            <button type="button" class="btn primary" [disabled]="busy()" (click)="complete(order)">
              Marcar como completado
            </button>
          }
          @if (can('cancel')) {
            <form class="panel form" [formGroup]="cancelForm" (ngSubmit)="cancel(order)">
              <app-field
                for="reason"
                label="Motivo de la cancelación"
                hint="Opcional"
                [control]="cancelForm.controls.reason"
              >
                <input appInput id="reason" formControlName="reason" autocomplete="off" />
              </app-field>
              <div>
                <button type="submit" class="btn danger" [disabled]="busy()">
                  Cancelar pedido
                </button>
              </div>
            </form>
          }
          <a routerLink="/orders">Volver a pedidos</a>
        </section>
      </div>
    } @else {
      <p class="muted" role="status">Cargando el pedido…</p>
    }
  `,
  styles: `
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 20rem);
      align-items: start;
      gap: 1.25rem;
    }
    .side {
      display: grid;
      gap: 1rem;
    }
    dl {
      margin: 0 0 1.25rem;
    }
    dl div {
      display: grid;
      grid-template-columns: 6.5rem minmax(0, 1fr);
      padding: 0.3rem 0;
    }
    dt {
      color: var(--muted);
    }
    dd {
      margin: 0;
      overflow-wrap: anywhere;
    }
    .scroll {
      overflow-x: auto;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-variant-numeric: tabular-nums;
    }
    th,
    td {
      padding: 0.45rem 0.5rem;
      border-top: 1px solid var(--line);
      text-align: right;
    }
    th:first-child,
    td:first-child {
      padding-left: 0;
      text-align: left;
      overflow-wrap: anywhere;
    }
    thead th {
      border-top: 0;
      color: var(--muted);
      font-size: 0.8125rem;
    }
    @media (max-width: 52rem) {
      .layout {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `,
})
export class OrderPage implements HasUnsavedChanges {
  private readonly api = inject(OrdersApi);
  private readonly products = inject(ProductsApi);
  private readonly branches = inject(BranchesApi);
  private readonly employees = inject(EmployeesApi);
  private readonly confirm = inject(ConfirmService);
  private readonly toasts = inject(ToastService);
  protected readonly customers = inject(CustomerNames);

  readonly id = input.required<string>();
  protected readonly resource = httpResource<Order>(
    () => `${ORDERS_URL}/${encodeURIComponent(this.id())}`,
  );
  protected readonly order = computed(() =>
    this.resource.hasValue() ? this.resource.value() : undefined,
  );
  protected readonly missing = computed(
    () => !!this.resource.error() && toApiError(this.resource.error()).status === 404,
  );
  protected readonly actions = computed(() =>
    this.order() ? actionsFor(this.order()!.status) : [],
  );

  protected readonly busy = signal(false);
  protected readonly problem = signal('');
  protected readonly dispatchForm = new FormGroup({
    trackingNumber: new FormControl('', {
      nonNullable: true,
      validators: [notBlank, Validators.maxLength(50)],
    }),
  });
  protected readonly cancelForm = new FormGroup({
    reason: new FormControl('', { nonNullable: true, validators: Validators.maxLength(500) }),
  });

  protected readonly money = formatMoney;
  protected readonly integer = formatInteger;
  protected readonly moment = formatMoment;
  protected readonly label = (order: Order) => STATUS_LABEL[order.status] ?? order.status;
  protected readonly message = (error: unknown) => toApiError(error).message;
  protected readonly product = computed(() =>
    nameLookup(
      this.products.all.hasValue() ? this.products.all.value() : [],
      (p) => p.productId,
      (p) => p.name,
    ),
  );
  protected readonly branch = computed(() =>
    nameLookup(
      this.branches.all.hasValue() ? this.branches.all.value() : [],
      (b) => b.branchId,
      (b) => b.name,
    ),
  );
  protected readonly employee = computed(() =>
    nameLookup(
      this.employees.all.hasValue() ? this.employees.all.value() : [],
      (e) => e.employeeId,
      (e) => `${e.firstName} ${e.lastName}`,
    ),
  );

  constructor() {
    effect(() => {
      const order = this.order();
      if (order) this.customers.load([order.customerId]);
    });
  }

  hasUnsavedChanges(): boolean {
    return (
      (this.can('dispatch') && this.dispatchForm.dirty) ||
      (this.can('cancel') && this.cancelForm.dirty)
    );
  }

  protected can(action: OrderAction): boolean {
    return this.actions().includes(action);
  }

  protected pay(order: Order): Promise<void> {
    return this.change('pagado', () => this.api.pay(order.orderId), {
      title: `¿Marcar el pedido ${order.orderId} como pagado?`,
      body: `Total: ${formatMoney(order.total)}. Musa no cobra: solo anota que está pagado.`,
      confirm: 'Marcar como pagado',
    });
  }

  protected dispatch(order: Order): Promise<void> {
    this.dispatchForm.markAllAsTouched();
    if (this.dispatchForm.invalid) return Promise.resolve();
    const tracking = this.dispatchForm.getRawValue().trackingNumber.trim();
    return this.change('despachado', () => this.api.dispatch(order.orderId, tracking), {
      title: `¿Despachar el pedido ${order.orderId}?`,
      body: `Saldrá con la guía ${tracking}. Después ya no se puede cancelar.`,
      confirm: 'Despachar',
    });
  }

  protected complete(order: Order): Promise<void> {
    return this.change('completado', () => this.api.complete(order.orderId), {
      title: `¿Marcar el pedido ${order.orderId} como completado?`,
      body: 'Es el final del pedido: no admite más cambios.',
      confirm: 'Marcar como completado',
    });
  }

  protected cancel(order: Order): Promise<void> {
    this.cancelForm.markAllAsTouched();
    if (this.cancelForm.invalid) return Promise.resolve();
    const reason = this.cancelForm.getRawValue().reason.trim() || null;
    return this.change('cancelado', () => this.api.cancel(order.orderId, reason), {
      title: `¿Cancelar el pedido ${order.orderId}?`,
      body: 'No se puede deshacer. El stock vuelve a estar disponible en unos segundos.',
      confirm: 'Cancelar pedido',
      cancel: 'No cancelar',
      danger: true,
    });
  }

  private async change(
    done: string,
    send: () => Promise<Order>,
    question: ConfirmRequest,
  ): Promise<void> {
    if (this.busy() || !(await this.confirm.ask(question))) return;
    this.busy.set(true);
    this.problem.set('');
    try {
      const order = await send();
      this.resource.set(order);
      this.dispatchForm.reset();
      this.cancelForm.reset();
      this.toasts.success(`Pedido ${order.orderId}: ${done}.`);
    } catch (error) {
      this.problem.set(toApiError(error).message);
      this.resource.reload(); // otra persona pudo cambiarlo: que se vea su estado real
    } finally {
      this.busy.set(false);
    }
  }
}
