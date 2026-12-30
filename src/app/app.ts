import { Component, ElementRef, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map, pairwise } from 'rxjs';
import { SECTIONS } from './core/navigation';
import { ConfirmDialog } from './core/ui/confirm';
import { ThemeService } from './core/ui/theme';
import { Toasts } from './core/ui/toasts';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ConfirmDialog, Toasts],
  template: `
    <a class="skip" href="#main" (click)="skip($event)">Saltar al contenido</a>
    <header>
      <a class="brand" routerLink="/">Musa</a>
      <nav aria-label="Principal">
        @for (link of links; track link.path) {
          <a [routerLink]="link.path" routerLinkActive="current" ariaCurrentWhenActive="page">{{
            link.label
          }}</a>
        }
      </nav>
      <button type="button" class="btn small" (click)="theme.toggle()">
        {{ theme.theme() === 'dark' ? 'Tema claro' : 'Tema oscuro' }}
      </button>
    </header>
    <p class="environment">{{ environment }}</p>
    <main #main id="main" tabindex="-1"><router-outlet /></main>
    <app-toasts />
    <app-confirm />
  `,
  styles: `
    header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem 1.5rem;
      padding: 0.6rem 1rem;
      border-bottom: 1px solid var(--line);
      background: var(--surface);
    }
    .brand {
      color: var(--ink);
      font-size: 1.125rem;
      font-weight: 700;
      text-decoration: none;
    }
    nav {
      display: flex;
      flex: 1;
      flex-wrap: wrap;
      gap: 0 1rem;
    }
    nav a {
      padding: 0.35rem 0;
      color: var(--muted);
      text-decoration: none;
    }
    nav a.current {
      color: var(--ink);
      box-shadow: inset 0 -2px var(--accent);
    }
    @media (max-width: 48rem) {
      header {
        justify-content: space-between;
      }
      nav {
        order: 1;
        flex-basis: 100%;
      }
    }
    .environment {
      padding: 0.2rem 1rem;
      background: var(--accent-soft);
      font-size: 0.8125rem;
    }
    main {
      max-width: 72rem;
      margin: 0 auto;
      padding: 1.5rem 1rem 6rem;
    }
    main:focus {
      outline: none;
    }
    .skip {
      position: absolute;
      top: -4rem;
      left: 1rem;
      z-index: 20;
      padding: 0.5rem 1rem;
      background: var(--surface);
    }
    .skip:focus {
      top: 0.5rem;
    }
  `,
})
export class App {
  protected readonly theme = inject(ThemeService);
  /** Fuera de la Mac, solo entra quien se invita en Tailscale, y los datos son de prueba (D34 de Musa). */
  protected readonly environment = ['localhost', '127.0.0.1'].includes(location.hostname)
    ? 'Entorno local, sin autenticación'
    : 'Demostración con datos ficticios: no escribas datos personales reales';
  protected readonly links = SECTIONS.flatMap((section) => [...section.links]);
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
