import { Component, computed, input } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Product } from '../../../../core/models/product';
import { Field, InputA11y } from '../../../../shared/components/field/field';
import { formatMoney } from '../../../../shared/utils/format';
import { money } from '../../../../shared/utils/validators';
import { QuickForm } from '../quick-form/quick-form';

@Component({
  selector: 'app-product-price-form',
  imports: [ReactiveFormsModule, Field, InputA11y],
  templateUrl: './product-price-form.html',
  styleUrl: '../quick-form/quick-form.css',
})
export class ProductPriceForm extends QuickForm {
  readonly change = input.required<(price: number) => Promise<Product>>();
  protected readonly form = new FormGroup({
    price: new FormControl<number | null>(null, [Validators.required, Validators.min(0), money]),
  });
  protected readonly current = computed(() => formatMoney(this.product().price));

  protected async send(): Promise<string> {
    const saved = await this.change()(this.form.getRawValue().price!);
    return `${saved.name}: precio cambiado a ${formatMoney(saved.price)}.`;
  }
}
