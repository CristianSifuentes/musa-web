import { httpResource } from '@angular/common/http';
import { Component, computed } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-home-page',
  imports: [RouterLink],
  template: `
    <div class="page-head"><h1 tabindex="-1">Panel de Musa</h1></div>
    <p class="status" role="status">
      <strong>Gateway:</strong> {{ status() }}
      @if (health.error()) {
        <button type="button" class="btn small" (click)="health.reload()">
          Comprobar de nuevo
        </button>
      }
    </p>
    <h2>Organización</h2>
    <ul>
      <li>
        <a routerLink="/countries">Países</a>
        <span class="muted">Dónde hay sucursales y clientes</span>
      </li>
    </ul>
  `,
  styles: `
    .status {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
      margin-bottom: 1.75rem;
    }
    h2 {
      margin-bottom: 0.5rem;
      font-size: 1.0625rem;
    }
    ul {
      margin: 0;
      padding: 0;
      border-top: 1px solid var(--line);
      list-style: none;
    }
    li {
      display: flex;
      flex-wrap: wrap;
      gap: 0.25rem 1rem;
      padding: 0.7rem 0;
      border-bottom: 1px solid var(--line);
    }
    a {
      min-width: 9rem;
      font-weight: 600;
    }
  `,
})
export class HomePage {
  protected readonly health = httpResource<{ status: string }>(() => '/health');
  protected readonly status = computed(() => {
    if (this.health.error()) return 'no responde. Comprueba que Musa esté levantada.';
    if (!this.health.hasValue()) return 'comprobando…';
    return this.health.value().status === 'Healthy' ? 'en marcha' : 'responde, pero con problemas';
  });
}
