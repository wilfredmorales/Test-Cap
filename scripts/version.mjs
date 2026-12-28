// Comprueba el número de versión de la app (spec 009). Uso: node scripts/version.mjs [commit-base]
// - APP_VERSION (app.js) y "ultima" (version.json) tienen que ser iguales, y "minima" no puede ser mayor.
// - Con commit-base: si ha cambiado algo que se carga en la app, el número tiene que subir; si no, nadie recibiría el aviso.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const DE_LA_APP = ['app.js', 'index.html', 'styles.css', 'vendor'];
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 26 });
const numero = texto => Number((/^const APP_VERSION = (\d+);/m.exec(texto) || [])[1]) || null;
const fallar = m => { console.error(`::error::${m}`); process.exit(1); };

const app = numero(readFileSync('app.js', 'utf8'));
const v = JSON.parse(readFileSync('version.json', 'utf8'));
if (!app) fallar('No encuentro "const APP_VERSION = número;" en app.js.');
if (app !== v.ultima) fallar(`APP_VERSION (${app}) y "ultima" de version.json (${v.ultima}) tienen que ser iguales.`);
if (v.minima > v.ultima) fallar(`"minima" (${v.minima}) no puede ser mayor que "ultima" (${v.ultima}).`);

const base = process.argv[2];
if (base) {
  const comun = git('merge-base', base, 'HEAD').trim();
  const cambiados = git('diff', '--name-only', comun, 'HEAD', '--', ...DE_LA_APP).trim();
  const publicada = numero(git('show', `${base}:app.js`));
  if (cambiados && !(app > publicada)) {
    fallar(`La app ha cambiado (${cambiados.split('\n').join(', ')}): sube APP_VERSION en app.js y "ultima" en version.json por encima de ${publicada}.`);
  }
}
console.log(`Versión de la app correcta: ${app}`);
