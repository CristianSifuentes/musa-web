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
import { Product, ProductsApi } from '../../api/catalog';
import { Customer, CUSTOMERS_URL } from '../../api/customers';
import { BranchesApi, EmployeesApi } from '../../api/organization';
import { NewOrder, OrdersApi } from '../../api/sales';
import { isOriginal } from '../../core/config';
import { applyFieldErrors, toApiError } from '../../core/http/api-error';
import { thumbOf } from '../../core/photos';
import { ToastService } from '../../core/ui/toasts';
import { Field, InputA11y } from '../../shared/form/field';
import { HasUnsavedChanges } from '../../shared/form/unsaved-changes';
import { chosen, integer, notBlank } from '../../shared/form/validators';
import { formatInteger, formatMoney } from '../../shared/list/format';
import { normalize } from '../../shared/list/list-query';
import { ServerPage } from '../../shared/list/server-list';
import { Thumb } from '../../shared/list/thumb';
import { activeOptions } from '../../shared/master/options';
import { PurchaseAttempt } from './order-rules';

type LineForm = FormGroup<{ productId: FormControl<number>; quantity: FormControl<number | null> }>;

/** Un pedido en una sola página, en el orden en que se piensa: dónde, quién, qué, a dónde y revisar. */
@Component({
  selector: 'app-order-form-page',
  imports: [ReactiveFormsModule, RouterLink, Field, InputA11y, Thumb],
  host: { '(window:beforeunload)': 'warnOnClose($event)' },
  template: `
    <div class="page-head"><h1 class="text-headline" tabindex="-1">Nuevo pedido</h1></div>

    @if (loadError(); as error) {
      <div class="notice error" role="alert">
        <p>{{ error }}</p>
        <button type="button" class="link-cta" (click)="reload()">Reintentar</button>
      </div>
    } @else if (!ready()) {
      <p class="text-muted" role="status">Cargando…</p>
    } @else {
      <form class="order" [formGroup]="form" (ngSubmit)="save()">
        <div class="parts">
          <fieldset class="form">
            <legend>
              <span class="label-caps text-muted" aria-hidden="true">1</span> Tipo de pedido
            </legend>
            <div class="choices">
              <label
                ><input type="radio" formControlName="channel" value="online" /> En línea, con
                envío</label
              >
              <label
                ><input type="radio" formControlName="channel" value="counter" /> De mostrador, en
                una sucursal</label
              >
            </div>
            @if (counter()) {
              <div class="pair">
                <app-field for="branch" label="Sucursal" [control]="form.controls.branchId">
                  <select
                    appInput
                    id="branch"
                    formControlName="branchId"
                    (change)="form.controls.employeeId.setValue(0)"
                  >
                    <option [ngValue]="0" disabled>Elige una sucursal</option>
                    @for (option of branchOptions(); track option.id) {
                      <option [ngValue]="option.id">{{ option.label }}</option>
                    }
                  </select>
                </app-field>
                <app-field
                  for="employee"
                  label="Empleado"
                  [hint]="employeeHint()"
                  [control]="form.controls.employeeId"
                >
                  <select appInput id="employee" formControlName="employeeId">
                    <option [ngValue]="0" disabled>Elige un empleado</option>
                    @for (option of employeeOptions(); track option.id) {
                      <option [ngValue]="option.id">{{ option.label }}</option>
                    }
                  </select>
                </app-field>
              </div>
            }
          </fieldset>

          <fieldset class="form">
            <legend><span class="label-caps text-muted" aria-hidden="true">2</span> Cliente</legend>
            <div class="pair">
              <label class="filter label-caps">
                Buscar cliente
                <input
                  class="input-line control"
                  type="search"
                  maxlength="120"
                  placeholder="Nombre o correo"
                  (input)="searchCustomer($event)"
                />
              </label>
              <app-field
                for="customer"
                label="Cliente"
                [hint]="customerHint()"
                [control]="form.controls.customerId"
              >
                <select appInput id="customer" formControlName="customerId">
                  <option [ngValue]="0" disabled>Elige un cliente</option>
                  @for (customer of customerOptions(); track customer.customerId) {
                    <option [ngValue]="customer.customerId">
                      {{ customer.firstName }} {{ customer.lastName }} · {{ customer.email }}
                    </option>
                  }
                </select>
              </app-field>
            </div>
          </fieldset>

          <fieldset class="form">
            <legend>
              <span class="label-caps text-muted" aria-hidden="true">3</span> Productos
            </legend>
            <div class="pair">
              <label class="filter label-caps">
                Buscar producto
                <input
                  class="input-line control"
                  type="search"
                  placeholder="Nombre o código"
                  [value]="productSearch()"
                  (input)="searchProduct($event)"
                />
              </label>
              <label class="filter label-caps">
                Producto
                <select #picker class="input-line control" id="product" (change)="add(picker)">
                  <option value="">
                    {{ productOptions().length ? 'Elige para añadirlo' : 'Ninguno coincide' }}
                  </option>
                  @for (product of productOptions(); track product.productId) {
                    <option [value]="product.productId" [disabled]="product.stock < 1">
                      {{ product.name }} · {{ money(product.price) }} ·
                      {{ product.stock < 1 ? 'agotado' : 'quedan ' + integer(product.stock) }}
                    </option>
                  }
                </select>
              </label>
            </div>
            @if (linesMissing()) {
              <p class="text-error" role="alert">Añade al menos un producto.</p>
            }
            @for (line of lines.controls; track line; let i = $index) {
              @let product = productOf(line);
              <div class="line" role="group" [attr.aria-label]="product.name">
                <div class="piece">
                  <app-thumb [image]="thumb(product.productCode)" />
                  <span
                    >{{ product.name }}<br /><span class="text-muted"
                      >{{ money(product.price) }} por unidad</span
                    ></span
                  >
                </div>
                <app-field
                  [for]="'quantity-' + product.productId"
                  label="Cantidad"
                  [hint]="stockHint(line, product)"
                  [control]="line.controls.quantity"
                >
                  <input
                    appInput
                    [id]="'quantity-' + product.productId"
                    type="number"
                    min="1"
                    step="1"
                    [formControl]="line.controls.quantity"
                  />
                </app-field>
                <button
                  type="button"
                  class="link-cta"
                  [attr.aria-label]="'Quitar ' + product.name"
                  (click)="remove(i)"
                >
                  Quitar
                </button>
              </div>
            }
          </fieldset>

          <fieldset class="form" formGroupName="delivery">
            <legend>
              <span class="label-caps text-muted" aria-hidden="true">4</span>
              {{ counter() ? 'Envío (opcional)' : 'Envío' }}
            </legend>
            @if (counter()) {
              <label
                ><input type="checkbox" [formControl]="form.controls.ship" /> Enviarlo a una
                dirección</label
              >
            }
            @if (shipping()) {
              <app-field
                for="street"
                label="Calle y número"
                [control]="form.controls.delivery.controls.street"
              >
                <input appInput id="street" formControlName="street" autocomplete="off" />
              </app-field>
              <div class="pair">
                <app-field
                  for="city"
                  label="Ciudad"
                  [control]="form.controls.delivery.controls.city"
                >
                  <input appInput id="city" formControlName="city" autocomplete="off" />
                </app-field>
                <app-field
                  for="country"
                  label="País"
                  [control]="form.controls.delivery.controls.country"
                >
                  <input appInput id="country" formControlName="country" autocomplete="off" />
                </app-field>
              </div>
            }
          </fieldset>
        </div>
        <fieldset class="panel form review">
          <legend>Revisar</legend>
          @if (lines.length) {
            <ul>
              @for (line of lines.controls; track line) {
                @let product = productOf(line);
                @let quantity = line.controls.quantity.value ?? 0;
                <li>
                  <span>{{ integer(quantity) }} × {{ product.name }}</span>
                  <span>{{ money(quantity * product.price) }}</span>
                </li>
              }
            </ul>
          }
          <app-field
            for="notes"
            label="Notas"
            hint="Opcional. No escribas números de tarjeta: Musa los elimina."
            [control]="form.controls.notes"
          >
            <textarea appInput id="notes" rows="2" formControlName="notes"></textarea>
          </app-field>
          <p>
            Total estimado: <strong>{{ money(estimate()) }}</strong> <br /><span class="text-muted"
              >El definitivo lo calcula Musa con el precio del momento.</span
            >
          </p>
          @if (problem()) {
            <p class="notice error" role="alert">{{ problem() }}</p>
          }
          @if (saving()) {
            <p class="text-muted" role="status">Reservando el stock. Puede tardar unos segundos…</p>
          }
          <div class="actions">
            <button class="btn btn-primary" type="submit" [disabled]="saving()">
              {{ saving() ? 'Creando…' : 'Crear pedido' }}
            </button>
            <a class="btn btn-secondary" routerLink="/orders">Cancelar</a>
          </div>
        </fieldset>
      </form>
    }
  `,
  styles: `
    .order {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 22rem;
      align-items: start;
      gap: 3rem clamp(2rem, 6vw, 5rem);
    }
    .parts {
      display: grid;
      gap: 3rem;
    }
    fieldset {
      min-width: 0;
      max-width: none;
    }
    legend {
      float: left; /* dentro del recuadro, no sobre su borde */
      width: 100%;
      font-size: 1.25rem;
    }
    legend span {
      margin-right: 0.5rem;
      vertical-align: 0.15em;
    }
    .review {
      position: sticky;
      top: 10rem;
    }
    .review li {
      display: flex;
      justify-content: space-between;
      gap: 1rem;
      padding: 0.6rem 0;
      border-bottom: 1px solid var(--color-line);
      overflow-wrap: anywhere;
      font-variant-numeric: tabular-nums;
    }
    .review strong {
      font-size: 1.5rem;
      font-weight: 400;
    }
    .choices {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(14rem, 100%), 1fr));
      gap: 0.75rem;
    }
    .choices label {
      position: relative;
      padding: 1rem 1.25rem;
      border: 1px solid var(--field-line);
      transition: border-color 0.2s;
    }
    .choices label:hover,
    .choices label:has(:checked) {
      border-color: var(--color-ink);
    }
    .choices label:has(:checked) {
      box-shadow: inset 0 0 0 1px var(--color-ink);
    }
    .choices label:has(:focus-visible) {
      outline: 1px solid var(--color-ink);
      outline-offset: 3px;
    }
    .choices input {
      position: absolute;
      inset: 0;
      opacity: 0;
      cursor: pointer;
    }
    .actions {
      display: grid;
      gap: 0.75rem;
    }
    .line {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 8rem auto;
      align-items: center;
      gap: 1.5rem;
      padding-top: 1.25rem;
      border-top: 1px solid var(--color-line);
    }
    .piece {
      --thumb: 4.5rem;
      display: flex;
      align-items: center;
      gap: 1.25rem;
      overflow-wrap: anywhere;
    }
    @media (width < 64rem) {
      .order {
        grid-template-columns: minmax(0, 1fr);
      }
      .review {
        position: static;
      }
    }
    @media (width < 40rem) {
      .line {
        grid-template-columns: 1fr auto;
      }
      .piece {
        grid-column: 1 / -1;
      }
    }
  `,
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
