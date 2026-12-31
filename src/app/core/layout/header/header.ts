import { Component, ElementRef, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';
import { ThemeService } from '../../services/theme';
import { isLocal, shopUrl } from '../../utils/config';
import { SECTIONS } from '../../utils/navigation';

@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './header.html',
  styleUrl: './header.css',
})
export class Header {
  protected readonly theme = inject(ThemeService);
  /** Fuera de la Mac, solo entra quien tiene el código, y los datos son de prueba (D35 de Musa). */
  protected readonly environment = isLocal(location.hostname)
    ? 'Entorno local, sin autenticación'
    : 'Demostración con datos ficticios: no escribas datos personales reales';
  protected readonly shop = shopUrl(location);
  protected readonly links = SECTIONS.flatMap((section) => [...section.links]);
  private readonly nav = viewChild.required<ElementRef<HTMLElement>>('nav');

  constructor() {
    // En pantallas estrechas el menú se desplaza: que se vea dónde estás.
    inject(Router)
      .events.pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() =>
        setTimeout(() =>
          this.nav()
            .nativeElement.querySelector('[aria-current]')
            ?.scrollIntoView({ block: 'nearest', inline: 'center' }),
        ),
      );
  }
}
