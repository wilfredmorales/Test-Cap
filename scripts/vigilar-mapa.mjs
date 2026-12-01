// scripts/vigilar-mapa.mjs — vigía del mapa: actualiza MAPA.md en cuanto se guarda cualquier archivo,
// lo cambie Claude, otra IA o tú a mano. No depende de los hooks de Claude Code.
// Revisa cada 3 s la fecha y el tamaño de los archivos (sin inotify: funciona también en el Linux del móvil).
// Uso: npm run vigilar  (VScode lo arranca solo al abrir la carpeta: .vscode/tasks.json)
import { readdirSync, statSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const EXT = new Set(['.js', '.mjs', '.cjs', '.ts', '.mts', '.tsx', '.jsx', '.html', '.htm', '.astro', '.sql']);
const IGNORAR = new Set(['node_modules', '.git', 'dist', 'build', '.astro', '.netlify', '.vercel', '.next', '.ua', '.understand-anything', 'android', 'ios', 'scripts', 'coverage', 'vendor', 'www']);
const CADA_MS = 3000;

function firma() {
  const partes = [];
  (function recorrer(dir) {
    let nombres = [];
    try { nombres = readdirSync(dir); } catch { return; }
    for (const n of nombres.sort()) {
      if (IGNORAR.has(n)) continue;
      const p = join(dir, n);
      let s; try { s = statSync(p); } catch { continue; }
      if (s.isDirectory()) recorrer(p);
      else if (EXT.has(extname(n).toLowerCase()) && !n.endsWith('.min.js')) partes.push(`${p}:${s.mtimeMs}:${s.size}`);
    }
  })(RAIZ);
  return partes.join('|');
}

function actualizar() {
  try {
    const out = execFileSync(process.execPath, [join(RAIZ, 'scripts', 'mapa.mjs'), '--origen=vigia'], { cwd: RAIZ, encoding: 'utf8' }).trim();
    if (out) console.log(`${new Date().toLocaleTimeString('es-ES')} ${out}`);
  } catch (e) {
    console.error(`${new Date().toLocaleTimeString('es-ES')} ⚠️ El mapa no se pudo actualizar:\n${e.stderr || e.message}`);
  }
}

let anterior = firma();
actualizar();
console.log('👀 Vigilando cambios para mantener MAPA.md al día (Ctrl+C para parar).');
setInterval(() => {
  const actual = firma();
  if (actual !== anterior) { anterior = actual; actualizar(); }
}, CADA_MS);
