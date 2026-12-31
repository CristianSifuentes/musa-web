import { Component, inject } from '@angular/core';
import { ToastService } from '../../services/toasts';

@Component({
  selector: 'app-toasts',
  templateUrl: './toasts.html',
  styleUrl: './toasts.css',
})
export class Toasts {
  protected readonly service = inject(ToastService);
}
