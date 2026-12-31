# Musa Web

Panel para operar las 9 tablas de [Musa](https://github.com/CristianSifuentes/Musa) desde el navegador. Angular 22, sin librerías de interfaz ni de estado.

**Estado:** completo para uso local. Las nueve tablas de Musa se operan desde aquí: los siete maestros y los pedidos con su detalle. El diseño, sus límites y sus riesgos están en [`ARCHITECTURE.md`](ARCHITECTURE.md). El plan, el contrato y las decisiones están en Musa, en `docs/musa-v2/16-musa-web.md`.

## Ejecutar

Musa tiene que estar levantada: `tools/verificacion/levantar.sh`, en su repositorio.

| Qué | Comando |
|---|---|
| Aplicación, en http://localhost:4200 | `npm start` |
| Pruebas unitarias | `npm test -- --watch=false` |
| E2E contra Musa real, con el Chrome instalado | `npm run e2e` |
| E2E sobre la web compilada, servida por el gateway y por su puerta exterior | `E2E_URL=https://localhost:7283 E2E_OUTSIDE=1 npm run e2e` |
| Revisar el código (lint). En VS Code, con la extensión recomendada, avisa al escribir | `npm run lint` |
| Comprobar las capas y las rutas | `npm run boundaries` |
| Compilar | `npm run build` |

Las E2E crean registros con prefijo `E2E-` y los dejan retirados: Musa no borra. Hay 676 códigos de país posibles y cada corrida gasta 3.

## Reglas

- **Solo habla con el gateway público.** En desarrollo, `proxy.conf.json` le envía `/api` y `/health`: Musa no tiene CORS.
- **Retirar en vez de borrar** (D28).
- **Los datos originales de SQLDeep son de solo lectura** (D29). Los límites están en `src/app/core/utils/config.ts`.
- **Solo se reintentan las lecturas.** Una escritura repetida podría hacerse dos veces.
- **Reintentar un pedido es seguro.** Cada intento lleva una `Idempotency-Key`; si el contenido no cambia, la clave tampoco, y Musa devuelve el mismo pedido.
- **El total lo pone Musa.** Aquí solo se estima.
- **La URL es el estado de cada lista:** búsqueda, filtro, orden y página.
- **Los precios no llevan símbolo:** Musa no dice su moneda. Se cambia en `src/app/shared/utils/format.ts`.
- **Sin autenticación propia**, como Musa en su v1. Fuera de la Mac, solo entra quien tiene el código (D35 de Musa).

## Estructura

| Carpeta | Contiene |
|---|---|
| `src/app/core` | Lo que existe una sola vez o usan varias: cabecera, servicios, tipos, y la lista y el formulario comunes |
| `src/app/shared` | Piezas que solo se ven: tabla, paginador, campos. No llaman a servicios |
| `src/app/features` | Una carpeta por contexto de Musa, con sus páginas, componentes, servicios, tipos y rutas. Una no importa a otra |

## Añadir un maestro

1. Su tipo en `models` y su cliente en `services` de su funcionalidad, o en `core` si lo usan varias: `RetirableApi` si Musa tiene rutas para retirar, `ActiveFlagApi` si el estado va en el `PUT`.
2. En `pages`, cada una en su carpeta, una página con `app-master-list` y otra que extienda `MasterFormPage`. `branches-page.ts` y `branch-form-page.ts` sirven de modelo.
3. Sus rutas con `masterRoutes(...)` en las de su funcionalidad, una línea en `app.routes.ts` y su enlace en `core/utils/navigation.ts`.
4. Su E2E, con los ayudantes de `e2e/support.ts`.
