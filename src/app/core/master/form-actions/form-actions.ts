import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Noun } from '../../../shared/utils/noun';

@Component({
  selector: 'app-form-actions',
  imports: [RouterLink],
  templateUrl: './form-actions.html',
  styleUrl: './form-actions.css',
})
export class FormActions {
  readonly noun = input.required<Noun>();
  readonly path = input.required<string>();
  readonly saving = input.required<boolean>();
  readonly problem = input.required<string>();
}
