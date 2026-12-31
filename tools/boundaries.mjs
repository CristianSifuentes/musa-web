// Las reglas de ARCHITECTURE.md que se pueden comprobar leyendo el código. Sale con 1 si alguna se rompe.
//   npm run boundaries            comprueba src/app
//   node tools/boundaries.mjs X   comprueba otra carpeta (para ver fallar una regla en una copia)
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const root = resolve(process.argv[2] ?? 'src/app');
const files = readdirSync(root, { recursive: true })
  .map(String)
  .filter((f) => /\.(ts|html)$/.test(f) && !f.endsWith('.spec.ts'))
  .map((f) => f.replaceAll('\\', '/'));

const layerOf = (file) => file.split('/')[0];
const featureOf = (file) => file.split('/')[1];
/** Lo que cada capa puede importar, además de a sí misma (D48 de Musa). */
const ALLOWED = { features: ['core', 'shared'], core: ['shared'], shared: [] };
const LAYERS = [...Object.keys(ALLOWED), 'app.ts', 'app.html', 'app.config.ts', 'app.routes.ts'];

const problems = [];

// Los archivos de un componente están juntos y solos, en una carpeta con su nombre (D50). El componente raíz, en src/app.
const all = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => relative(root, join(entry.parentPath, entry.name)));
const nameOf = (file) => file.split('/').at(-1).split('.')[0];
for (const file of all.filter((f) => /\.(html|css)$/.test(f) && f.includes('/'))) {
  const name = nameOf(file);
  const parts = dirname(file).split('/');
  const alone = all.every((other) => dirname(other) !== dirname(file) || nameOf(other) === name);
  if (parts.at(-1) !== name || !alone) {
    const folder = (parts.at(-1) === name ? parts.slice(0, -1) : parts).join('/');
    problems.push(`${file}: va en ${folder}/${name}/, solo con lo suyo`);
  }
}
for (const file of files) {
  const code = readFileSync(join(root, file), 'utf8');
  const layer = layerOf(file);
  if (!LAYERS.includes(layer)) problems.push(`${file}: va en core, shared o features`);
  for (const [, type, target] of code.matchAll(
    /(?:import (type )?[^;]*? from|import\()\s*'(\.[^']+)'/g,
  )) {
    const to = relative(root, resolve(root, dirname(file), target)).replaceAll('\\', '/');
    if (layer === 'features' && layerOf(to) === 'features' && featureOf(to) !== featureOf(file))
      problems.push(`${file}: una funcionalidad importa a otra (${to})`);
    else if (ALLOWED[layer] && layerOf(to) !== layer && !ALLOWED[layer].includes(layerOf(to))) {
      // shared puede conocer la forma de un dato, no quién lo trae.
      if (!(layer === 'shared' && type && to.startsWith('core/models/')))
        problems.push(`${file}: ${layer} no puede importar ${to}`);
    }
  }
  if (file === 'app.routes.ts' && /loadComponent|component:/.test(code))
    problems.push(`${file}: las pantallas van en las rutas de su funcionalidad (loadChildren)`);
  if (/https?:\/\/|order-ms|product-ms|catalog\/reservations/.test(code))
    problems.push(`${file}: solo se habla con el gateway, por rutas relativas y vigentes`);
  if (/api-?key/i.test(code)) problems.push(`${file}: una clave no puede ir en el navegador`);
  if (/(:|<|as)\s*any\b/.test(code)) problems.push(`${file}: usa «any»`);
  if (file.endsWith('.ts') && /^\s*(template|styles):/m.test(code))
    problems.push(
      `${file}: el HTML y los estilos van en su propio archivo (templateUrl, styleUrl)`,
    );
  // Las piezas solo reciben y emiten; quien se conecta a los servicios es la página (D49).
  if (/(^|\/)components\//.test(file) && /httpResource|\/services\//.test(code))
    problems.push(`${file}: un componente no llama a servicios; lo hace la página`);
  if (/\bHttpClient\b/.test(code) && !/(^|\/)services\//.test(file))
    problems.push(`${file}: las escrituras van en un servicio`);
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`Fronteras: ${files.length} archivos, ninguna regla rota.`);
