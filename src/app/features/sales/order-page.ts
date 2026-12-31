import { httpResource } from '@angular/common/http';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ProductsApi } from '../../api/catalog';
import { CustomerNames } from '../../api/customers';
import { BranchesApi, EmployeesApi } from '../../api/organization';
import { Order, ORDERS_URL, OrdersApi } from '../../api/sales';
import { thumbOf } from '../../core/photos';
import { toApiError } from '../../core/http/api-error';
import { ConfirmRequest, ConfirmService } from '../../core/ui/confirm';
import { ToastService } from '../../core/ui/toasts';
import { Field, InputA11y } from '../../shared/form/field';
import { HasUnsavedChanges } from '../../shared/form/unsaved-changes';
import { notBlank } from '../../shared/form/validators';
import { formatInteger, formatMoment, formatMoney } from '../../shared/list/format';
import { StatusMark } from '../../shared/list/status-mark';
import { Thumb } from '../../shared/list/thumb';
import { nameLookup } from '../../shared/master/options';
import { actionsFor, OrderAction, STATUS_LABEL, STATUS_MARK, stepsOf } from './order-rules';

@Component({
  selector: 'app-order-page',
  imports: [ReactiveFormsModule, RouterLink, Field, InputA11y, StatusMark, Thumb],
  template: `
    <div class="page-head">
      <div>
        <a class="link-cta" routerLink="/orders">Volver a pedidos</a>
        <h1 class="text-headline mt-3" tabindex="-1">Pedido {{ id() }}</h1>
      </div>
      <button type="button" class="link-cta" (click)="resource.reload()">Actualizar</button>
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
        <section aria-label="Datos del pedido">
          @if (steps().length) {
            <ol class="steps" aria-label="Avance">
              @for (step of steps(); track step.label) {
                <li [class]="step.state" [attr.aria-current]="step.state === 'now' ? 'step' : null">
                  <span class="label-caps" [class.text-muted]="step.state === 'pending'">{{
                    step.label
                  }}</span>
                  <span class="text-muted">{{ STEP_TEXT[step.state] }}</span>
                </li>
              }
            </ol>
          } @else {
            <p class="notice stopped">
              <app-status-mark [mark]="mark(order)" [label]="label(order)" />
            </p>
          }
          <dl>
            @if (order.reason) {
              <div>
                <dt class="label-caps text-muted">Motivo</dt>
                <dd>{{ order.reason }}</dd>
              </div>
            }
            <div>
              <dt class="label-caps text-muted">Fecha</dt>
              <dd>{{ moment(order.orderDate) }}</dd>
            </div>
            <div>
              <dt class="label-caps text-muted">Cliente</dt>
              <dd>{{ customers.name(order.customerId) }}</dd>
            </div>
            @if (order.branchId !== null) {
              <div>
                <dt class="label-caps text-muted">Sucursal</dt>
                <dd>{{ branch()(order.branchId) }}</dd>
              </div>
              <div>
                <dt class="label-caps text-muted">Empleado</dt>
                <dd>{{ employee()(order.employeeId!) }}</dd>
              </div>
            }
            @if (order.delivery; as to) {
              <div>
                <dt class="label-caps text-muted">Envío</dt>
                <dd>{{ to.street }}, {{ to.city }}, {{ to.country }}</dd>
              </div>
            }
            @if (order.trackingNumber) {
              <div>
                <dt class="label-caps text-muted">Guía</dt>
                <dd>{{ order.trackingNumber }}</dd>
              </div>
            }
            @if (order.notes) {
              <div>
                <dt class="label-caps text-muted">Notas</dt>
                <dd>{{ order.notes }}</dd>
              </div>
            }
          </dl>
          <div class="scroll">
            <table>
              <caption class="sr-only">
                Productos del pedido
              </caption>
              <thead>
                <tr>
                  <th class="label-caps" scope="col">Producto</th>
                  <th class="label-caps" scope="col">Cantidad</th>
                  <th class="label-caps" scope="col">Precio</th>
                  <th class="label-caps" scope="col">Importe</th>
                </tr>
              </thead>
              <tbody>
                @for (line of order.lines; track line.orderLineId) {
                  <tr>
                    <td>
                      <span class="piece">
                        @if (code(line.productId); as code) {
                          <app-thumb [image]="thumb(code)" />
                        }
                        {{ product()(line.productId) }}
                      </span>
                    </td>
                    <td>{{ integer(line.quantity) }}</td>
                    <td>{{ money(line.unitPrice) }}</td>
                    <td>{{ money(line.quantity * line.unitPrice) }}</td>
                  </tr>
                }
              </tbody>
              <tfoot>
                <tr>
                  <th class="label-caps" scope="row" colspan="3">Total</th>
                  <td>
                    <strong>{{ money(order.total) }}</strong>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        <section class="side panel" aria-label="Acciones">
          @if (problem()) {
            <p class="notice error" role="alert">{{ problem() }}</p>
          }
          @if (!actions().length) {
            <p>Este pedido ya terminó: no admite cambios.</p>
          }
          @if (can('pay')) {
            <button type="button" class="btn btn-primary" [disabled]="busy()" (click)="pay(order)">
              Marcar como pagado
            </button>
          }
          @if (can('dispatch')) {
            <form class="form" [formGroup]="dispatchForm" (ngSubmit)="dispatch(order)">
              <app-field
                for="tracking"
                label="Número de guía"
                [control]="dispatchForm.controls.trackingNumber"
              >
                <input appInput id="tracking" formControlName="trackingNumber" autocomplete="off" />
              </app-field>
              <div>
                <button type="submit" class="btn btn-primary" [disabled]="busy()">Despachar</button>
              </div>
            </form>
          }
          @if (can('complete')) {
            <button
              type="button"
              class="btn btn-primary"
              [disabled]="busy()"
              (click)="complete(order)"
            >
              Marcar como completado
            </button>
          }
          @if (can('cancel')) {
            <form class="form" [formGroup]="cancelForm" (ngSubmit)="cancel(order)">
              <app-field
                for="reason"
                label="Motivo de la cancelación"
                hint="Opcional"
                [control]="cancelForm.controls.reason"
              >
                <input appInput id="reason" formControlName="reason" autocomplete="off" />
              </app-field>
              <div>
                <button type="submit" class="btn btn-danger" [disabled]="busy()">
                  Cancelar pedido
                </button>
              </div>
            </form>
          }
        </section>
      </div>
    } @else {
      <p class="text-muted" role="status">Cargando el pedido…</p>
    }
  `,
  styles: `
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 22rem;
      align-items: start;
      gap: 3rem clamp(2rem, 6vw, 5rem);
      padding-top: 1rem;
    }
    .side {
      position: sticky;
      top: 10rem;
      display: grid;
      gap: 1.75rem;
    }
    .side > form ~ form,
    .side > button ~ form {
      padding-top: 1.75rem;
      border-top: 1px solid var(--color-line);
    }
    .side .btn {
      width: 100%;
    }
    .steps {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      margin-bottom: 2.5rem;
    }
    .steps li {
      position: relative;
      display: grid;
      gap: 0.2rem;
      padding-top: 1.75rem;
    }
    .steps li::before {
      content: '';
      position: absolute;
      z-index: 1;
      top: 0;
      left: 0;
      width: 0.95rem;
      height: 0.95rem;
      border: 1px solid var(--color-ink);
      border-radius: 50%;
      background: var(--color-canvas);
    }
    .steps .done::before,
    .steps .now::before {
      background: var(--color-ink);
    }
    .steps li:not(:last-child)::after {
      content: '';
      position: absolute;
      top: 0.45rem;
      right: 0;
      left: 0;
      height: 1px;
      background: var(--color-line);
    }
    .steps li.done::after {
      background: var(--color-ink);
    }
    .steps li.now:not(:last-child)::after {
      background: linear-gradient(90deg, var(--color-ink) 50%, var(--color-line) 50%);
    }
    .stopped {
      margin-bottom: 2rem;
    }
    dl {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(12rem, 100%), 1fr));
      gap: 1.5rem 2rem;
      margin-bottom: 2.5rem;
    }
    dd {
      margin-top: 0.3rem;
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
      padding: 0.9rem 0 0.9rem 1rem;
      border-bottom: 1px solid var(--color-line);
      text-align: right;
    }
    th:first-child,
    td:first-child {
      padding-left: 0;
      text-align: left;
      overflow-wrap: anywhere;
    }
    thead th {
      padding-block: 0.6rem;
      border-color: var(--color-ink);
      color: var(--color-muted);
    }
    tfoot th,
    tfoot td {
      border: 0;
    }
    tfoot strong {
      font-size: 1.5rem;
      font-weight: 400;
    }
    .piece {
      --thumb: 4.5rem;
      display: flex;
      align-items: center;
      gap: 1.25rem;
    }
    @media (width < 64rem) {
      .layout {
        grid-template-columns: minmax(0, 1fr);
      }
      .side {
        position: static;
      }
    }
    @media (width < 40rem) {
      .steps .label-caps {
        font-size: 0.5625rem;
        letter-spacing: 0.04em;
      }
      .piece {
        --thumb: 2.5rem;
        gap: 0.75rem;
      }
      th,
      td {
        padding-left: 0.5rem;
      }
      th.label-caps {
        letter-spacing: 0.02em;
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
  protected readonly mark = (order: Order) => STATUS_MARK[order.status] ?? 'empty';
  protected readonly steps = computed(() => (this.order() ? stepsOf(this.order()!.status) : []));
  protected readonly STEP_TEXT = { done: 'Hecho', now: 'Ahora', pending: 'Pendiente' } as const;
  protected readonly thumb = thumbOf;
  private readonly codes = computed(
    () =>
      new Map(
        (this.products.all.hasValue() ? this.products.all.value() : []).map((p) => [
          p.productId,
          p.productCode,
        ]),
      ),
  );
  protected readonly code = (productId: number) => this.codes().get(productId);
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
