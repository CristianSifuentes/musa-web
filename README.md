# Musa Web

Panel para operar las 9 tablas de [Musa](https://github.com/CristianSifuentes/Musa) desde el navegador. Angular 22, sin librerías de interfaz ni de estado.

**Estado:** fase 2 de 6. Está hecho Países; las otras ocho tablas, no. El plan, el contrato y las decisiones están en Musa, en `docs/musa-v2/16-musa-web.md`.

## Ejecutar

Musa tiene que estar levantada: `tools/verificacion/levantar.sh`, en su repositorio.

| Qué | Comando |
|---|---|
| Aplicación, en http://localhost:4200 | `npm start` |
| Pruebas unitarias | `npm test -- --watch=false` |
| E2E contra Musa real, con el Chrome instalado | `npm run e2e` |
| Compilar | `npm run build` |

Las E2E crean países con prefijo `E2E-` y al final los retiran: Musa no borra. Hay 676 códigos de país posibles y cada corrida gasta 3.

## Reglas

- **Solo habla con el gateway público.** En desarrollo, `proxy.conf.json` le envía `/api` y `/health`: Musa no tiene CORS.
- **Retirar en vez de borrar** (D28).
- **Los datos originales de SQLDeep son de solo lectura** (D29). Los límites están en `src/app/core/config.ts`.
- **Solo se reintentan las lecturas.** Una escritura repetida podría hacerse dos veces.
- **La URL es el estado de cada lista:** búsqueda, filtro, orden y página.
- **Sin autenticación**, como Musa en su v1. Solo para uso local.

## Estructura

| Carpeta | Contiene |
|---|---|
| `src/app/core` | Configuración, HTTP y errores, tema, avisos y confirmaciones |
| `src/app/shared` | Tabla, paginador, consulta de listas, campos de formulario |
| `src/app/features` | Una carpeta por contexto de Musa. Una feature no importa a otra |
