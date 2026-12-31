import { Component, ElementRef, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map, pairwise } from 'rxjs';
import { isLocal, shopUrl } from './core/config';
import { SECTIONS } from './core/navigation';
import { ConfirmDialog } from './core/ui/confirm';
import { ThemeService } from './core/ui/theme';
import { Toasts } from './core/ui/toasts';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ConfirmDialog, Toasts],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly theme = inject(ThemeService);
  /** Fuera de la Mac, solo entra quien tiene el código, y los datos son de prueba (D35 de Musa). */
  protected readonly environment = isLocal(location.hostname)
    ? 'Entorno local, sin autenticación'
    : 'Demostración con datos ficticios: no escribas datos personales reales';
  protected readonly shop = shopUrl(location);
  protected readonly links = SECTIONS.flatMap((section) => [...section.links]);
  private readonly nav = viewChild.required<ElementRef<HTMLElement>>('nav');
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
        setTimeout(() => {
          this.main().nativeElement.querySelector<HTMLElement>('h1')?.focus();
          // En pantallas estrechas el menú se desplaza: que se vea dónde estás.
          this.nav()
            .nativeElement.querySelector('[aria-current]')
            ?.scrollIntoView({ block: 'nearest', inline: 'center' });
        }),
      );
  }

  protected skip(event: Event): void {
    event.preventDefault(); // con <base href="/">, el ancla llevaría al inicio
    this.main().nativeElement.focus();
  }
}
