# Musa Web · arquitectura

Panel interno para operar las 9 tablas de [Musa](https://github.com/CristianSifuentes/Musa). Las decisiones D28 a D32 y los escenarios W1 a W4 están en Musa: `docs/musa-v2/04-decisiones.md` y `docs/musa-v2/16-musa-web.md`.

## Qué NO es

- No es la tienda del cliente final.
- No autentica: cualquiera que lo abra puede escribir. **Solo para uso local.**
- No decide reglas de negocio. Las repite para avisar antes; la última palabra es de Musa.
- No cobra, no borra y no muestra los 200 pedidos históricos, que están en Reportes.

## Cómo se conecta

```mermaid
flowchart LR
    N[Navegador] -->|"/api, mismo origen"| P[Proxy de ng serve]
    P -->|https| G[Gateway público de Musa :7283]
    G --> O[Organization y Customers]
    G --> C[Catalog]
    G --> S[Sales]
```

El proxy solo existe en desarrollo. Para publicar, la aplicación y el gateway tienen que compartir dominio, o el gateway activar CORS.

## Carpetas

Arquitectura por funcionalidades (D47 a D49 de Musa).

| Carpeta | Contiene | Puede importar |
|---|---|---|
| `core` | Lo que existe una sola vez o usan varias: cabecera y avisos (`layout`), datos y estado (`services`), tipos (`models`), la lista y el formulario comunes (`master`), `guards`, `interceptors` y `utils` | `shared` |
| `shared` | Piezas que solo se ven (`components`) y funciones sin estado (`utils`) | Nada, salvo tipos de `core/models` |
| `features/<nombre>` | `pages`, `components`, `services`, `models` y sus rutas | `core`, `shared`. **Nunca otra funcionalidad** |

- **Lo que usa una sola funcionalidad vive en ella.** En cuanto lo necesita otra, sube a `core`.
- **Cada componente tiene su carpeta**, con su nombre y solo con lo suyo: `.ts`, `.html` y, si tiene, estilos (D50). Servicios, tipos y rutas van sueltos.
- **Una página se conecta a los servicios; un componente solo recibe y emite.**
- **`Refusals`, en `shared`, es la única con estado:** guarda qué campo rechazó Musa, para que el campo lo enseñe. No habla con Musa.
- `app.routes.ts` tiene una línea por dirección, y cada funcionalidad se carga al entrar en ella.

`npm run boundaries` lo comprueba, y también que no haya direcciones absolutas, rutas obsoletas, claves ni `any`, en los `.ts` y en los `.html`, y que ningún componente lleve su HTML o sus estilos dentro del `.ts`.

## Dónde vive cada cosa

| Asunto | Dónde | Cómo |
|---|---|---|
| Estado de una lista | La URL | Se comparte, se recarga y «atrás» funciona |
| Datos de Musa | `httpResource` | Los maestros se cargan enteros; clientes y pedidos, por páginas |
| Errores | `core/utils/api-error.ts` | Cada mensaje va a su campo; el resto, a un aviso |
| Reintentos | `core/interceptors/retry-reads.ts` | Solo lecturas |
| Formularios (D53) | `shared/utils/rules.ts`, `shared/utils/editable.ts`, `core/utils/form-sender.ts` | Signal Forms. Las reglas llevan su mensaje, los datos se llenan al llegar su fila y enviar es igual en todos |
| Lo que Musa rechaza (D54) | `shared/utils/refusals.ts` | En su campo, mientras siga igual. **No se le devuelve a Angular:** bloquearía el siguiente envío (angular#67882) |
| No duplicar pedidos | `features/sales/models/order-rules.ts` | La misma compra conserva su `Idempotency-Key` |
| Acciones de un pedido | `features/sales/models/order-rules.ts` | Copia de la tabla de estados de Musa |
| Datos de SQLDeep (D29) | `core/utils/config.ts` | El último id original de cada tabla |
| Moneda | `shared/utils/format.ts` | Sin símbolo, por decisión |
| Diseño (D41) | `styles/shop.css` | Copia exacta de la hoja de la tienda. No se edita: `npm run shop:sync` la trae y `npm run shop:check` avisa si se separan |
| Lo propio del panel (D42) | `styles/panel.css` | Tablas, campos y botones más compactos, con los colores de la tienda |
| Estados (D43) | `features/sales/models/order-rules.ts`, `shared/components/status-mark/status-mark.ts` | Símbolo y palabra, nunca solo color |
| Fotos (D44) | `public/pieces`, `core/utils/photos.ts` | Copiadas de la tienda, por código de producto |

## Al escribir un formulario

Tropiezos de Signal Forms que ya costaron tiempo:

- **Una regla crea su error cada vez.** Angular anota en él su campo: un objeto compartido hace que todos apunten al último.
- **Lo que se elige en una lista es texto**, aunque sea un id. Se convierte al enviar.
- **`maxLength` impide escribir**, en vez de explicar. Para explicar, `maxChars`.
- **Añadir a una lista por código no cuenta como cambio**: hay que llamar a `markAsDirty()`.
- **`errorSummary()` no va en el orden de la pantalla** cuando unos campos aparecen y desaparecen. `FormSender` los ordena.

## Decisiones

| Decisión | Descartado | Se revisa cuando |
|---|---|---|
| Solo lo que trae Angular: signals, `httpResource` y Signal Forms | NgRx y una librería de componentes: más peso y nada que lo pida | Varias pantallas compartan estado que no venga de Musa |
| Un componente de lista y uno de formulario para todos los maestros | Copiar cada pantalla | Un maestro necesite algo que obligue a llenarlos de excepciones |
| El pedido se crea en una sola página | Un asistente por pasos | Los operadores se pierdan en ella |
| Cada componente en sus archivos: `.ts`, `.html` y, si tiene estilos, `.css` (D46) | Todo en el `.ts` | Angular recomiende otra cosa |
| ESLint con `angular-eslint` (D51): lee los `.ts` y los `.html`. Un aviso es un error, y cada excepción lleva su motivo | Oxlint y Biome: aún no leen el HTML de Angular | Oxlint lo admita |
| Tailwind y la hoja de la tienda | Una librería compartida: un tercer proyecto para dos aplicaciones | Haya una tercera aplicación |
| E2E contra Musa real, sin simularla | Simular la API: pasaría aunque el contrato cambie | Musa se pueda levantar en el CI |

## Riesgos conocidos

| Riesgo | Estado |
|---|---|
| Sin autenticación | Aceptado en local. Antes de publicar: login, con el token en un interceptor de `app.config.ts` |
| Dos personas editan lo mismo a la vez: gana la última | Abierto. Exige una versión por fila en Musa |
| Recargar tras un corte de red pierde la clave del pedido | Aceptado. Mirar la lista antes de repetirlo |
| La tabla de estados y los límites de SQLDeep están copiados | Aceptado. Si cambian en Musa, cambian aquí |
| Las E2E no corren en el CI | Aceptado. Se corren en local antes de publicar |

## Cómo se comprueba

| Qué | Comando | Dónde corre |
|---|---|---|
| Formato, lint, fronteras, unitarias y compilación | `format:check`, `lint`, `boundaries`, `shop:check`, `test`, `build` | CI y local |
| Las 9 tablas contra Musa real | `npm run e2e` | Local |
| WCAG 2.2 A y AA con axe, en claro y oscuro, y uso con teclado | `npm run e2e -- accessibility` | Local |

Axe detecta una parte de los problemas de accesibilidad. **No se ha probado con un lector de pantalla ni con personas.**
