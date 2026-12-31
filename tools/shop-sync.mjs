// El diseño es el de la tienda (D41, D44 de Musa): aquí hay una copia exacta de su hoja de estilos y de sus fotos.
//   npm run shop:sync    vuelve a copiar desde ../musa-online
//   npm run shop:check   sale con 1 si la copia se editó a mano o si la tienda ya cambió
import { createHash } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

const SHOP = process.env.MUSA_ONLINE ?? '../musa-online';
const STYLES = 'src/styles/shop.css';
const PIECES = 'public/pieces';
const MANIFEST = 'src/styles/shop.sha256.json';
const CODES = 'src/app/core/utils/photo-codes.ts';

const photosIn = (folder) =>
  readdirSync(folder)
    .filter((f) => f.endsWith('.webp'))
    .sort();
const hash = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');
const hashes = (styles, pieces) => ({
  styles: hash(styles),
  ...Object.fromEntries(photosIn(pieces).map((f) => [f, hash(join(pieces, f))])),
});
const codes = (files) =>
  `// Lo escribe tools/shop-sync.mjs: no se edita a mano.\nexport const PHOTO_CODES: readonly string[] = [\n${files.map((f) => `  '${f.replace('.webp', '')}',\n`).join('')}];\n`;
const shopStyles = join(SHOP, 'src/styles.css');
const shopPieces = join(SHOP, 'src/assets/pieces');

if (process.argv[2] !== '--check') {
  rmSync(PIECES, { recursive: true, force: true });
  mkdirSync(PIECES, { recursive: true });
  mkdirSync('src/styles', { recursive: true });
  cpSync(shopStyles, STYLES);
  for (const file of photosIn(shopPieces)) cpSync(join(shopPieces, file), join(PIECES, file));
  writeFileSync(MANIFEST, JSON.stringify(hashes(STYLES, PIECES), null, 2) + '\n');
  writeFileSync(CODES, codes(photosIn(PIECES)));
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const here = hashes(STYLES, PIECES);
const problems = [];
if (!same(here, JSON.parse(readFileSync(MANIFEST, 'utf8'))))
  problems.push('La copia se editó a mano. Lo propio del panel va en src/styles/panel.css.');
if (readFileSync(CODES, 'utf8') !== codes(photosIn(PIECES)))
  problems.push(`${CODES} no corresponde a las fotos.`);
const shopIsHere = existsSync(shopStyles);
if (shopIsHere && !same(here, hashes(shopStyles, shopPieces)))
  problems.push('La tienda cambió. Corre «npm run shop:sync» y revisa las pantallas.');

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(
  `Diseño de la tienda: ${Object.keys(here).length - 1} fotos y su hoja, ${shopIsHere ? 'idénticas' : 'sin editar (la tienda no está aquí para compararlas)'}.`,
);
