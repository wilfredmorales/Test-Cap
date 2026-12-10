// scripts/mapa.mjs — mapa automático del código con el analizador real de TypeScript.
// Distingue funciones con el mismo nombre en archivos distintos, métodos de clases y objetos,
// imports/exports y eventos del HTML. Lo que no se puede saber sin ejecutar (llamadas dinámicas)
// no se adivina: se marca como ⚠️ para revisarlo a mano.
// Uso: node scripts/mapa.mjs [--origen=claude|git|ci]  → actualiza MAPA.md
//      node scripts/mapa.mjs --check                   → falla si MAPA.md no está al día
//      node scripts/mapa.mjs --impacto [ref]           → qué afecta lo cambiado (por defecto, frente a HEAD)
//      node scripts/mapa.mjs --estado                  → cuándo actualizó el mapa cada capa (claude, vigia, git, manual)
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, extname, dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(RAIZ);
const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}`));
// Carpeta git real: en un worktree `.git` es un archivo, no una carpeta.
let gitDir = null;
try { gitDir = execSync('git rev-parse --absolute-git-dir', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch {}
const ESTADO = gitDir ? join(gitDir, 'mapa-estado.json') : null;
const HUELLA = gitDir ? join(gitDir, 'mapa-huella.txt') : null;
// Con --origen=claude (hooks de Claude, que se disparan tras cada comando) no se analiza nada
// si los archivos no han cambiado desde la última vez: HEAD + `git status` + fecha y tamaño
// de cada archivo cambiado. Los archivos que git ignora no cuentan (los cubren vigía y pre-commit).
const RAPIDO = arg('origen=claude') && !arg('check') && !arg('impacto') && !arg('estado');
function huella() {
  try {
    const head = execSync('git rev-parse -q --verify HEAD || true', { encoding: 'utf8' }).trim();
    const st = execSync('git status --porcelain=v1 -z --untracked-files=all', { encoding: 'utf8', maxBuffer: 64 << 20 });
    const partes = [head];
    for (const t of st.split('\0').filter(Boolean)) {
      const ruta = /^.. /.test(t) ? t.slice(3) : t;
      let info = 'x'; try { const s = statSync(ruta); info = `${s.mtimeMs}:${s.size}`; } catch {}
      partes.push(`${t}|${info}`);
    }
    return partes.join('\n');
  } catch { return null; }
}
if (RAPIDO && HUELLA) {
  const h = huella(); let antes = null; try { antes = readFileSync(HUELLA, 'utf8'); } catch {}
  if (h && h === antes) process.exit(0);
}
let ts;
try { ts = createRequire(join(RAIZ, 'package.json'))('typescript'); }
catch { console.error('❌ Falta TypeScript (solo para analizar): npm i -D typescript'); process.exit(1); }

const EXT = ['.js', '.mjs', '.cjs', '.ts', '.mts', '.tsx', '.jsx', '.html', '.htm', '.astro', '.sql'];
const IGNORAR = new Set(['node_modules', '.git', 'dist', 'build', '.astro', '.netlify', '.vercel', '.next', '.ua', '.understand-anything', 'android', 'ios', 'scripts', 'coverage', 'vendor', 'www']);
// Secciones: `// #region Nombre` o comentarios del tipo `/* ---------- Nombre ---------- */`
const RE_SECCION = /#region\s+(.+?)\s*(?:\*\/|-->)?\s*$|^\s*\/\*\s*-{3,}\s*(.+?)\s*-{3,}\s*\*\/\s*$/;

function listar() {
  const out = [];
  (function recorrer(dir) {
    for (const n of readdirSync(dir).sort()) {
      if (IGNORAR.has(n)) continue;
      const p = join(dir, n);
      if (statSync(p).isDirectory()) recorrer(p);
      else if (EXT.includes(extname(n).toLowerCase()) && !/\.min\.js$/.test(n)) out.push(relative(RAIZ, p));
    }
  })(RAIZ);
  return out;
}

// HTML/Astro → JS "virtual" con el código en sus MISMAS líneas (el resto en blanco).
// Los eventos onclick="…" se envuelven para saber que los llama el HTML.
function extraerHtml(texto, astro) {
  const lineas = texto.split('\n').map(() => '');
  const poner = (desde, codigo) => codigo.split('\n').forEach((l, k) => { lineas[desde + k] = (lineas[desde + k] ? lineas[desde + k] + ' ' : '') + l; });
  const lineaDe = (pos) => texto.slice(0, pos).split('\n').length - 1;
  const srcs = [];
  if (astro) { const m = texto.match(/^---\r?\n([\s\S]*?)\r?\n---/); if (m) poner(1, m[1]); }
  for (const m of texto.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const src = m[1].match(/\bsrc\s*=\s*["']([^"']+)["']/i)?.[1];
    if (src) { if (!/^(https?:)?\/\//.test(src)) srcs.push(src.split(/[?#]/)[0]); continue; }
    if (/type\s*=\s*["'](?!module|text\/javascript)/i.test(m[1])) continue;
    poner(lineaDe(m.index + m[0].indexOf('>') + 1), m[2]);
  }
  if (astro) { // expresiones {…} de la plantilla de Astro (fuera del frontmatter, <script> y <style>)
    const fm = texto.match(/^---\r?\n[\s\S]*?\r?\n---/)?.[0].length ?? 0;
    const plantilla = texto.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, (x) => x.replace(/[^\n]/g, ' '));
    for (const m of plantilla.slice(fm).matchAll(/\{([^{}]+)\}/g)) poner(lineaDe(fm + m.index), `;(function __HTML__(){ ${m[1].replace(/\n/g, ' ')} });`);
  }
  for (const m of texto.matchAll(/\s(on[a-z]+)\s*=\s*(["'])([\s\S]*?)\2/gi)) {
    poner(lineaDe(m.index), `;(function __HTML__(){ ${m[3].replace(/\n/g, ' ')} });`);
  }
  return { codigo: lineas.join('\n'), srcs };
}

// Cada página HTML es su propio ámbito (sus scripts + los <script src> que carga).
// El resto de archivos (módulos con import/export) va en otro programa. Así no se mezclan
// funciones con el mismo nombre de páginas distintas.
function analizar() {
  const archivos = listar();
  const sql = [], paginas = [], codigo = [];
  for (const f of archivos) {
    const ext = extname(f).toLowerCase();
    if (ext === '.sql') sql.push({ f, texto: readFileSync(f, 'utf8') });
    else if (['.html', '.htm', '.astro'].includes(ext)) paginas.push(f);
    else codigo.push(f);
  }
  const grupos = [], usadosPorPaginas = new Set();
  for (const p of paginas) {
    const { codigo: c, srcs } = extraerHtml(readFileSync(p, 'utf8'), p.endsWith('.astro'));
    const virt = new Map([[resolve(p) + (p.endsWith('.astro') ? '.ts' : '.js'), { codigo: c, original: p }]]);
    for (const s of srcs) {
      const cand = [resolve(dirname(p), s.replace(/^\//, '')), resolve(RAIZ, s.replace(/^\//, ''))].find((x) => existsSync(x));
      if (cand && !relative(RAIZ, cand).split(/[\\/]/).some((x) => IGNORAR.has(x)) && !/\.min\.js$/.test(cand)) { const rel = relative(RAIZ, cand); virt.set(cand, { codigo: readFileSync(cand, 'utf8'), original: rel }); usadosPorPaginas.add(rel); }
    }
    grupos.push(virt);
  }
  const resto = codigo.filter((f) => !usadosPorPaginas.has(f));
  if (resto.length) grupos.push(new Map(resto.map((f) => [resolve(f), { codigo: readFileSync(f, 'utf8'), original: f }])));

  const registro = new Map();  // clave estable → fn (la misma función vista desde varios programas)
  const dinamicas = new Set(), sueltas = new Map(), repetidas = new Map();
  const esFuncion = (n) => n && (ts.isArrowFunction(n) || ts.isFunctionExpression(n));
  const nombreDe = (n) => n && (ts.isIdentifier(n) || ts.isStringLiteral(n) || ts.isPrivateIdentifier(n)) ? n.text : null;
  const opciones = { allowJs: true, checkJs: false, noEmit: true, target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler, jsx: ts.JsxEmit.Preserve, skipLibCheck: true, types: [] };

  for (const virt of grupos) {
    const host = ts.createCompilerHost(opciones);
    const leer = host.readFile.bind(host), existe = host.fileExists.bind(host), fuente = host.getSourceFile.bind(host);
    host.readFile = (p) => virt.get(resolve(p))?.codigo ?? leer(p);
    host.fileExists = (p) => virt.has(resolve(p)) || existe(p);
    host.getSourceFile = (p, v, ...r) => virt.has(resolve(p)) ? ts.createSourceFile(p, virt.get(resolve(p)).codigo, v, true) : fuente(p, v, ...r);
    const programa = ts.createProgram([...virt.keys()], opciones, host);
    const checker = programa.getTypeChecker();
    const simbolo = (n) => { let s = checker.getSymbolAtLocation(n); if (s && s.flags & ts.SymbolFlags.Alias) { try { s = checker.getAliasedSymbol(s); } catch {} } return s; };
    const original = (sf) => { const v = virt.get(resolve(sf.fileName)); if (v) return v.original;
      const r = relative(RAIZ, sf.fileName); return !r.startsWith('..') && !r.split(/[\\/]/).some((x) => IGNORAR.has(x)) && !sf.isDeclarationFile ? r : null; };
    const porDecl = new Map(), porCuerpo = new Map();
    const fuentes = programa.getSourceFiles().map((sf) => [sf, original(sf)]).filter(([, f]) => f);

    // 1) Declaraciones
    for (const [sf, f] of fuentes) {
      const regiones = []; let r = '';
      sf.text.split('\n').forEach((x) => { const m = x.match(RE_SECCION); if (m) r = m[1] ?? m[2]; regiones.push(r); });
      const reg = (decl, cuerpo, nombre, tipo) => {
        const ini = sf.getLineAndCharacterOfPosition(cuerpo.getStart(sf)).line + 1, fin = sf.getLineAndCharacterOfPosition(cuerpo.end).line + 1;
        const clave = `${f}:${cuerpo.getStart(sf)}:${nombre}`;
        if (!registro.has(clave)) registro.set(clave, { nombre, f, tipo, ini, fin, region: regiones[ini - 1] ?? '',
          exportada: !!(ts.getCombinedModifierFlags(decl) & ts.ModifierFlags.Export), tablas: new Set(), llama: new Set(), usadaPor: new Set() });
        porDecl.set(decl, registro.get(clave)); porCuerpo.set(cuerpo, registro.get(clave));
      };
      (function visitar(n, dueño) {
        const nom = nombreDe(n.name);
        if (ts.isFunctionDeclaration(n) && n.name) reg(n, n, n.name.text, 'función');
        else if (ts.isVariableDeclaration(n) && esFuncion(n.initializer) && ts.isIdentifier(n.name)) reg(n, n.initializer, n.name.text, 'función');
        else if (ts.isClassDeclaration(n) && n.name) reg(n, n, n.name.text, 'clase');
        else if (dueño && ts.isConstructorDeclaration(n)) reg(n, n, `${dueño}.constructor`, 'método');
        else if (dueño && nom && (ts.isMethodDeclaration(n) || ts.isGetAccessor(n) || ts.isSetAccessor(n))) reg(n, n, `${dueño}.${nom}`, 'método');
        else if (dueño && nom && (ts.isPropertyDeclaration(n) || ts.isPropertyAssignment(n)) && esFuncion(n.initializer)) reg(n, n.initializer, `${dueño}.${nom}`, 'método');
        let hijos;
        if ((ts.isClassDeclaration(n) || ts.isClassExpression(n)) && n.name) hijos = n.name.text;
        else if (ts.isObjectLiteralExpression(n) && n.parent && ts.isVariableDeclaration(n.parent) && ts.isIdentifier(n.parent.name)) hijos = n.parent.name.text;
        ts.forEachChild(n, (h) => visitar(h, hijos));
      })(sf);
    }

    // 2) Referencias, tablas y llamadas dinámicas
    for (const [sf, f] of fuentes) {
      if (!virt.has(resolve(sf.fileName))) continue; // dependencias: se analizan en su propio grupo
      const dueñoDe = (n) => { for (let p = n.parent; p; p = p.parent) { if (ts.isFunctionExpression(p) && p.name?.text === '__HTML__') return 'HTML'; const x = porCuerpo.get(p); if (x && x.tipo !== 'clase') return x; } return null; };
      const linea = (n) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
      const dentroDeImport = (n) => { for (let p = n.parent; p; p = p.parent) if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isImportEqualsDeclaration(p)) return true; return false; };
      (function visitar(n) {
        if ((ts.isIdentifier(n) || ts.isPrivateIdentifier(n)) && !(n.parent && n.parent.name === n && porDecl.has(n.parent)) && !dentroDeImport(n)) {
          const s = simbolo(n);
          let destinos = (s?.declarations ?? []).map((d) => porDecl.get(d)).filter(Boolean);
          if (destinos.length > 1) {
            for (const x of destinos) repetidas.set(x, [...new Set(destinos.map((y) => y.f))]);
            if (new Set(destinos.map((x) => x.f)).size === 1) destinos = [destinos.reduce((a, b) => (b.ini > a.ini ? b : a))]; // en el mismo archivo gana la última
          }
          const d = dueñoDe(n);
          for (const destino of destinos) {
            if (d === destino) continue;
            destino.usadaPor.add(d === 'HTML' ? `HTML (${f})` : d ? `\`${d.nombre}()\`` + (d.f !== destino.f ? ` en ${d.f}` : '') : `inicio (${f})`);
            if (d && d !== 'HTML') d.llama.add(destino);
          }
        }
        if (ts.isCallExpression(n)) {
          const e = n.expression, metodo = ts.isPropertyAccessExpression(e) ? e.name.text : null;
          if ((metodo === 'from' || metodo === 'rpc') && n.arguments[0]) {
            const a0 = n.arguments[0], tipo = metodo === 'rpc' ? 'RPC' : 'tabla';
            const txt = ts.isStringLiteralLike(a0) ? `${tipo} \`${a0.text}\`` : `${tipo} dinámica ⚠️`;
            const d = dueñoDe(n);
            if (d && d !== 'HTML') d.tablas.add(txt); else { if (!sueltas.has(f)) sueltas.set(f, new Set()); sueltas.get(f).add(txt); }
          }
          const dinamica = (ts.isElementAccessExpression(e) && !ts.isStringLiteralLike(e.argumentExpression) && !ts.isNumericLiteral(e.argumentExpression))
            || (ts.isIdentifier(e) && ['eval', 'Function'].includes(e.text))
            || (ts.isIdentifier(e) && ['setTimeout', 'setInterval'].includes(e.text) && n.arguments[0] && ts.isStringLiteralLike(n.arguments[0]));
          if (dinamica) { const d = dueñoDe(n); dinamicas.add(`${f}:${linea(n)} en ${d === 'HTML' ? 'HTML' : d ? d.nombre + '()' : 'inicio'} → \`${e.getText(sf).slice(0, 40)}\``); }
        }
        if (ts.isNewExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'Function') dinamicas.add(`${f}:${linea(n)} → \`new Function\``);
        ts.forEachChild(n, visitar);
      })(sf);
    }
  }
  const funciones = [...registro.values()];
  for (const fn of funciones) fn.repetida = repetidas.get(fn);
  const sqlItems = sql.map(({ f, texto }) => ({ f, n: texto.split('\n').length,
    items: [...texto.matchAll(/create\s+(?:or\s+replace\s+)?(function|table|view|policy|trigger)\s+(?:if\s+not\s+exists\s+)?("?[\w.]+"?)/gi)].map((m) => `SQL ${m[1].toLowerCase()} \`${m[2]}\``) }));
  return { archivos, funciones, dinamicas: [...dinamicas], sueltas, sqlItems };
}

function generar(d) {
  const id = (fn) => (fn.f + '_' + fn.nombre + '_' + fn.ini).replace(/[^\w]/g, '_');
  let out = '';
  for (const f of d.archivos) {
    const fns = d.funciones.filter((x) => x.f === f).sort((a, b) => a.ini - b.ini);
    const s = d.sqlItems.find((x) => x.f === f);
    const n = s ? s.n : readFileSync(f, 'utf8').split('\n').length;
    out += `- **${f}** (${n} líneas)${n > 400 ? ' ⚠️ grande, valorar dividir' : ''}\n`;
    if (s) out += s.items.map((x) => `    - ${x}\n`).join('');
    let region = null;
    for (const fn of fns) {
      if (fn.region !== region && fn.region) out += `  - 📁 ${fn.region}\n`;
      region = fn.region;
      const extra = [fn.tipo];
      const lineas = fn.fin - fn.ini + 1;
      if (fn.tipo !== 'clase' && lineas > 50) extra.push(`⚠️ ${lineas} líneas`);
      if (fn.tablas.size) extra.push(`🗄️ ${[...fn.tablas].sort().join(', ')}`);
      if (fn.usadaPor.size) extra.push(`← usada por ${[...fn.usadaPor].sort().join(', ')}`);
      else if (fn.exportada) extra.push('exportada, sin uso dentro del proyecto');
      else if (fn.tipo !== 'clase' && fn.nombre.split('.').pop() !== 'constructor') extra.push('← nadie la usa (¿sobra? revisa llamadas dinámicas)');
      if (fn.repetida) extra.push(`⚠️ nombre repetido en el mismo ámbito (${fn.repetida.join(', ')}): en el navegador gana la última`);
      out += `    - \`${fn.nombre}()\` — ${extra.join(' · ')}\n`;
    }
    if (d.sueltas.has(f)) out += `    - 🗄️ fuera de funciones: ${[...d.sueltas.get(f)].sort().join(', ')}\n`;
  }
  if (d.dinamicas.length) out += `\n### ⚠️ Llamadas dinámicas (no se pueden resolver sin ejecutar: revisar a mano)\n${[...new Set(d.dinamicas)].sort().map((x) => `- ${x}`).join('\n')}\n`;
  const aristas = [...new Set(d.funciones.flatMap((fn) => [...fn.llama].map((x) => `  ${id(fn)} --> ${id(x)}`)))].sort();
  if (aristas.length) {
    const usados = new Set(aristas.join(' ').match(/\w+/g));
    out += '\n### Quién llama a quién\n```mermaid\nflowchart LR\n';
    for (const f of d.archivos) {
      const nodos = d.funciones.filter((x) => x.f === f && usados.has(id(x))).sort((a, b) => a.ini - b.ini);
      if (nodos.length) out += `  subgraph ${f.replace(/[^\w]/g, '_')}["${f}"]\n${nodos.map((x) => `    ${id(x)}["${x.nombre}()"]`).join('\n')}\n  end\n`;
    }
    out += aristas.slice(0, 150).join('\n') + '\n```\n';
    if (aristas.length > 150) out += `_(Diagrama recortado: ${aristas.length} relaciones; la lista de arriba está completa.)_\n`;
  }
  return out;
}

function impacto(d, ref) {
  let diff;
  try { diff = execSync(`git diff -U0 ${ref}`, { encoding: 'utf8' }); } catch { console.error('No se pudo leer git diff'); process.exit(1); }
  const tocadas = new Set(); let archivo = null;
  for (const l of diff.split('\n')) {
    if (l.startsWith('+++ ')) archivo = l.slice(4).replace(/^b\//, '');
    const m = l.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/);
    if (m && archivo) {
      const ini = +m[1], fin = ini + Math.max(m[2] === undefined ? 1 : +m[2], 1) - 1;
      // la función más interna que contiene el cambio
      const cand = d.funciones.filter((fn) => fn.f === archivo && fn.tipo !== 'clase' && fn.ini <= fin && ini <= fn.fin).sort((a, b) => (a.fin - a.ini) - (b.fin - b.ini));
      if (cand[0]) tocadas.add(cand[0]);
    }
  }
  if (!tocadas.size) return console.log('Ninguna función cambiada (o cambios fuera de funciones).');
  console.log('✏️ Cambiaste:');
  for (const fn of tocadas) console.log(`  - ${fn.nombre}() en ${fn.f}${fn.region ? ` › ${fn.region}` : ''}`);
  const quienUsa = new Map(d.funciones.map((fn) => [fn, d.funciones.filter((x) => x.llama.has(fn))]));
  const vistos = new Set(tocadas); const lista = []; let nivel = [...tocadas];
  for (let n = 1; n <= 3 && nivel.length; n++) {
    const sig = [];
    for (const fn of nivel) {
      for (const u of fn.usadaPor) if (u.startsWith('HTML') || u.startsWith('inicio')) lista.push([u, n]);
      for (const x of quienUsa.get(fn)) if (!vistos.has(x)) { vistos.add(x); sig.push(x); lista.push([`${x.nombre}() en ${x.f}`, n]); }
    }
    nivel = sig;
  }
  const unicos = [...new Map(lista.map(([t, n]) => [t, n]))];
  console.log(unicos.length ? '⚠️ Puede afectar a (revisar y probar):' : '✅ Nadie más las usa.');
  for (const [t, n] of unicos) console.log(`  ${'  '.repeat(n - 1)}- ${t} (nivel ${n})`);
  const tablas = new Set([...tocadas].flatMap((fn) => [...fn.tablas]));
  if (tablas.size) console.log(`🗄️ Datos que tocan: ${[...tablas].join(', ')}`);
  if (d.dinamicas.length) console.log(`ℹ️ Hay ${d.dinamicas.length} llamadas dinámicas en el proyecto: mira la sección ⚠️ de MAPA.md.`);
}

function anotarEstado(origen) {
  if (!ESTADO) return;
  let e = {}; try { e = JSON.parse(readFileSync(ESTADO, 'utf8')); } catch {}
  e[origen] = new Date().toISOString(); writeFileSync(ESTADO, JSON.stringify(e, null, 2));
}

if (arg('estado')) {
  let e = {}; try { e = JSON.parse(readFileSync(ESTADO, 'utf8')); } catch {}
  for (const c of ['claude', 'vigia', 'git', 'manual']) console.log(`${e[c] ? '✅' : '❌'} ${c.padEnd(7)} ${e[c] ?? 'nunca ha actualizado el mapa'}`);
  console.log('ℹ️ La capa ci se ve en GitHub → Actions.');
  process.exit(0);
}
const datos = analizar();
if (arg('impacto')) { const i = process.argv.indexOf('--impacto'); impacto(datos, process.argv[i + 1]?.startsWith('--') ? 'HEAD' : process.argv[i + 1] ?? 'HEAD'); }
else {
  const INI = '<!-- AUTO:INICIO -->', FIN = '<!-- AUTO:FIN -->';
  const base = existsSync('MAPA.md') ? readFileSync('MAPA.md', 'utf8')
    : `# Mapa del código\n\n## Qué hace la app\n\n## Dónde tocar\n| Si quieres cambiar… | Archivo | Sección / función |\n|---|---|---|\n\n## Inventario (automático, no editar a mano)\n${INI}\n${FIN}\n`;
  if (!base.includes(INI) || !base.includes(FIN)) { console.error('MAPA.md no tiene los marcadores AUTO'); process.exit(1); }
  const nuevo = base.replace(new RegExp(`${INI}[\\s\\S]*?${FIN}`), () => `${INI}\n${generar(datos)}${FIN}`);
  if (arg('check')) {
    if (nuevo !== base) { console.error('❌ MAPA.md desactualizado: ejecuta npm run mapa'); process.exit(1); }
    console.log('✅ MAPA.md al día');
  } else {
    if (nuevo !== base) { writeFileSync('MAPA.md', nuevo); console.log(`🗺️ MAPA.md actualizado (${datos.archivos.length} archivos, ${datos.funciones.length} funciones)`); }
    anotarEstado(arg('origen')?.split('=')[1] ?? 'manual');
    if (RAPIDO && HUELLA) { const h = huella(); if (h) writeFileSync(HUELLA, h); }
  }
}
