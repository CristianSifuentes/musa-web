import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { agree, Noun } from '../../../shared/utils/noun';
import { toApiError } from '../../utils/api-error';
import { isOriginal, MasterTable } from '../../utils/config';

/** Lo que rodea al formulario: título, carga, error, registro inexistente y solo lectura. El `<form>` va dentro. */
@Component({
  selector: 'app-form-shell',
  imports: [RouterLink],
  templateUrl: './form-shell.html',
})
export class FormShell {
  readonly noun = input.required<Noun>();
  readonly table = input.required<MasterTable>();
  readonly path = input.required<string>();
  readonly id = input.required<number | null>();
  readonly ready = input.required<boolean>();
  readonly missing = input(false);
  readonly name = input('');
  readonly error = input<unknown>();
  readonly retry = output<void>();

  protected readonly readOnly = computed(() => {
    const id = this.id();
    return id !== null && isOriginal(this.table(), id);
  });
  protected readonly message = computed(() => toApiError(this.error()).message);
  protected readonly article = computed(() => (this.noun().feminine ? 'la' : 'el'));
  protected readonly agree = (word: string) => agree(this.noun(), word);
}
