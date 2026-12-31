import { Component, ElementRef, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map, pairwise } from 'rxjs';
import { ConfirmDialog } from './core/layout/confirm-dialog/confirm-dialog';
import { Header } from './core/layout/header/header';
import { Toasts } from './core/layout/toasts/toasts';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Header, ConfirmDialog, Toasts],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');

  constructor() {
    // Al cambiar de página el foco va a su título, como en una carga normal. Filtrar una lista no lo mueve.
    inject(Router)
      .events.pipe(
        filter((e) => e instanceof NavigationEnd),
        map((e) => e.urlAfterRedirects.split('?')[0]),
        pairwise(),
        filter(([before, after]) => before !== after),
        takeUntilDestroyed(),
      )
      .subscribe(() =>
        setTimeout(() => this.main().nativeElement.querySelector<HTMLElement>('h1')?.focus()),
      );
  }

  protected skip(event: Event): void {
    event.preventDefault(); // con <base href="/">, el ancla llevaría al inicio
    this.main().nativeElement.focus();
  }
}
