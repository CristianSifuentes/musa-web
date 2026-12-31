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
  template: `
    <a class="skip" href="#main" (click)="skip($event)">Saltar al contenido</a>
    <p
      class="label-caps bg-ink px-4 py-2 text-center text-canvas dark:border-b dark:border-line dark:bg-surface dark:text-ink"
    >
      {{ environment }}
    </p>
    <header class="sticky top-0 z-10 border-b border-line bg-canvas">
      <div class="page-container grid grid-cols-[1fr_auto_1fr] items-center gap-4 py-3.5">
        <div>
          @if (shop) {
            <a class="link-cta max-sm:hidden" [href]="shop" target="_blank" rel="noopener"
              >Ver la tienda<span class="sr-only"> (se abre en otra pestaña)</span
              ><span aria-hidden="true"> ↗</span></a
            >
          }
        </div>
        <a
          class="text-2xl font-light tracking-[0.08em] uppercase select-none md:text-4xl"
          routerLink="/"
          aria-label="Musa, inicio del panel"
          >Musa</a
        >
        <div class="flex items-center justify-end gap-6">
          <span class="label-caps text-muted max-sm:hidden" aria-hidden="true">Panel</span>
          <button
            type="button"
            class="cursor-pointer p-1 transition-colors hover:text-muted"
            aria-label="Tema oscuro"
            [attr.aria-pressed]="theme.theme() === 'dark'"
            (click)="theme.toggle()"
          >
            <svg
              class="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              @if (theme.theme() === 'dark') {
                <circle cx="12" cy="12" r="4" />
                <path
                  d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"
                />
              } @else {
                <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" />
              }
            </svg>
          </button>
        </div>
      </div>
      <nav #nav class="border-t border-line" aria-label="Principal">
        <ul class="page-container no-scrollbar flex gap-6 overflow-x-auto py-2.5 lg:gap-8">
          @for (link of links; track link.path) {
            <li>
              <a
                class="block py-0.5 whitespace-nowrap transition-colors hover:text-muted"
                [routerLink]="link.path"
                routerLinkActive="font-semibold"
                ariaCurrentWhenActive="page"
                >{{ link.label }}</a
              >
            </li>
          }
        </ul>
      </nav>
    </header>
    <main #main id="main" class="page-container pb-20" tabindex="-1"><router-outlet /></main>
    <app-toasts />
    <app-confirm />
  `,
  styles: `
    nav ul {
      justify-content: safe center; /* centrado si cabe; si no, empieza por la izquierda y se desplaza */
    }
    main {
      min-height: 60vh;
    }
    main:focus {
      outline: none;
    }
    .skip {
      position: absolute;
      top: -4rem;
      left: 1rem;
      z-index: 20;
      padding: 0.75rem 1.25rem;
      border: 1px solid var(--color-ink);
      background: var(--color-canvas);
    }
    .skip:focus {
      top: 0.5rem;
    }
  `,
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
