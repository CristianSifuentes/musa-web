import { Component, computed, input, signal } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import { Product } from '../../../../core/models/product';
import { Field, InputA11y } from '../../../../shared/components/field/field';
import { formatMoney } from '../../../../shared/utils/format';
import { money, notEmpty, notNegative } from '../../../../shared/utils/rules';
import { QuickForm } from '../quick-form/quick-form';

interface PriceModel {
  price: number | null;
}

@Component({
  selector: 'app-product-price-form',
  imports: [FormField, Field, InputA11y],
  templateUrl: './product-price-form.html',
  styleUrl: '../quick-form/quick-form.css',
})
export class ProductPriceForm extends QuickForm<PriceModel> {
  readonly change = input.required<(price: number) => Promise<Product>>();
  private readonly model = signal<PriceModel>({ price: null });
  protected readonly form = form(this.model, (p) => {
    notEmpty(p.price);
    notNegative(p.price);
    money(p.price);
  });
  protected readonly current = computed(() => formatMoney(this.product().price));

  protected clear(): void {
    this.form().reset({ price: null });
  }

  protected async send(): Promise<string> {
    const saved = await this.change()(this.model().price!);
    return `${saved.name}: precio cambiado a ${formatMoney(saved.price)}.`;
  }
}
