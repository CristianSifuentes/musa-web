import { httpResource } from '@angular/common/http';
import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  FormArray,
  FormControl,
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { debounceTime, map, startWith, Subject } from 'rxjs';
import { HasUnsavedChanges } from '../../../../core/guards/unsaved-changes';
import { Customer, CUSTOMERS_URL } from '../../../../core/models/customer';
import { Product } from '../../../../core/models/product';
import { BranchesApi } from '../../../../core/services/branches-api';
import { EmployeesApi } from '../../../../core/services/employees-api';
import { ProductsApi } from '../../../../core/services/products-api';
import { ToastService } from '../../../../core/services/toasts';
import { applyFieldErrors, toApiError } from '../../../../core/utils/api-error';
import { isOriginal } from '../../../../core/utils/config';
import { thumbOf } from '../../../../core/utils/photos';
import { Field, InputA11y } from '../../../../shared/components/field/field';
import { Thumb } from '../../../../shared/components/thumb/thumb';
import { formatInteger, formatMoney } from '../../../../shared/utils/format';
import { normalize } from '../../../../shared/utils/list-query';
import { activeOptions } from '../../../../shared/utils/options';
import { ServerPage } from '../../../../shared/utils/server-list';
import { chosen, integer, notBlank } from '../../../../shared/utils/validators';
import { NewOrder } from '../../models/new-order';
import { PurchaseAttempt } from '../../models/order-rules';
import { OrdersApi } from '../../services/orders-api';

type LineForm = FormGroup<{ productId: FormControl<number>; quantity: FormControl<number | null> }>;

/** Un pedido en una sola página, en el orden en que se piensa: dónde, quién, qué, a dónde y revisar. */
@Component({
  selector: 'app-order-form-page',
  imports: [ReactiveFormsModule, RouterLink, Field, InputA11y, Thumb],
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
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly attempt = new PurchaseAttempt();

  protected readonly money = formatMoney;
  protected readonly integer = formatInteger;
  protected readonly thumb = thumbOf;
  protected readonly lines = new FormArray<LineForm>([]);
  protected readonly form = this.fb.group({
    channel: this.fb.control<'online' | 'counter'>('online'),
    branchId: [0, chosen],
    employeeId: [0, chosen],
    customerId: [0, chosen],
    lines: this.lines,
    ship: [false],
    delivery: this.fb.group({
      street: ['', [notBlank, Validators.maxLength(200)]],
      city: ['', [notBlank, Validators.maxLength(60)]],
      country: ['', [notBlank, Validators.maxLength(60)]],
    }),
    notes: ['', Validators.maxLength(1000)],
  });
  /** El formulario como signal: los totales y las opciones dependen de él. */
  private readonly value = toSignal(
    this.form.valueChanges.pipe(
      startWith(null),
      map(() => this.form.getRawValue()),
    ),
    {
      initialValue: this.form.getRawValue(),
    },
  );

  protected readonly saving = signal(false);
  protected readonly problem = signal('');
  protected readonly linesMissing = signal(false);

  protected readonly counter = computed(() => this.value().channel === 'counter');
  protected readonly shipping = computed(() => !this.counter() || this.value().ship);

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
      const id = this.form.controls.customerId.value;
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
    const branch = this.value().branchId;
    const all = this.employees.all.hasValue() ? this.employees.all.value() : [];
    return activeOptions(
      all.filter((e) => e.branchId === branch),
      (e) => e.employeeId,
      (e) => `${e.firstName} ${e.lastName}`,
    );
  });
  protected readonly employeeHint = computed(() =>
    this.value().branchId && !this.employeeOptions().length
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
    const added = new Set(this.value().lines.map((l) => l.productId));
    const text = normalize(this.productSearch().trim());
    return [...this.catalog().values()]
      .filter((p) => p.isActive && !isOriginal('products', p.productId) && !added.has(p.productId))
      .filter((p) => normalize(`${p.name} ${p.productCode}`).includes(text))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  });
  protected readonly estimate = computed(() =>
    this.value().lines.reduce(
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
    this.form.valueChanges.pipe(startWith(null)).subscribe(() => this.enableWhatApplies());
  }

  hasUnsavedChanges(): boolean {
    return this.form.dirty;
  }
  protected warnOnClose(event: BeforeUnloadEvent): void {
    if (this.form.dirty) event.preventDefault();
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
    this.lines.push(
      this.fb.group({
        productId: this.fb.control(productId),
        quantity: new FormControl<number | null>(1, [
          Validators.required,
          integer,
          (c) =>
            typeof c.value === 'number' && c.value < 1
              ? { atLeastOne: 'La cantidad es de 1 o más.' }
              : null,
        ]),
      }),
    );
    this.lines.markAsDirty();
    this.linesMissing.set(false);
    this.productSearch.set(''); // lista para buscar el siguiente
  }
  protected remove(index: number): void {
    this.lines.removeAt(index);
    this.lines.markAsDirty();
  }

  protected productOf(
    line: LineForm,
  ): Pick<Product, 'productId' | 'productCode' | 'name' | 'price' | 'stock'> {
    const productId = line.controls.productId.value;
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
  protected stockHint(line: LineForm, product: Pick<Product, 'stock'>): string {
    this.value();
    return (line.controls.quantity.value ?? 0) > product.stock
      ? `Solo quedan ${formatInteger(product.stock)}`
      : '';
  }

  protected async save(): Promise<void> {
    if (this.saving()) return;
    this.form.markAllAsTouched();
    this.linesMissing.set(!this.lines.length);
    if (this.form.invalid || !this.lines.length) return this.focusFirstError();

    this.saving.set(true);
    this.problem.set('');
    const order = this.order();
    try {
      const created = await this.api.create(order, this.attempt.keyFor(order));
      this.form.markAsPristine();
      this.toasts.success(`Pedido ${created.orderId} creado por ${formatMoney(created.total)}.`);
      await this.router.navigate(['/orders', created.orderId]);
    } catch (error) {
      this.explain(error);
    } finally {
      this.saving.set(false);
    }
  }

  private explain(error: unknown): void {
    const { status, message, fields } = toApiError(error);
    const parts = [message, ...applyFieldErrors(this.form, fields)];
    if (status === 0 || status === 502 || status === 504)
      parts.push('No sabemos si el pedido llegó a crearse. Reintentar es seguro: no se duplicará.');
    if (status === 404) parts.push('Si acabas de darlo de alta, espera unos segundos y reintenta.');
    if (status === 409) this.products.all.reload(); // que se vea el stock de ahora
    this.problem.set(parts.join(' '));
    this.focusFirstError();
  }

  private order(): NewOrder {
    const v = this.form.getRawValue();
    const trim = ({ street, city, country }: typeof v.delivery) => ({
      street: street.trim(),
      city: city.trim(),
      country: country.trim(),
    });
    return {
      customerId: v.customerId,
      branchId: this.counter() ? v.branchId : null,
      employeeId: this.counter() ? v.employeeId : null,
      delivery: this.shipping() ? trim(v.delivery) : null,
      lines: v.lines.map((l) => ({ productId: l.productId, quantity: l.quantity! })),
      notes: v.notes.trim() || null,
    };
  }

  /** Lo que no aplica al tipo de pedido se desactiva: así no se valida ni bloquea. */
  private enableWhatApplies(): void {
    const { branchId, employeeId, delivery, channel, ship } = this.form.controls;
    const counter = channel.value === 'counter';
    const set = (control: FormControl | FormGroup, on: boolean) => {
      if (control.enabled !== on) control[on ? 'enable' : 'disable']({ emitEvent: false });
    };
    set(branchId, counter);
    set(employeeId, counter);
    set(delivery, !counter || ship.value);
  }

  private focusFirstError(): void {
    setTimeout(() => document.querySelector<HTMLElement>('form [aria-invalid="true"]')?.focus());
  }
}
