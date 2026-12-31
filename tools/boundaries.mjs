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
/** Lo que cada capa puede importar, además de a sí misma. */
const ALLOWED = {
  features: ['api', 'shared', 'core'],
  api: ['shared', 'core'],
  shared: ['core'],
  core: [],
};

const problems = [];
for (const file of files) {
  const code = readFileSync(join(root, file), 'utf8');
  const layer = layerOf(file);
  for (const [, target] of code.matchAll(/(?:from|import\()\s*'(\.[^']+)'/g)) {
    const to = relative(root, resolve(root, dirname(file), target)).replaceAll('\\', '/');
    if (layer === 'features' && layerOf(to) === 'features' && featureOf(to) !== featureOf(file))
      problems.push(`${file}: una feature importa a otra (${to})`);
    else if (ALLOWED[layer] && layerOf(to) !== layer && !ALLOWED[layer].includes(layerOf(to)))
      problems.push(`${file}: ${layer} no puede importar ${to}`);
  }
  if (/https?:\/\/|order-ms|product-ms|catalog\/reservations/.test(code))
    problems.push(`${file}: solo se habla con el gateway, por rutas relativas y vigentes`);
  if (/api-?key/i.test(code)) problems.push(`${file}: una clave no puede ir en el navegador`);
  if (/(:|<|as)\s*any\b/.test(code)) problems.push(`${file}: usa «any»`);
  if (file.endsWith('.ts') && /^\s*(template|styles):/m.test(code))
    problems.push(`${file}: el HTML y los estilos van en su propio archivo (templateUrl, styleUrl)`);
  if (layer === 'features' && /\bHttpClient\b/.test(code))
    problems.push(`${file}: las escrituras van en src/app/api, no en una pantalla`);
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`Fronteras: ${files.length} archivos, ninguna regla rota.`);
