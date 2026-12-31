import { httpResource } from '@angular/common/http';
import { Component, computed, inject, linkedSignal, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { applyEach, disabled, FieldTree, form, FormField, min } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { debounceTime, Subject } from 'rxjs';
import { HasUnsavedChanges } from '../../../../core/guards/unsaved-changes';
import { Customer, CUSTOMERS_URL } from '../../../../core/models/customer';
import { Product } from '../../../../core/models/product';
import { BranchesApi } from '../../../../core/services/branches-api';
import { EmployeesApi } from '../../../../core/services/employees-api';
import { ProductsApi } from '../../../../core/services/products-api';
import { ToastService } from '../../../../core/services/toasts';
import { ApiError, toApiError } from '../../../../core/utils/api-error';
import { isOriginal } from '../../../../core/utils/config';
import { FormSender } from '../../../../core/utils/form-sender';
import { thumbOf } from '../../../../core/utils/photos';
import { SignalField, SignalInput } from '../../../../shared/components/signal-field/signal-field';
import { Thumb } from '../../../../shared/components/thumb/thumb';
import { formatInteger, formatMoney } from '../../../../shared/utils/format';
import { normalize } from '../../../../shared/utils/list-query';
import { activeOptions } from '../../../../shared/utils/options';
import { ServerPage } from '../../../../shared/utils/server-list';
import { integer, maxChars, notBlank, notEmpty } from '../../../../shared/utils/rules';
import { NewOrder } from '../../models/new-order';
import { PurchaseAttempt } from '../../models/order-rules';
import { OrdersApi } from '../../services/orders-api';

interface LineModel {
  productId: number;
  quantity: number | null;
}
/** Los ids que se eligen en una lista van como texto, que es lo que ella da. Se convierten al enviar. */
interface OrderModel {
  channel: 'online' | 'counter';
  branchId: string;
  employeeId: string;
  customerId: string;
  lines: LineModel[];
  ship: boolean;
  delivery: { street: string; city: string; country: string };
  notes: string;
}

/** Un pedido en una sola página, en el orden en que se piensa: dónde, quién, qué, a dónde y revisar. */
@Component({
  selector: 'app-order-form-page',
  imports: [FormField, RouterLink, SignalField, SignalInput, Thumb],
  host: { '(window:beforeunload)': 'warnOnClose($event)' },
  templateUrl: './order-form-page.html',
  styleUrl: './order-form-page.css',
})
export class OrderFormPage implements HasUnsavedChanges {
  private readonly api = inject(OrdersApi);
  private readonly products = inject(ProductsApi);
  private readonly branches = inject(BranchesApi);
  private readonly employees = inject(EmployeesApi);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);
  private readonly sender = inject(FormSender);
  private readonly attempt = new PurchaseAttempt();

  protected readonly money = formatMoney;
  protected readonly integer = formatInteger;
  protected readonly thumb = thumbOf;
  private readonly model = signal<OrderModel>({
    channel: 'online',
    branchId: '',
    employeeId: '',
    customerId: '',
    lines: [],
    ship: false,
    delivery: { street: '', city: '', country: '' },
    notes: '',
  });
  protected readonly counter = computed(() => this.model().channel === 'counter');
  protected readonly shipping = computed(() => !this.counter() || this.model().ship);

  protected readonly form = form(this.model, (p) => {
    // Lo que no aplica al tipo de pedido se desactiva: así no se valida ni bloquea.
    disabled(p.branchId, { when: () => !this.counter() });
    disabled(p.employeeId, { when: () => !this.counter() });
    disabled(p.delivery, { when: () => !this.shipping() });
    notBlank(p.branchId);
    notBlank(p.employeeId);
    notBlank(p.customerId);
    applyEach(p.lines, (line) => {
      notEmpty(line.quantity);
      integer(line.quantity);
      min(line.quantity, 1, { message: 'La cantidad es de 1 o más.' });
    });
    notBlank(p.delivery.street);
    maxChars(p.delivery.street, 200);
    notBlank(p.delivery.city);
    maxChars(p.delivery.city, 60);
    notBlank(p.delivery.country);
    maxChars(p.delivery.country, 60);
    maxChars(p.notes, 1000);
  });

  protected readonly saving = computed(() => this.form().submitting());
  protected readonly problem = signal('');
  protected readonly linesMissing = signal(false);

  // Cliente: lo busca Musa.
  private readonly typed = new Subject<string>();
  private readonly customerSearch = toSignal(this.typed.pipe(debounceTime(250)), {
    initialValue: '',
  });
  private readonly customers = httpResource<ServerPage<Customer>>(() => ({
    url: CUSTOMERS_URL,
    params: {
      isActive: true,
      pageSize: 20,
      ...(this.customerSearch() ? { search: this.customerSearch() } : {}),
    },
  }));
  /** El elegido no desaparece de la lista aunque se busque otra cosa. */
  protected readonly customerOptions = linkedSignal<Customer[] | undefined, Customer[]>({
    source: () => (this.customers.hasValue() ? this.customers.value().items : undefined),
    computation: (found, previous) => {
      if (!found) return previous?.value ?? [];
      const id = Number(untracked(this.model).customerId);
      const selected = previous?.value.find((c) => c.customerId === id);
      return selected && !found.some((c) => c.customerId === id) ? [selected, ...found] : found;
    },
  });
  protected readonly customerHint = computed(() => {
    if (this.customers.error()) return 'No se pudo buscar. Escribe de nuevo para reintentar.';
    if (!this.customers.hasValue()) return 'Buscando…';
    const { total, items } = this.customers.value();
    if (!total) return 'Ningún cliente activo coincide.';
    return total > items.length
      ? `Se ven ${items.length} de ${formatInteger(total)}: busca para acotar.`
      : '';
  });

  // Sucursal y empleado.
  protected readonly branchOptions = computed(() =>
    activeOptions(
      this.branches.all.hasValue() ? this.branches.all.value() : [],
      (b) => b.branchId,
      (b) => b.name,
    ),
  );
  protected readonly employeeOptions = computed(() => {
    const branch = Number(this.model().branchId);
    const all = this.employees.all.hasValue() ? this.employees.all.value() : [];
    return activeOptions(
      all.filter((e) => e.branchId === branch),
      (e) => e.employeeId,
      (e) => `${e.firstName} ${e.lastName}`,
    );
  });
  protected readonly employeeHint = computed(() =>
    this.model().branchId && !this.employeeOptions().length
      ? 'Esta sucursal no tiene empleados activos.'
      : '',
  );

  // Productos: D29, los originales de SQLDeep no se venden desde aquí, porque vender cambia su stock.
  protected readonly productSearch = signal('');
  private readonly catalog = computed(() => {
    const all = this.products.all.hasValue() ? this.products.all.value() : [];
    return new Map(all.map((p) => [p.productId, p]));
  });
  protected readonly productOptions = computed(() => {
    const added = new Set(this.model().lines.map((l) => l.productId));
    const text = normalize(this.productSearch().trim());
    return [...this.catalog().values()]
      .filter((p) => p.isActive && !isOriginal('products', p.productId) && !added.has(p.productId))
      .filter((p) => normalize(`${p.name} ${p.productCode}`).includes(text))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  });
  protected readonly estimate = computed(() =>
    this.model().lines.reduce(
      (sum, l) => sum + (l.quantity ?? 0) * (this.catalog().get(l.productId)?.price ?? 0),
      0,
    ),
  );

  protected readonly ready = computed(
    () =>
      this.products.all.hasValue() && this.branches.all.hasValue() && this.employees.all.hasValue(),
  );
  protected readonly loadError = computed(() => {
    const error =
      this.products.all.error() ?? this.branches.all.error() ?? this.employees.all.error();
    return error ? toApiError(error).message : '';
  });

  constructor() {
    this.reload();
  }

  hasUnsavedChanges(): boolean {
    return this.form().dirty();
  }
  protected warnOnClose(event: BeforeUnloadEvent): void {
    if (this.form().dirty()) event.preventDefault();
  }

  protected reload(): void {
    this.products.all.reload();
    this.branches.all.reload();
    this.employees.all.reload();
  }

  protected searchCustomer(event: Event): void {
    this.typed.next((event.target as HTMLInputElement).value.trim());
  }
  protected searchProduct(event: Event): void {
    this.productSearch.set((event.target as HTMLInputElement).value);
  }

  protected add(picker: HTMLSelectElement): void {
    const productId = Number(picker.value);
    picker.value = '';
    if (!productId) return;
    this.changeLines((lines) => [...lines, { productId, quantity: 1 }]);
    this.linesMissing.set(false);
    this.productSearch.set(''); // lista para buscar el siguiente
  }
  protected remove(index: number): void {
    this.changeLines((lines) => lines.filter((_, i) => i !== index));
  }
  /** Añadir o quitar no pasa por un campo: hay que decir que es un cambio, para avisar al salir. */
  private changeLines(change: (lines: LineModel[]) => LineModel[]): void {
    this.form.lines().value.update(change);
    this.form.lines().markAsDirty();
  }

  protected changedBranch(): void {
    this.form.employeeId().value.set('');
  }

  protected productOf(
    line: FieldTree<LineModel>,
  ): Pick<Product, 'productId' | 'productCode' | 'name' | 'price' | 'stock'> {
    const productId = line.productId().value();
    return (
      this.catalog().get(productId) ?? {
        productId,
        productCode: '',
        name: `#${productId}`,
        price: 0,
        stock: 0,
      }
    );
  }

  /** Avisa, no impide: el stock que se ve puede haber cambiado, y lo decide Musa. */
  protected stockHint(line: FieldTree<LineModel>, product: Pick<Product, 'stock'>): string {
    return (line.quantity().value() ?? 0) > product.stock
      ? `Solo quedan ${formatInteger(product.stock)}`
      : '';
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault(); // el envío es de la aplicación, no del navegador
    if (this.saving()) return;
    const empty = !this.model().lines.length;
    this.linesMissing.set(empty);
    if (empty) {
      this.sender.ready(this.form); // que se vea también lo demás que falta
      return;
    }

    this.problem.set('');
    const order = this.order();
    const sent = await this.sender.send(this.form, () =>
      this.api.create(order, this.attempt.keyFor(order)),
    );
    if (!sent.ok) {
      if (sent.error) this.explain(sent.error, sent.orphans);
      return;
    }
    this.form().reset(); // ya no hay cambios que perder
    this.toasts.success(
      `Pedido ${sent.value.orderId} creado por ${formatMoney(sent.value.total)}.`,
    );
    await this.router.navigate(['/orders', sent.value.orderId]);
  }

  private explain({ status, message }: ApiError, orphans: string[]): void {
    const parts = [message, ...orphans];
    if (status === 0 || status === 502 || status === 504)
      parts.push('No sabemos si el pedido llegó a crearse. Reintentar es seguro: no se duplicará.');
    if (status === 404) parts.push('Si acabas de darlo de alta, espera unos segundos y reintenta.');
    if (status === 409) this.products.all.reload(); // que se vea el stock de ahora
    this.problem.set(parts.join(' '));
  }

  private order(): NewOrder {
    const v = this.model();
    const trim = ({ street, city, country }: typeof v.delivery) => ({
      street: street.trim(),
      city: city.trim(),
      country: country.trim(),
    });
    return {
      customerId: Number(v.customerId),
      branchId: this.counter() ? Number(v.branchId) : null,
      employeeId: this.counter() ? Number(v.employeeId) : null,
      delivery: this.shipping() ? trim(v.delivery) : null,
      lines: v.lines.map((l) => ({ productId: l.productId, quantity: l.quantity! })),
      notes: v.notes.trim() || null,
    };
  }
}
