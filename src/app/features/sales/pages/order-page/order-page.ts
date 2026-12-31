import { httpResource } from '@angular/common/http';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { HasUnsavedChanges } from '../../../../core/guards/unsaved-changes';
import { Order, ORDERS_URL } from '../../../../core/models/order';
import { BranchesApi } from '../../../../core/services/branches-api';
import { ConfirmRequest, ConfirmService } from '../../../../core/services/confirm';
import { CustomerNames } from '../../../../core/services/customer-names';
import { EmployeesApi } from '../../../../core/services/employees-api';
import { ProductsApi } from '../../../../core/services/products-api';
import { ToastService } from '../../../../core/services/toasts';
import { toApiError } from '../../../../core/utils/api-error';
import { FormSender } from '../../../../core/utils/form-sender';
import { thumbOf } from '../../../../core/utils/photos';
import { SignalField, SignalInput } from '../../../../shared/components/signal-field/signal-field';
import { StatusMark } from '../../../../shared/components/status-mark/status-mark';
import { Thumb } from '../../../../shared/components/thumb/thumb';
import { formatInteger, formatMoment, formatMoney } from '../../../../shared/utils/format';
import { nameLookup } from '../../../../shared/utils/options';
import { maxChars, notBlank } from '../../../../shared/utils/rules';
import {
  actionsFor,
  OrderAction,
  STATUS_LABEL,
  STATUS_MARK,
  stepsOf,
} from '../../models/order-rules';
import { OrdersApi } from '../../services/orders-api';

@Component({
  selector: 'app-order-page',
  imports: [FormField, RouterLink, SignalField, SignalInput, StatusMark, Thumb],
  templateUrl: './order-page.html',
  styleUrl: './order-page.css',
})
export class OrderPage implements HasUnsavedChanges {
  private readonly api = inject(OrdersApi);
  private readonly products = inject(ProductsApi);
  private readonly branches = inject(BranchesApi);
  private readonly employees = inject(EmployeesApi);
  private readonly confirm = inject(ConfirmService);
  private readonly toasts = inject(ToastService);
  private readonly sender = inject(FormSender);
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
  private readonly tracking = signal({ trackingNumber: '' });
  protected readonly dispatchForm = form(this.tracking, (p) => {
    notBlank(p.trackingNumber);
    maxChars(p.trackingNumber, 50);
  });
  private readonly cancellation = signal({ reason: '' });
  protected readonly cancelForm = form(this.cancellation, (p) => maxChars(p.reason, 500));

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
      (this.can('dispatch') && this.dispatchForm().dirty()) ||
      (this.can('cancel') && this.cancelForm().dirty())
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

  protected dispatch(event: Event, order: Order): Promise<void> {
    event.preventDefault(); // el envío es de la aplicación, no del navegador
    if (!this.sender.ready(this.dispatchForm)) return Promise.resolve();
    const tracking = this.tracking().trackingNumber.trim();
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

  protected cancel(event: Event, order: Order): Promise<void> {
    event.preventDefault();
    if (!this.sender.ready(this.cancelForm)) return Promise.resolve();
    const reason = this.cancellation().reason.trim() || null;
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
      this.dispatchForm().reset({ trackingNumber: '' });
      this.cancelForm().reset({ reason: '' });
      this.toasts.success(`Pedido ${order.orderId}: ${done}.`);
    } catch (error) {
      this.problem.set(toApiError(error).message);
      this.resource.reload(); // otra persona pudo cambiarlo: que se vea su estado real
    } finally {
      this.busy.set(false);
    }
  }
}
