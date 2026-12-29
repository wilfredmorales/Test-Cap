'use strict';

/* ============================================================
   Test CAP — tests del CAP (mercancías y viajeros)
   - Banco: data/banco-cap.json (generado desde el ZIP oficial de .txt)
   - Cuentas, roles y resultados: Supabase (proyecto Test-CAP)
   ============================================================ */

/* ---------- configuración ---------- */

const SUPABASE_URL = 'https://bzalfptgfqsoalqgsklr.supabase.co';
// Clave pública (publishable, sustituye a la antigua anon): pensada para ir en la app. Los permisos los imponen las reglas RLS.
const SUPABASE_ANON = 'sb_publishable_7Ltz5M6Ia6jPPxGPSdeDQA_oFSC7PD9';
// Dirección pública de la app (los enlaces de los correos vuelven aquí).
const URL_APP = 'https://wilfredmorales.github.io/Test-Cap/';
// Fuente pública de las preguntas (se enlaza en el aviso de app no oficial).
const URL_FUENTE_PREGUNTAS = 'https://www.transportes.gob.es/transporte-terrestre/examenes-y-formacion/examenes-de-formacion-de-conductores-profesionales-cap';
// En la app instalada (APK) las actualizaciones del banco se buscan en GitHub.
// Spec 006: el banco completo solo lo descarga quien tiene acceso (pago o concedido por el admin);
// el resto usa la muestra gratuita. Mientras no haya cobro, el acceso lo da el administrador.
const PAGOS_ACTIVOS = false;
const CONTACTO = 'testcap.app.sup@gmail.com';
const PRECIO_TEXTO = '12 €';
const MESES_ACCESO = 6;
const CHECKOUT_URL = ''; // enlace de pago del proveedor (pendiente: se elige y se pone al activar el cobro)
// Condiciones de reutilización del Ministerio (aviso legal de transportes.gob.es): citar la fuente con esta
// fórmula y la fecha de la última actualización, sin insinuar que el Ministerio participa o patrocina la app.
const ORIGEN_DATOS = 'Origen de los datos: Ministerio de Transportes y Movilidad Sostenible';

const TIPOS = {
  mercancias: { nombre: 'Mercancías', icono: 'camion', obligatorias: ['1', '2'], especifica: '2', complementarias: ['4', '4-5'] },
  viajeros: { nombre: 'Viajeros', icono: 'bus', obligatorias: ['1', '3'], especifica: '3', complementarias: ['5', '4-5'] },
};
const MODOS = { examen: 'Simulacro', ampliacion: 'Ampliación', temas: 'Práctica por temas', falladas: 'Repaso de falladas' };
const PUNTUACION_DEFECTO = { correcta: 1, incorrecta: -0.5, blanco: 0, aprobado: 50 };

// Spec 008: la verificación en dos pasos es obligatoria solo para los administradores principales.
const esAdmin = () => !!perfil && perfil.rol === 'admin';
const esPrincipal = () => esAdmin() && perfil.principal === true;
const nombreRol = () => esPrincipal() ? 'Administrador principal' : esAdmin() ? 'Administrador' : '';

// Captcha anti-bots (Cloudflare Turnstile) en registro, acceso, recuperación y baja. La Site Key es pública.
// Supabase lo exige solo cuando se activa en Authentication → Attack Protection (con la Secret Key).
const TURNSTILE_SITEKEY = '0x4AAAAAAGUf7tAYLDHNa4Ul';

const redirectApp = () =>
  (!window.Capacitor && /^https?:$/.test(location.protocol) && !/^(localhost|127\.)/.test(location.hostname))
    ? location.origin + location.pathname : URL_APP;

/* ---------- estado ---------- */

let sb = null;             // cliente Supabase
let usuario = null;        // { id, email }
let perfil = null;         // { nombre, rol, activo, email }
let banco = null;
let porCodigo = new Map();
let session = null;        // test en curso
let timerId = null;
let installPrompt = null;
let enRecuperacion = false;

/* ---------- utilidades ---------- */

const $app = () => document.getElementById('app');

function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') el.style.cssText = v;
    else if (k === 'html') el.innerHTML = v; // solo con SVG propios, nunca con datos
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

const ICONOS = {
  camion: '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  bus: '<rect x="4" y="3.5" width="16" height="13" rx="2"/><path d="M4 10h16M8 16.5v2M16 16.5v2"/><circle cx="8" cy="13.3" r=".9"/><circle cx="16" cy="13.3" r=".9"/>',
  examen: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>',
  temas: '<path d="M4 5h16M4 12h16M4 19h10"/>',
  repaso: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/>',
  ampliacion: '<path d="M12 5v14M5 12h14"/>',
  usuarios: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3 2.9-4.6 5.5-4.6s4.9 1.6 5.5 4.6"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.6c2.4.1 4.1 1.6 4.6 4.4"/>',
  grafico: '<path d="M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3"/>',
  banco: '<ellipse cx="12" cy="6" rx="7" ry="2.8"/><path d="M5 6v6c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8V6M5 12v6c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8v-6"/>',
  historial: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  salir: '<path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9"/>',
  perfil: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/>',
  ojo: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  flecha: '<path d="M9 6l6 6-6 6"/>',
  escudo: '<path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/>',
  inicio: '<path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"/>',
  alerta: '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17v.1"/>',
  alta: '<circle cx="10" cy="8" r="3.5"/><path d="M3.5 20c.8-3.6 3.3-5.5 6.5-5.5 1.4 0 2.6.3 3.6.9M18 14v6M15 17h6"/>',
};
const icono = (n, cls = 'ico') => h('span', {
  class: cls, 'aria-hidden': 'true',
  html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONOS[n] || ''}</svg>`,
});

/** Pantalla que se va a pintar (para marcar la barra inferior). Se pone antes de render() y render() la consume. */
let vista = '';
/** Ilustraciones a color del camión y el autobús (tarjetas de "¿Qué CAP preparas?"). SVG propios, sin datos. */
const ILUSTRACIONES = {
  mercancias: `<svg viewBox="0 0 120 70" role="img" aria-label="Camión">
    <ellipse cx="60" cy="64" rx="56" ry="4" fill="#000" opacity=".25"/>
    <rect x="4" y="8" width="72" height="42" rx="3" fill="#e2e8f0"/>
    <rect x="4" y="8" width="72" height="6" rx="3" fill="#f8fafc"/>
    <g stroke="#94a3b8" stroke-width="1.6">${[12, 20, 28, 36, 44, 52, 60, 68].map(x => `<line x1="${x}" y1="16" x2="${x}" y2="46"/>`).join('')}</g>
    <rect x="4" y="44" width="72" height="6" fill="#cbd5e1"/>
    <rect x="3" y="50" width="110" height="5" rx="2" fill="#334155"/>
    <path d="M78 50V20a4 4 0 0 1 4-4h17l11 15a6 6 0 0 1 1.5 4V50z" fill="#f97316"/>
    <path d="M78 50V38h33.5v12z" fill="#ea580c"/>
    <path d="M84 20h14l8.5 11.5H84z" fill="#bae6fd"/>
    <path d="M84 20h6l-4 11.5h-2z" fill="#e0f2fe" opacity=".8"/>
    <line x1="96" y1="34" x2="96" y2="48" stroke="#c2410c" stroke-width="1.4"/>
    <rect x="89" y="37" width="5" height="1.8" rx=".9" fill="#7c2d12"/>
    <rect x="106" y="40" width="5" height="4" rx="1" fill="#fde68a"/>
    <rect x="104" y="47" width="10" height="4" rx="1.5" fill="#475569"/>
    ${[18, 34, 94].map(x => `<circle cx="${x}" cy="56" r="7.5" fill="#0f172a"/><circle cx="${x}" cy="56" r="3.2" fill="#94a3b8"/>`).join('')}
  </svg>`,
  viajeros: `<svg viewBox="0 0 120 70" role="img" aria-label="Autobús">
    <ellipse cx="60" cy="64" rx="56" ry="4" fill="#000" opacity=".25"/>
    <rect x="4" y="10" width="110" height="44" rx="9" fill="#f59e0b"/>
    <rect x="4" y="10" width="110" height="7" rx="6" fill="#fcd34d"/>
    <rect x="4" y="40" width="110" height="7" fill="#ea580c"/>
    ${[10, 27, 44, 61].map(x => `<rect x="${x}" y="19" width="14" height="17" rx="2.5" fill="#bae6fd"/><rect x="${x}" y="19" width="5" height="17" rx="2" fill="#e0f2fe" opacity=".7"/>`).join('')}
    <rect x="79" y="19" width="13" height="31" rx="2" fill="#7dd3fc" stroke="#c2410c" stroke-width="1.4"/>
    <line x1="85.5" y1="19" x2="85.5" y2="50" stroke="#c2410c" stroke-width="1.2"/>
    <path d="M97 19h9a6 6 0 0 1 6 6v13H97z" fill="#93c5fd"/>
    <rect x="108" y="43" width="5" height="4" rx="1" fill="#fef3c7"/>
    <rect x="2" y="44" width="4" height="5" rx="1" fill="#dc2626"/>
    <rect x="22" y="48" width="38" height="2" rx="1" fill="#fff" opacity=".35"/>
    ${[26, 94].map(x => `<circle cx="${x}" cy="54" r="7.5" fill="#0f172a"/><circle cx="${x}" cy="54" r="3.2" fill="#94a3b8"/>`).join('')}
  </svg>`,
};

function render(...nodes) {
  $app().replaceChildren(...nodes.flat(Infinity).filter(n => n != null && n !== false));
  document.body.dataset.vista = vista; vista = '';
  pintarCabecera();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

/* ---------- animaciones de entrada al hacer scroll ---------- */
const SEL_ENTRADA = '.pl-row, .user-row, .version-row, .card:not(.question-card)';
const sinMovimiento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const obsEntrada = 'IntersectionObserver' in window ? new IntersectionObserver(entradas => {
  entradas.filter(e => e.isIntersecting).forEach((e, i) => {
    const el = e.target;
    obsEntrada.unobserve(el);
    el.style.transitionDelay = `${Math.min(i, 6) * 50}ms`;
    el.classList.add('in');
    el.addEventListener('transitionend', () => { el.classList.remove('rv', 'in'); el.style.transitionDelay = ''; }, { once: true });
  });
}, { threshold: 0.12 }) : null;
function prepararEntrada(el) {
  if (!obsEntrada || el.dataset.entrada || sinMovimiento()) return;
  el.dataset.entrada = '1';
  el.classList.add('rv');
  obsEntrada.observe(el);
}
if (obsEntrada && $app()) new MutationObserver(cambios => {
  for (const m of cambios) for (const n of m.addedNodes) {
    if (!(n instanceof Element)) continue;
    if (n.matches(SEL_ENTRADA)) prepararEntrada(n);
    n.querySelectorAll(SEL_ENTRADA).forEach(prepararEntrada);
  }
}).observe($app(), { childList: true, subtree: true });

function toast(msg, ms = 3800) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.add('hidden'), ms);
}

/** Diálogo de confirmación propio (window.confirm no funciona en todas las vistas). */
function confirmar(mensaje, aceptar = 'Sí', cancelar = 'Cancelar', peligro = false) {
  return new Promise(resolve => {
    const cerrar = v => { capa.remove(); resolve(v); };
    const btnOk = h('button', { class: 'btn ' + (peligro ? 'danger-solid' : 'primary'), type: 'button', onclick: () => cerrar(true) }, aceptar);
    const capa = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', onclick: e => { if (e.target === capa) cerrar(false); } },
      h('div', { class: 'card modal-card' },
        h('p', {}, mensaje),
        h('div', { class: 'row end' },
          h('button', { class: 'btn', type: 'button', onclick: () => cerrar(false) }, cancelar), btnOk)));
    document.body.append(capa);
    btnOk.focus();
  });
}

/* ---------- incidencias (spec 013) ---------- */
// Avisa al titular de los fallos. Regla: un fallo al avisar nunca molesta al usuario ni genera otro aviso.

const URL_INCIDENCIAS = `${SUPABASE_URL}/functions/v1/incidencias`;
const COLA_INCIDENCIAS = 'cap.incidencias';
const ES_RED = /failed to fetch|networkerror|network request|load failed|sin conexión|necesitas conexión|aborted/i;
const vistasIncidencia = new Map(); // fallo → última vez, para no repetir el mismo en 10 s
let ultimoFallo = '';
let enviadas = 0;

const pantallaActual = () => document.body.dataset.vista || (usuario ? 'app' : 'acceso');

/** Envía una incidencia. Devuelve su tique; lanza error si no se pudo. */
async function enviarIncidencia(datos) {
  let token = null;
  try { token = sb && (await sb.auth.getSession()).data.session?.access_token; } catch { /* sin sesión */ }
  const r = await fetch(URL_INCIDENCIAS, {
    method: 'POST', keepalive: true,
    headers: { 'content-type': 'application/json', apikey: SUPABASE_ANON, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(datos),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || 'No se pudo enviar.'); e.estado = r.status; throw e; }
  return j.ticket;
}

/** Apunta un fallo sin que el usuario haga nada. Tipos: los de la función "incidencias". */
function reportar(tipo, error, detalle = '') {
  try {
    if (/^(localhost|127\.)/.test(location.hostname)) return; // pruebas en local
    const mensaje = String((error && error.message) || error || 'Error sin descripción').slice(0, 1000);
    if (ES_RED.test(mensaje)) tipo = 'red';
    const id = `${tipo}|${mensaje}`, ahora = Date.now();
    if (ahora - (vistasIncidencia.get(id) || 0) < 10000 || enviadas >= 30) return;
    vistasIncidencia.set(id, ahora); enviadas++;
    ultimoFallo = `${tipo}: ${mensaje}`;
    const datos = { tipo, mensaje, detalle: String(detalle || (error && error.stack) || '').slice(0, 2000), pantalla: pantallaActual(), version: APP_VERSION };
    const guardar = () => lsSet(COLA_INCIDENCIAS, [...lsGet(COLA_INCIDENCIAS, []), datos].slice(-10));
    if (tipo === 'red' || !navigator.onLine) guardar();
    else enviarIncidencia(datos).catch(e => { if (!e.estado) guardar(); });
  } catch { /* avisar nunca rompe la app */ }
}

/** Envía lo que quedó guardado sin conexión. */
async function vaciarIncidencias() {
  const cola = lsGet(COLA_INCIDENCIAS, []);
  if (!Array.isArray(cola) || !cola.length || !navigator.onLine) return;
  lsDel(COLA_INCIDENCIAS);
  for (let i = 0; i < cola.length; i++) {
    try { await enviarIncidencia(cola[i]); }
    catch (e) { if (!e.estado) { lsSet(COLA_INCIDENCIAS, [...cola.slice(i), ...lsGet(COLA_INCIDENCIAS, [])].slice(-10)); return; } }
  }
}

/** fetch del cliente de Supabase: igual que el normal, pero apunta las respuestas que indican un fallo de la app. */
async function fetchVigilado(url, opciones) {
  const r = await fetch(url, opciones);
  try {
    const ruta = new URL(typeof url === 'string' ? url : url.url || url.href).pathname;
    const deDatos = ruta.startsWith('/rest/');
    const tipo = r.status >= 500 ? 'servidor'
      : deDatos && r.status === 401 ? 'sesion'
        : deDatos && [400, 403, 404].includes(r.status) ? 'datos' : null;
    if (tipo) r.clone().text().then(t => reportar(tipo, `HTTP ${r.status} en ${ruta}`, t.slice(0, 500)), () => {});
  } catch { /* nada */ }
  return r;
}

window.addEventListener('error', e => {
  // Solo fallos de esta app: ni extensiones del navegador ni avisos inofensivos.
  if (!e.filename || !e.filename.startsWith(location.origin) || /ResizeObserver loop/.test(e.message)) return;
  reportar('codigo', e.error || e.message, `${e.filename.split('/').pop()}:${e.lineno}:${e.colno}\n${(e.error && e.error.stack) || ''}`);
});
window.addEventListener('unhandledrejection', e => {
  const m = String((e.reason && (e.reason.stack || e.reason.message)) || e.reason || '');
  if (/-extension:\/\//.test(m) || (e.reason && e.reason.name === 'AbortError')) return;
  reportar('codigo', e.reason);
});

/** "Tengo un problema": el usuario lo cuenta y recibe un número de tique. */
function pedirAyuda() {
  const pantalla = pantallaActual(), fallo = ultimoFallo;
  const texto = h('textarea', { id: 'ayuda-texto', rows: 4, maxlength: 1000, placeholder: 'Qué estabas haciendo y qué ha pasado' });
  const contacto = usuario ? null : h('input', { id: 'ayuda-contacto', type: 'email', maxlength: 200, autocomplete: 'email' });
  const zonaAviso = h('div');
  const btn = h('button', { class: 'btn primary', type: 'submit' }, 'Enviar');
  const cerrar = () => capa.remove();
  const btnCerrar = h('button', { class: 'btn', type: 'button', onclick: cerrar }, 'Cancelar');
  const form = h('form', {
    class: 'form', novalidate: true,
    onsubmit: async e => {
      e.preventDefault();
      if (texto.value.trim().length < 5) { zonaAviso.replaceChildren(aviso('error', 'Cuéntanos un poco más.')); return; }
      if (contacto && contacto.value.trim() && !correoValido(contacto.value.trim())) { zonaAviso.replaceChildren(aviso('error', 'Escribe un correo válido.')); return; }
      botonCargando(btn, true, 'Enviando…');
      try {
        const ticket = await enviarIncidencia({
          tipo: 'ayuda', mensaje: texto.value.trim(), contacto: contacto ? contacto.value.trim() : '',
          detalle: fallo ? `Último fallo: ${fallo}` : '', pantalla, version: APP_VERSION,
        });
        form.replaceChildren(aviso('ok', 'Recibido. Lo revisaremos.'),
          h('p', {}, 'Tu número de tique: ', h('strong', { class: 'mono' }, ticket)), h('div', { class: 'row end' }, btnCerrar));
        btnCerrar.textContent = 'Cerrar'; btnCerrar.focus();
      } catch (err) {
        botonCargando(btn, false);
        zonaAviso.replaceChildren(aviso('error', `${traducirError(err)} También puedes escribir a ${CONTACTO}.`));
      }
    },
  },
  h('p', { class: 'muted small' }, 'Se envía también la pantalla, la versión de la app y el último error. No escribas contraseñas.'),
  zonaAviso,
  h('label', { class: 'field' }, h('span', { class: 'field-label' }, '¿Qué ha pasado?'), h('span', { class: 'field-input' }, texto)),
  contacto ? h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Tu correo, para responderte (opcional)'), h('span', { class: 'field-input' }, contacto)) : null,
  h('div', { class: 'row end' }, btnCerrar, btn));
  const capa = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ayuda-t' },
    h('div', { class: 'card modal-card' }, h('h2', { id: 'ayuda-t' }, 'Tengo un problema'), form));
  document.body.append(capa);
  texto.focus();
}
const botonAyuda = () => h('button', { class: 'btn link', type: 'button', onclick: pedirAyuda }, 'Tengo un problema');

/* ---------- captcha ---------- */

let cargaTurnstile = null;
/** Carga el script de Turnstile solo cuando hace falta (pantallas de acceso y baja). */
function cargarTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (cargaTurnstile) return cargaTurnstile;
  cargaTurnstile = new Promise((resolve, reject) => {
    const fallo = () => { cargaTurnstile = null; reject(new Error('captcha-carga')); };
    const espera = setTimeout(fallo, 15000);
    window.alCargarTurnstile = () => { clearTimeout(espera); resolve(window.turnstile); };
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=alCargarTurnstile';
    s.async = true;
    s.onerror = () => { clearTimeout(espera); s.remove(); fallo(); };
    document.head.append(s);
  });
  return cargaTurnstile;
}

/** Pide el captcha en una ventana y devuelve el token (de un solo uso), o null si se cancela. */
async function pedirCaptcha() {
  let ts;
  try { ts = await cargarTurnstile(); } catch {
    toast('No se pudo cargar la comprobación anti-robots. Revisa tu conexión e inténtalo de nuevo.', 6000);
    return null;
  }
  return new Promise(resolve => {
    let id = null;
    const cerrar = v => { try { if (id !== null) ts.remove(id); } catch { /* ya quitado */ } capa.remove(); resolve(v); };
    const caja = h('div', { class: 'captcha-caja' });
    const capa = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' },
      h('div', { class: 'card modal-card' },
        h('p', {}, 'Comprobando que no eres un robot…'),
        caja,
        h('div', { class: 'row end' }, h('button', { class: 'btn', type: 'button', onclick: () => cerrar(null) }, 'Cancelar'))));
    document.body.append(capa);
    const oscuro = document.documentElement.dataset.theme === 'dark'
      || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches);
    try {
      id = ts.render(caja, {
        sitekey: TURNSTILE_SITEKEY, language: 'es', theme: oscuro ? 'dark' : 'light',
        callback: token => cerrar(token),
        'error-callback': () => { toast('La comprobación anti-robots ha fallado. Inténtalo de nuevo.'); },
        'expired-callback': () => { try { ts.reset(id); } catch { /* nada */ } },
      });
    } catch {
      toast('No se pudo mostrar la comprobación anti-robots.');
      cerrar(null);
    }
  });
}

/* localStorage: todo lo personal va separado por cuenta */
const clave = k => (usuario ? `${k}.${usuario.id}` : k);
function lsGet(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
}
function lsSet(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* sin almacenamiento */ } }
function lsDel(key) { try { localStorage.removeItem(key); } catch { /* nada */ } }
const LS = {
  prefs: () => clave('cap.prefs'), stats: () => clave('cap.stats'),
  session: () => clave('cap.session'), cola: () => clave('cap.cola'), perfil: () => clave('cap.perfil'),
};

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const fmt = n => (Math.round(n * 100) / 100).toLocaleString('es-ES');
const letra = i => 'ABCD'[i];
const uuid = () => (crypto.randomUUID ? crypto.randomUUID()
  : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  }));
function fechaES(iso, conHora = false) {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? iso + 'T12:00:00' : iso);
  if (isNaN(d)) return iso;
  return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric', ...(conHora ? { hour: '2-digit', minute: '2-digit' } : {}) });
}
const correoValido = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

/* ---------- IndexedDB (banco guardado en el dispositivo) ---------- */

function idb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('test-cap', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('kv');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function idbGet(key) {
  try {
    const db = await idb();
    return await new Promise((res, rej) => {
      const r = db.transaction('kv').objectStore('kv').get(key);
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  } catch { return undefined; }
}
async function idbSet(key, value) {
  try {
    const db = await idb();
    await new Promise((res, rej) => {
      const tx = db.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(value, key);
      tx.oncomplete = res; tx.onerror = () => rej(tx.error);
    });
    return true;
  } catch { return false; }
}

/* ---------- banco de preguntas ---------- */

function usarBanco(b) { banco = b; porCodigo = new Map(b.preguntas.map(q => [q.c, q])); }

let acceso = null;          // { completo, hasta, sin_caducidad } del usuario de la sesión
let ultimaSincronizacion = 0;

/**
 * Elige y actualiza el banco del dispositivo según el acceso del usuario (spec 006).
 * - Con acceso: banco completo (Supabase, tabla banco_completo). Sin acceso: la muestra gratuita.
 * - Sin conexión: usa la copia guardada y el último acceso conocido (caduca en su fecha).
 */
async function sincronizarBanco({ silencioso = true } = {}) {
  let acc = null;
  if (navigator.onLine && sb) {
    try { const { data, error } = await sb.rpc('mi_acceso'); if (!error && data) acc = data; } catch { /* sin red */ }
  }
  if (acc) lsSet(clave('cap.acceso'), acc); else acc = lsGet(clave('cap.acceso'), null);
  const completo = !!acc && acc.completo && (acc.sin_caducidad || !acc.hasta || new Date(acc.hasta) > new Date());
  acceso = { ...(acc || {}), completo };
  const tabla = completo ? 'banco_completo' : 'banco_muestra';
  const claveIdb = completo ? 'banco' : 'banco-muestra';
  if (!completo) await idbSet('banco', null); // un dispositivo sin acceso no conserva el banco completo
  let local = await idbGet(claveIdb);
  if (!local || !local.preguntas) local = null;
  let mensaje = null;
  if (navigator.onLine && sb) {
    try {
      const { data: v, error } = await sb.from(tabla).select('version').eq('activo', true).maybeSingle();
      if (error) throw error;
      const esperada = v && (completo ? v.version : v.version + '-m');
      if (v && (!local || local.version !== esperada)) {
        const { data: fila, error: e2 } = await sb.from(tabla).select('datos').eq('activo', true).single();
        if (e2) throw e2;
        const nuevo = fila.datos;
        if (!nuevo || !Array.isArray(nuevo.preguntas) || !nuevo.preguntas.length) throw new Error('banco recibido incompleto');
        if (local && !!local.muestra === !!nuevo.muestra) {
          const diff = compararBancos(local, nuevo);
          lsSet('cap.banco.ultimoCambio', { fecha: new Date().toISOString(), origen: 'actualización', diff });
          mensaje = `Banco actualizado: ${resumenCambios(diff)}.`;
        }
        await idbSet(claveIdb, nuevo);
        local = nuevo;
      } else if (!silencioso) mensaje = 'Ya tienes la última versión del banco.';
    } catch (e) {
      if (!local) throw new Error('No se pudieron descargar las preguntas: ' + traducirError(e));
      if (!silencioso) mensaje = 'No se pudo comprobar si hay preguntas nuevas: ' + traducirError(e);
    }
  } else if (!silencioso) mensaje = 'Sin conexión. Inténtalo cuando tengas internet.';
  if (!local) throw new Error('Necesitas conexión a internet para descargar las preguntas.');
  const cambia = !banco || banco.version !== local.version;
  usarBanco(local);
  ultimaSincronizacion = Date.now();
  if (mensaje && !silencioso) toast(mensaje, 6000);
  return cambia;
}

function compararBancos(viejo, nuevo) {
  const antes = new Map(viejo.preguntas.map(q => [q.c, q]));
  const despues = new Map(nuevo.preguntas.map(q => [q.c, q]));
  let nuevas = 0, eliminadas = 0, cambiaRespuesta = 0, cambiaTexto = 0;
  for (const [c, q] of despues) {
    const v = antes.get(c);
    if (!v) { nuevas++; continue; }
    if (v.r !== q.r) cambiaRespuesta++;
    else if (v.p !== q.p || v.a.join('|') !== q.a.join('|')) cambiaTexto++;
  }
  for (const c of antes.keys()) if (!despues.has(c)) eliminadas++;
  return { nuevas, eliminadas, cambiaRespuesta, cambiaTexto };
}
function resumenCambios(d) {
  const p = [];
  if (d.nuevas) p.push(`${d.nuevas} nuevas`);
  if (d.eliminadas) p.push(`${d.eliminadas} eliminadas`);
  if (d.cambiaRespuesta) p.push(`${d.cambiaRespuesta} con respuesta cambiada`);
  if (d.cambiaTexto) p.push(`${d.cambiaTexto} con texto corregido`);
  return p.length ? p.join(', ') : 'sin cambios en las preguntas';
}
async function aplicarBanco(nuevo, origen) {
  const diff = compararBancos(banco, nuevo);
  usarBanco(nuevo);
  await idbSet('banco', nuevo);
  lsSet('cap.banco.ultimoCambio', { fecha: new Date().toISOString(), origen, diff });
  return diff;
}

/* ---------- importar el ZIP oficial de .txt ---------- */

function parseTxt(texto) {
  texto = texto.replace(/\r\n?/g, '\n').replace(/^﻿/, '');
  const bloques = texto.split(/^COD:\s*/m).slice(1);
  const preguntas = [], problemas = [];
  for (const b of bloques) {
    const lineas = b.split('\n').map(l => l.trim());
    const cod = lineas[0];
    const enunciado = [], opciones = [];
    let respuesta = null, norma = '', ref = '', actual = null;
    for (const l of lineas.slice(1).filter(Boolean)) {
      const m = enunciado.length ? l.match(/^([A-D])(?:\s+(.*))?$/) : null;
      if (l.startsWith('RESPUESTA:')) { respuesta = l.split(':')[1].trim().toUpperCase().charAt(0); actual = 'R'; }
      else if (l.startsWith('NORMA:')) { norma = l.slice(6).trim(); actual = 'N'; }
      else if (l.startsWith('REFERENCIA DOCTRINAL:')) { ref = l.slice(21).trim(); actual = 'F'; }
      else if (m && respuesta === null && m[1] === letra(opciones.length)) { opciones.push(m[2] || ''); actual = m[1]; }
      else if (actual === null) enunciado.push(l);
      else if ('ABCD'.includes(actual) && respuesta === null) opciones[opciones.length - 1] = (opciones[opciones.length - 1] + ' ' + l).trim();
      else if (actual === 'N') norma += ' ' + l;
      else if (actual === 'F') ref += ' ' + l;
      else if (!opciones.length) enunciado.push(l);
    }
    const q = { c: cod, p: enunciado.join(' '), a: opciones, r: respuesta };
    if (norma) q.n = norma;
    if (ref && ref !== norma) q.f = ref;
    if (opciones.length !== 4 || !opciones.every(Boolean)) problemas.push(`COD ${cod}: ${opciones.length} opciones`);
    if (!'ABCD'.slice(0, opciones.length).includes(respuesta || '?')) problemas.push(`COD ${cod}: respuesta no válida`);
    if (!q.p) problemas.push(`COD ${cod}: sin enunciado`);
    preguntas.push(q);
  }
  return { preguntas, problemas };
}

/** Versión = hash del contenido; mismo cálculo que scripts/build_banco.py. */
function textoCanonico(preguntas) {
  return [...preguntas].sort((x, y) => (x.c < y.c ? -1 : x.c > y.c ? 1 : 0))
    .map(q => [q.c, q.o, q.p, ...q.a, q.r].join('\u001f')).join('\n');
}
async function hashTexto(s) {
  try {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 12);
  } catch { return 'local-' + Date.now(); }
}

/** Lee y valida el ZIP oficial. No cambia el banco del dispositivo. */
async function leerZip(file) {
  if (!window.JSZip) throw new Error('No se pudo cargar el lector de ZIP');
  const zip = await JSZip.loadAsync(file);
  const objetivos = [], preguntas = [], problemas = [];
  let fecha = null;
  const entradas = Object.values(zip.files).filter(f => !f.dir && /\.txt$/i.test(f.name));
  if (!entradas.length) throw new Error('El ZIP no contiene archivos .txt');
  for (const f of entradas) {
    const m = f.name.match(/Secci.n\s*([\d;]+)/i);
    const seccion = m ? m[1].replace(';', '-') : '?';
    const id = f.name.split('/').pop().replace(/\.txt$/i, '').toUpperCase();
    const r = parseTxt(await f.async('string'));
    problemas.push(...r.problemas.map(p => `${f.name}: ${p}`));
    const anterior = banco.objetivos.find(o => o.id === id);
    objetivos.push({ id, seccion, titulo: anterior ? anterior.titulo : id, n: r.preguntas.length });
    r.preguntas.forEach(q => preguntas.push({ ...q, o: id }));
    if (f.date && (!fecha || f.date > fecha)) fecha = f.date;
  }
  if (problemas.length) throw new Error(`${problemas.length} preguntas no se pudieron leer bien. Primera: ${problemas[0]}`);
  const orden = Object.keys(banco.secciones);
  objetivos.sort((a, b) => (orden.indexOf(a.seccion) - orden.indexOf(b.seccion)) || a.id.localeCompare(b.id));
  const nuevo = {
    version: await hashTexto(textoCanonico(preguntas)),
    fechaFuente: fecha ? fecha.toISOString().slice(0, 10) : null,
    generado: new Date().toISOString(), fuente: file.name, total: preguntas.length,
    secciones: banco.secciones, objetivos, preguntas,
  };
  return nuevo;
}

/* ---------- cuentas (Supabase Auth) ---------- */

function traducirError(e) {
  const m = (e && (e.message || e.error_description || e.error)) || String(e);
  const tabla = [
    [/captcha/i, 'La comprobación anti-robots no es válida o ha caducado. Inténtalo de nuevo.'],
    [/invalid login credentials/i, 'Correo o contraseña incorrectos.'],
    [/invalid totp|totp code|mfa_verification|code.*(invalid|expired)/i, 'Código incorrecto o caducado. Escribe el código que muestra ahora tu app de autenticación.'],
    [/aal2|assurance level/i, 'Esta acción necesita la verificación en dos pasos. Vuelve a iniciar sesión.'],
    [/email not confirmed/i, 'Aún no has confirmado tu correo. Revisa tu bandeja de entrada (y la de spam).'],
    [/user (is )?banned/i, 'Esta cuenta está desactivada. Contacta con el administrador.'],
    [/already registered|already been registered/i, 'Ya existe una cuenta con ese correo. Inicia sesión o recupera la contraseña.'],
    [/password should be at least|weak password|password is too weak/i, 'La contraseña es demasiado débil: usa al menos 8 caracteres con letras y números.'],
    [/over_email_send_rate_limit|email rate limit/i, 'El servidor ha enviado demasiados correos en la última hora. Inténtalo más tarde.'],
    [/for security purposes.*after/i, 'Acabas de enviar un correo a esa persona. Espera un minuto y vuelve a probar.'],
    [/rate limit|too many requests/i, 'Demasiados intentos. Espera unos minutos y vuelve a probar.'],
    [/same.*password|different from the old/i, 'La nueva contraseña debe ser distinta de la anterior.'],
    [/failed to fetch|network|load failed/i, 'Sin conexión con el servidor. Comprueba tu internet.'],
    [/expired|invalid.*(token|link)|otp/i, 'El enlace ha caducado o ya se usó. Pide uno nuevo.'],
  ];
  for (const [re, txt] of tabla) if (re.test(m)) return txt;
  return m;
}

function claveSegura(p) {
  if (p.length < 8) return 'La contraseña debe tener al menos 8 caracteres.';
  if (!/[a-zA-Z]/.test(p) || !/\d/.test(p)) return 'La contraseña debe combinar letras y números.';
  return null;
}

async function cargarPerfil() {
  const cache = lsGet(LS.perfil(), null);
  try {
    const { data, error } = await sb.from('perfiles').select('email, nombre, rol, activo, principal').eq('id', usuario.id).single();
    if (error) throw error;
    perfil = data;
    lsSet(LS.perfil(), data);
    sb.from('perfiles').update({ ultimo_acceso: new Date().toISOString() }).eq('id', usuario.id).then(() => {}, () => {});
  } catch (e) {
    if (!cache) throw e;
    perfil = cache; // sin conexión: usamos el último perfil conocido
  }
}

async function entrarConSesion(s) {
  usuario = { id: s.user.id, email: s.user.email };
  const aal = await nivelVerificacion();
  if (aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') {
    pantallaCodigoMfa(async () => {
      const { data } = await sb.auth.getSession();
      if (data.session) await entrarConSesion(data.session); else pantallaLogin();
    });
    return;
  }
  try {
    await cargarPerfil();
  } catch (e) {
    usuario = null;
    reportar('arranque', `No se pudo cargar el perfil: ${e.message}`);
    pantallaLogin({ error: 'No se pudo cargar tu perfil: ' + traducirError(e) });
    return;
  }
  if (!perfil.activo) {
    usuario = null; perfil = null; // antes de signOut, para que no salte el aviso de "sesión terminada"
    await salirDeSupabase('global');
    pantallaLogin({ error: 'Esta cuenta está desactivada. Contacta con el administrador.' });
    return;
  }
  vaciarCola();
  const guardada = lsGet(LS.session(), null);
  if (guardada && guardada.terminado) lsDel(LS.session());
  if (!banco) render(h('div', { class: 'auth-form solo' }, h('div', { class: 'auth-card' },
    h('h2', {}, 'Preparando las preguntas…'), h('p', { class: 'muted' }, 'La primera vez tarda unos segundos.'))));
  try { await sincronizarBanco(); }
  catch (e) { return errorFatal('No se pudieron cargar las preguntas', e.message, 'preguntas'); }
  const pendiente = lsGet(LS.session(), null);
  if (pendiente && Array.isArray(pendiente.ids) && pendiente.ids.some(c => !porCodigo.has(c))) {
    lsDel(LS.session()); // test empezado con preguntas que este banco ya no tiene (p. ej. acceso caducado)
  }
  pantallaInicio();
}

// supabase-js NO lanza ni borra la sesión local si el servidor no responde (sin red): devuelve { error }.
// Por eso, si falla, se borra a mano la copia local; si no, al recargar la app volvería a entrar.
async function salirDeSupabase(alcance) {
  let error = null;
  try { ({ error } = await sb.auth.signOut({ scope: alcance })); } catch (e) { error = e; }
  if (error) { lsDel('cap-auth'); lsDel('cap-auth-code-verifier'); }
}

async function cerrarSesion() {
  pararTimer();
  // Administradores: revoca TODAS sus sesiones en el servidor (no tienen límite de dispositivos,
  // así que un refresh token copiado seguiría vivo). Usuarios normales: solo este dispositivo.
  const alcance = esAdmin() ? 'global' : 'local';
  session = null;
  usuario = null; perfil = null;
  await salirDeSupabase(alcance);
  pantallaLogin({ info: 'Has cerrado sesión.' });
}

/* ---------- verificación en dos pasos (TOTP) ---------- */

async function nivelVerificacion() {
  try { const { data } = await sb.auth.mfa.getAuthenticatorAssuranceLevel(); return data || {}; } catch { return {}; }
}

async function factoresTotp() {
  const { data, error } = await sb.auth.mfa.listFactors();
  if (error) throw error;
  return { verificados: data.totp || [], todos: data.all || [] };
}

/** Pide el código de 6 dígitos y, si es correcto, sigue con `continuar`. */
function pantallaCodigoMfa(continuar) {
  pararTimer();
  const btn = h('button', { class: 'btn primary block', type: 'submit' }, 'Verificar');
  const zonaAviso = h('div');
  const form = h('form', {
    class: 'form', novalidate: true,
    onsubmit: async e => {
      e.preventDefault();
      if (btn.disabled) return; // ya hay una comprobación en marcha
      const codigo = form.codigo.value.replace(/\s/g, '');
      if (!/^\d{6}$/.test(codigo)) { zonaAviso.replaceChildren(aviso('error', 'El código tiene 6 números.')); return; }
      botonCargando(btn, true, 'Verificando…');
      try {
        const { verificados } = await factoresTotp();
        if (!verificados.length) { await continuar(); return; }
        const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: verificados[0].id, code: codigo });
        if (error) throw error;
        await continuar();
      } catch (err) {
        botonCargando(btn, false);
        pausaTrasError(btn);
        form.codigo.value = '';
        zonaAviso.replaceChildren(aviso('error', traducirError(err)));
      }
    },
  },
  zonaAviso,
  campo('codigo', 'Código de 6 dígitos', { type: 'text', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 7, pattern: '[0-9 ]*', required: true }),
  btn);
  render(marcoAcceso('Verificación en dos pasos', 'Abre tu app de autenticación y escribe el código de Test CAP.',
    form,
    h('p', { class: 'auth-alt' },
      h('button', { class: 'btn link', type: 'button', onclick: cerrarSesion }, 'Cerrar sesión'))));
  setTimeout(() => form.codigo && form.codigo.focus(), 50);
}

/** Tarjeta de "Mi cuenta" para activar o desactivar la verificación. */
async function seccionMfa(zona) {
  zona.replaceChildren(h('p', { class: 'muted small' }, 'Comprobando…'));
  let f;
  try { f = await factoresTotp(); } catch (e) { zona.replaceChildren(aviso('error', traducirError(e))); return; }
  const admin = esAdmin();
  if (f.verificados.length) {
    const factor = f.verificados[0];
    const btn = h('button', { class: 'btn danger', type: 'button' }, 'Desactivar');
    btn.addEventListener('click', async () => {
      const texto = esPrincipal()
        ? '¿Desactivar la verificación en dos pasos? Perderás el acceso al panel de administración hasta que la vuelvas a activar.'
        : '¿Desactivar la verificación en dos pasos? Tu cuenta quedará protegida solo con la contraseña.';
      if (!(await confirmar(texto, 'Desactivar', 'Cancelar', true))) return;
      botonCargando(btn, true);
      const { error } = await sb.auth.mfa.unenroll({ factorId: factor.id });
      if (error) { botonCargando(btn, false); toast(traducirError(error), 6000); return; }
      await sb.auth.refreshSession().catch(() => {});
      toast('Verificación en dos pasos desactivada.');
      seccionMfa(zona);
    });
    zona.replaceChildren(
      h('div', { class: 'spread' },
        h('div', {}, h('span', { class: 'pill pill-ok' }, 'Activada'),
          h('p', { class: 'muted small', style: 'margin-top:8px' }, `Desde el ${fechaES(factor.created_at)}. Al iniciar sesión se pide el código de tu app de autenticación.`)),
        btn));
    return;
  }
  // Solo los administradores pueden activarla; a un usuario normal sin verificación no se le muestra.
  if (!admin) { const tarjeta = zona.closest('section'); if (tarjeta) tarjeta.remove(); return; }
  const btn = h('button', { class: 'btn primary', type: 'button' }, 'Activar');
  btn.addEventListener('click', () => activarMfa(zona, f.todos));
  zona.replaceChildren(
    aviso('info', 'Protege el panel de administración aunque alguien consiga tu contraseña.'),
    h('p', { class: 'small' }, 'Además de la contraseña, al entrar se pedirá un código de 6 números que cambia cada 30 segundos en una app de autenticación (Google Authenticator, Microsoft Authenticator o Aegis).'),
    h('div', { class: 'row' }, btn));
}

async function activarMfa(zona, todos) {
  zona.replaceChildren(h('p', { class: 'muted small' }, 'Preparando…'));
  // Un intento anterior sin terminar deja un factor "unverified": se borra antes de empezar.
  for (const f of todos.filter(x => x.status !== 'verified')) await sb.auth.mfa.unenroll({ factorId: f.id }).catch(() => {});
  const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'App de autenticación' });
  if (error) { zona.replaceChildren(aviso('error', traducirError(error))); return; }
  const { id, totp } = data;
  const claveLegible = totp.secret.replace(/(.{4})/g, '$1 ').trim();
  const claveTxt = h('code', { class: 'clave-totp' }, claveLegible);
  const btnCopiar = h('button', { class: 'btn sm', type: 'button' }, 'Copiar clave');
  btnCopiar.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(totp.secret); toast('Clave copiada.'); }
    catch {
      const r = document.createRange(); r.selectNodeContents(claveTxt);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
      toast('Mantén pulsado para copiar la clave seleccionada.');
    }
  });
  const btnVerif = h('button', { class: 'btn primary', type: 'submit' }, 'Activar');
  const zonaAviso = h('div');
  const form = h('form', {
    class: 'form', novalidate: true,
    onsubmit: async e => {
      e.preventDefault();
      if (btnVerif.disabled) return; // ya hay una comprobación en marcha
      const codigo = form.codigo.value.replace(/\s/g, '');
      if (!/^\d{6}$/.test(codigo)) { zonaAviso.replaceChildren(aviso('error', 'El código tiene 6 números.')); return; }
      botonCargando(btnVerif, true, 'Comprobando…');
      const { error: err } = await sb.auth.mfa.challengeAndVerify({ factorId: id, code: codigo });
      if (err) {
        botonCargando(btnVerif, false);
        pausaTrasError(btnVerif);
        form.codigo.value = '';
        zonaAviso.replaceChildren(aviso('error', traducirError(err)));
        return;
      }
      toast('Verificación en dos pasos activada.', 5000);
      seccionMfa(zona);
    },
  }, zonaAviso,
  campo('codigo', 'Código que muestra la app', { type: 'text', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 7, pattern: '[0-9 ]*' }),
  h('div', { class: 'row end' },
    h('button', {
      class: 'btn', type: 'button',
      onclick: async () => { await sb.auth.mfa.unenroll({ factorId: id }).catch(() => {}); seccionMfa(zona); },
    }, 'Cancelar'),
    btnVerif));

  zona.replaceChildren(
    h('ol', { class: 'steps' },
      h('li', {}, 'Instala una app de autenticación si no tienes ninguna: Google Authenticator, Microsoft Authenticator o Aegis.'),
      h('li', {}, 'Añade Test CAP a la app:',
        h('div', { class: 'row', style: 'margin:8px 0' },
          h('a', { class: 'btn', href: totp.uri }, 'Abrir en la app de autenticación')),
        h('div', { class: 'small muted' }, 'Si el botón no abre la app, añade la cuenta a mano con esta clave:'),
        h('div', { class: 'row', style: 'margin-top:6px' }, claveTxt, btnCopiar)),
      h('li', {}, 'Guarda la clave en un lugar seguro: te servirá si cambias de móvil.'),
      h('li', {}, 'Escribe el código de 6 números que aparece en la app.')),
    h('details', { class: 'small' }, h('summary', {}, 'Tengo la app en otro dispositivo (código QR)'),
      h('img', { class: 'qr', src: totp.qr_code, alt: 'Código QR para la app de autenticación', width: 180, height: 180 })),
    form);
}

/* ---------- pantallas de acceso ---------- */

function campo(id, etiqueta, attrs = {}) {
  const input = h('input', { id, name: id, ...attrs });
  let extra = null;
  if (attrs.type === 'password') {
    extra = h('button', {
      class: 'ver-clave', type: 'button', 'aria-label': 'Mostrar u ocultar contraseña',
      onclick: () => { input.type = input.type === 'password' ? 'text' : 'password'; },
    }, icono('ojo'));
  }
  return h('label', { class: 'field' }, h('span', { class: 'field-label' }, etiqueta),
    h('span', { class: 'field-input' }, input, extra));
}

function marcoAcceso(titulo, subtitulo, ...contenido) {
  return h('div', { class: 'auth' },
    h('aside', { class: 'auth-brand' },
      h('div', { class: 'auth-brand-inner' },
        h('img', { src: 'icons/icon-192.png', alt: '', width: 56, height: 56, class: 'auth-logo' }),
        h('p', { class: 'eyebrow' }, 'Certificado de Aptitud Profesional'),
        h('h1', { class: 'auth-claim' }, 'Prepara el CAP con el banco oficial de preguntas'),
        h('ul', { class: 'auth-points' },
          h('li', {}, `${banco ? (banco.totalCompleto || banco.total).toLocaleString('es-ES') : 'Más de 8.000'} preguntas del banco público del Ministerio`),
          h('li', {}, 'Mercancías y viajeros, con simulacros de 100 preguntas'),
          h('li', {}, 'Tu progreso guardado en todos tus dispositivos'))),
      h('div', { class: 'road', 'aria-hidden': 'true' })),
    h('section', { class: 'auth-form' },
      h('div', { class: 'auth-card' },
        h('h2', { class: 'auth-title' }, titulo),
        subtitulo ? h('p', { class: 'muted' }, subtitulo) : null,
        ...contenido,
        h('p', { class: 'auth-alt small' }, botonAyuda()),
        // Play Store (política de información gubernamental): dejar claro que no es una app oficial.
        avisoOrigen())));
}

function aviso(tipo, texto) { return texto ? h('div', { class: `alert ${tipo}`, role: tipo === 'error' ? 'alert' : 'status' }, texto) : null; }

function botonCargando(btn, cargando, texto) {
  btn.disabled = cargando;
  if (cargando) { btn.dataset.txt = btn.textContent; btn.textContent = texto || 'Un momento…'; }
  else if (btn.dataset.txt) btn.textContent = btn.dataset.txt;
}

/** Tras un código incorrecto: deja el botón bloqueado unos segundos para que no se reenvíe
 *  el mismo código pulsando varias veces seguidas. */
function pausaTrasError(btn, segundos = 3) {
  btn.disabled = true;
  setTimeout(() => { btn.disabled = false; }, segundos * 1000);
}

function pantallaLogin({ error, info, email = '' } = {}) {
  pararTimer();
  const btn = h('button', { class: 'btn primary block', type: 'submit' }, 'Iniciar sesión');
  const zonaAviso = h('div', {}, aviso('error', error), aviso('info', info));
  const form = h('form', {
    class: 'form', novalidate: true,
    onsubmit: async e => {
      e.preventDefault();
      const correo = form.email.value.trim().toLowerCase();
      const pass = form.password.value;
      if (!correoValido(correo) || !pass) { zonaAviso.replaceChildren(aviso('error', 'Escribe tu correo y tu contraseña.')); return; }
      const captchaToken = await pedirCaptcha();
      if (!captchaToken) return;
      botonCargando(btn, true, 'Entrando…');
      const { data, error: err } = await sb.auth.signInWithPassword({ email: correo, password: pass, options: { captchaToken } });
      botonCargando(btn, false);
      if (err) {
        const txt = traducirError(err);
        reportar('login', err);
        zonaAviso.replaceChildren(aviso('error', txt));
        if (/confirmado/.test(txt)) {
          zonaAviso.append(h('button', {
            class: 'btn link', type: 'button',
            onclick: async () => {
              const tk = await pedirCaptcha();
              if (!tk) return;
              const { error: e2 } = await sb.auth.resend({ type: 'signup', email: correo, options: { emailRedirectTo: redirectApp(), captchaToken: tk } });
              toast(e2 ? traducirError(e2) : 'Te hemos reenviado el correo de confirmación.');
            },
          }, 'Reenviar correo de confirmación'));
        }
        return;
      }
      await entrarConSesion(data.session);
    },
  },
  zonaAviso,
  campo('email', 'Correo electrónico', { type: 'email', autocomplete: 'email', inputmode: 'email', required: true, value: email }),
  campo('password', 'Contraseña', { type: 'password', autocomplete: 'current-password', required: true }),
  h('p', { class: 'hint' }, 'Tu cuenta solo puede estar abierta en un dispositivo: al entrar aquí se cierra en el otro.'),
  h('div', { class: 'row spread-row' },
    h('span'),
    h('button', { class: 'btn link', type: 'button', onclick: () => pantallaRecuperar(form.email.value.trim()) }, '¿Has olvidado la contraseña?')),
  btn);

  render(marcoAcceso('Iniciar sesión', 'Entra con tu cuenta para hacer tests y guardar tu progreso.',
    form,
    h('p', { class: 'auth-alt' }, '¿No tienes cuenta? Se entra solo por invitación: pídesela a tu administrador.'),
    h('p', { class: 'auth-alt small' }, h('a', { href: 'privacidad.html' }, 'Política de privacidad'), ' · ',
      h('a', { href: 'aviso-legal.html' }, 'Aviso legal'))));
}

function pantallaRegistro(email = '') {
  const btn = h('button', { class: 'btn primary block', type: 'submit' }, 'Crear cuenta');
  const zonaAviso = h('div');
  const acepto = h('input', { type: 'checkbox', id: 'acepto', required: true });
  const form = h('form', {
    class: 'form', novalidate: true,
    onsubmit: async e => {
      e.preventDefault();
      const nombre = form.nombre.value.trim();
      const correo = form.email.value.trim().toLowerCase();
      const pass = form.password.value;
      const err = !nombre ? 'Escribe tu nombre.'
        : !correoValido(correo) ? 'Escribe un correo válido.'
          : claveSegura(pass) || (pass !== form.password2.value ? 'Las contraseñas no coinciden.' : null)
            || (!acepto.checked ? 'Acepta las condiciones para continuar.' : null);
      if (err) { zonaAviso.replaceChildren(aviso('error', err)); return; }
      const captchaToken = await pedirCaptcha();
      if (!captchaToken) return;
      botonCargando(btn, true, 'Creando cuenta…');
      const { data, error } = await sb.auth.signUp({
        email: correo, password: pass, options: { data: { nombre }, emailRedirectTo: redirectApp(), captchaToken },
      });
      botonCargando(btn, false);
      if (error) { zonaAviso.replaceChildren(aviso('error', traducirError(error))); return; }
      if (data.session) { await entrarConSesion(data.session); return; }
      render(marcoAcceso('Revisa tu correo', null,
        aviso('ok', `Te hemos enviado un enlace a ${correo} para confirmar la cuenta. Ábrelo y después inicia sesión.`),
        h('p', { class: 'muted small' }, 'Si no lo ves en unos minutos, mira en la carpeta de spam.'),
        h('button', { class: 'btn primary block', type: 'button', onclick: () => pantallaLogin({ email: correo }) }, 'Ir a iniciar sesión')));
    },
  },
  zonaAviso,
  campo('nombre', 'Nombre', { type: 'text', autocomplete: 'name', maxlength: 80, required: true }),
  campo('email', 'Correo electrónico', { type: 'email', autocomplete: 'email', inputmode: 'email', required: true, value: email }),
  campo('password', 'Contraseña', { type: 'password', autocomplete: 'new-password', required: true, minlength: 8 }),
  h('p', { class: 'hint' }, 'Mínimo 8 caracteres, con letras y números.'),
  campo('password2', 'Repite la contraseña', { type: 'password', autocomplete: 'new-password', required: true }),
  h('label', { class: 'check' }, acepto,
    h('span', { class: 'small' }, 'He leído y acepto la ',
      h('a', { href: 'privacidad.html', target: '_blank', rel: 'noopener' }, 'política de privacidad'),
      ': se guardan mi correo, mi nombre y mis resultados para usar la app.')),
  btn);

  render(marcoAcceso('Crear cuenta', 'Es gratis. Solo necesitas un correo.',
    form,
    h('p', { class: 'auth-alt' }, '¿Ya tienes cuenta? ',
      h('button', { class: 'btn link', type: 'button', onclick: () => pantallaLogin({ email: form.email.value.trim() }) }, 'Inicia sesión'))));
}

function pantallaRecuperar(email = '') {
  const btn = h('button', { class: 'btn primary block', type: 'submit' }, 'Enviar enlace');
  const zonaAviso = h('div');
  const form = h('form', {
    class: 'form', novalidate: true,
    onsubmit: async e => {
      e.preventDefault();
      const correo = form.email.value.trim().toLowerCase();
      if (!correoValido(correo)) { zonaAviso.replaceChildren(aviso('error', 'Escribe un correo válido.')); return; }
      const captchaToken = await pedirCaptcha();
      if (!captchaToken) return;
      botonCargando(btn, true, 'Enviando…');
      const { error } = await sb.auth.resetPasswordForEmail(correo, { redirectTo: redirectApp(), captchaToken });
      botonCargando(btn, false);
      if (error && /rate|conexión|fetch/i.test(traducirError(error) + error.message)) {
        zonaAviso.replaceChildren(aviso('error', traducirError(error))); return;
      }
      // Mismo mensaje exista o no la cuenta, para no revelar qué correos están registrados.
      zonaAviso.replaceChildren(aviso('ok', `Si existe una cuenta con ${correo}, recibirás un enlace para crear una contraseña nueva.`));
    },
  },
  zonaAviso,
  campo('email', 'Correo electrónico', { type: 'email', autocomplete: 'email', inputmode: 'email', required: true, value: email }),
  btn);
  render(marcoAcceso('Recuperar contraseña', 'Te enviaremos un enlace a tu correo para crear una contraseña nueva.',
    form,
    h('p', { class: 'auth-alt' },
      h('button', { class: 'btn link', type: 'button', onclick: () => pantallaLogin({ email: form.email.value.trim() }) }, '← Volver a iniciar sesión'))));
}

/** Enlace de Test CAP (spec 012): #token_hash=…&type=invite|recovery. Lo que va tras # no llega a ningún servidor. */
function leerEnlaceAcceso() {
  const p = new URLSearchParams(location.hash.slice(1));
  const token = p.get('token_hash'), tipo = p.get('type');
  if (token === null) return null;
  return { token, tipo, valido: /^[A-Za-z0-9_-]{20,200}$/.test(token) && ['invite', 'recovery'].includes(tipo) };
}

const montarEnlaceAcceso = (token, tipo) => `${redirectApp()}#${new URLSearchParams({ token_hash: token, type: tipo })}`;
const borrarEnlaceDeLaBarra = () => history.replaceState(null, '', location.pathname + location.search);

/** Aceptar una invitación o un cambio de contraseña. El enlace se gasta al pulsar el botón, nunca al abrir la página:
 *  las vistas previas (WhatsApp) y los antivirus de correo abren los enlaces y antes los dejaban inservibles. */
function pantallaAceptarEnlace({ token, tipo }, correoAbierto = '') {
  const invitacion = tipo === 'invite';
  const textoBoton = invitacion ? 'Aceptar invitación' : 'Continuar';
  const zonaAviso = h('div');
  const btn = h('button', { class: 'btn primary block', type: 'button', id: 'btn-aceptar-enlace' }, textoBoton);
  btn.addEventListener('click', async () => {
    zonaAviso.replaceChildren();
    botonCargando(btn, true);
    let data, error;
    try { ({ data, error } = await sb.auth.verifyOtp({ token_hash: token, type: tipo })); } catch (e) { error = e; }
    botonCargando(btn, false);
    if (error || !data || !data.session) {
      reportar('enlace', error || 'El enlace no abrió sesión');
      // 4xx (menos 429): el enlace ya no sirve. Sin conexión, límite o fallo del servidor: se puede reintentar.
      const gastado = !error || (error.status >= 400 && error.status < 500 && error.status !== 429);
      if (!gastado) { zonaAviso.replaceChildren(aviso('error', traducirError(error))); return; }
      borrarEnlaceDeLaBarra();
      const desactivada = error && /banned/i.test(error.message || '');
      pantallaLogin({ error: desactivada ? traducirError(error)
        : 'El enlace ha caducado o ya se usó. Si ya creaste tu contraseña, inicia sesión; si no, pide otro a tu administrador.' });
      return;
    }
    borrarEnlaceDeLaBarra();
    if (invitacion) {
      // Se recuerda por si cierra la app sin crear la contraseña.
      lsSet('cap.claveInvitacionPendiente', data.session.user.id);
      pantallaNuevaClave(true);
    } else { enRecuperacion = true; irANuevaClave(); }
  });
  render(marcoAcceso(invitacion ? 'Te han invitado a Test CAP' : 'Crea tu contraseña',
    invitacion ? 'Acepta la invitación y elige tu contraseña para empezar.' : 'Pulsa el botón y elige la contraseña con la que entrarás.',
    correoAbierto ? aviso('info', `En este dispositivo está abierta la cuenta ${correoAbierto}. Si continúas, se cerrará aquí.`) : null,
    h('div', { class: 'form' }, zonaAviso, btn),
    h('p', { class: 'auth-alt small' }, 'El enlace sirve una sola vez. Si no lo esperabas, cierra esta página.')));
}

/** Nueva contraseña: tras un enlace de recuperación o, con `invitacion`, la primera vez que entra un invitado. */
function pantallaNuevaClave(invitacion = false) {
  const btn = h('button', { class: 'btn primary block', type: 'submit' }, invitacion ? 'Crear contraseña y entrar' : 'Guardar contraseña');
  const zonaAviso = h('div');
  const form = h('form', {
    class: 'form', novalidate: true,
    onsubmit: async e => {
      e.preventDefault();
      const pass = form.password.value;
      const err = claveSegura(pass) || (pass !== form.password2.value ? 'Las contraseñas no coinciden.' : null);
      if (err) { zonaAviso.replaceChildren(aviso('error', err)); return; }
      botonCargando(btn, true, 'Guardando…');
      const { error } = await sb.auth.updateUser({ password: pass });
      botonCargando(btn, false);
      if (error) { zonaAviso.replaceChildren(aviso('error', traducirError(error))); return; }
      enRecuperacion = false;
      lsDel('cap.claveInvitacionPendiente');
      toast(invitacion ? 'Contraseña creada. ¡Bienvenido!' : 'Contraseña cambiada.');
      const { data } = await sb.auth.getSession();
      if (data.session) await entrarConSesion(data.session); else pantallaLogin({ info: 'Contraseña cambiada. Inicia sesión.' });
    },
  },
  zonaAviso,
  campo('password', 'Nueva contraseña', { type: 'password', autocomplete: 'new-password', required: true }),
  h('p', { class: 'hint' }, 'Mínimo 8 caracteres, con letras y números.'),
  campo('password2', 'Repite la contraseña', { type: 'password', autocomplete: 'new-password', required: true }),
  btn);
  render(invitacion
    ? marcoAcceso('Crea tu contraseña', 'Te han invitado a Test CAP. Elige la contraseña con la que entrarás a partir de ahora.', form,
      h('p', { class: 'auth-alt' }, h('button', { class: 'btn link', type: 'button', onclick: cerrarSesion }, 'Ahora no')))
    : marcoAcceso('Nueva contraseña', 'Escribe la contraseña que quieres usar a partir de ahora.', form));
}

/* ---------- la cuenta sigue existiendo y activa ---------- */

let comprobandoCuenta = false;
let hayMiEstado = true; // falso si la base de datos aún no tiene mi_estado() (migración 012)

/** Pregunta al servidor si la cuenta sigue existiendo y activa; si no, cierra la sesión en este dispositivo. */
async function comprobarCuentaViva() {
  if (!usuario || comprobandoCuenta || !navigator.onLine || !sb) return;
  comprobandoCuenta = true;
  try {
    const motivo = await motivoDeSalida();
    if (motivo === undefined) return;
    if (motivo) { await expulsar(motivo); return; }
    if (Date.now() - ultimaSincronizacion > 30 * 60 * 1000 && (!session || session.terminado)) {
      const antes = acceso && acceso.completo;
      const cambia = await sincronizarBanco().catch(() => false);
      if ((cambia || antes !== (acceso && acceso.completo)) && usuario && (!session || session.terminado)) pantallaInicio();
    }
  } finally { comprobandoCuenta = false; }
}

/** Por qué hay que sacar al usuario: texto, null si todo va bien o undefined si no se pudo saber. Una sola petición (spec 010). */
async function motivoDeSalida() {
  if (!hayMiEstado) return motivoDeSalidaAnterior();
  const { data, error, status } = await sb.rpc('mi_estado');
  if (error) {
    if (error.code === 'PGRST202') hayMiEstado = false;
    // Token rechazado: se confirma antes de expulsar. Sin conexión o fallo del servidor: no se expulsa a nadie por eso.
    else if (![401, 403].includes(status)) return undefined;
    return motivoDeSalidaAnterior();
  }
  if (!data) return undefined;
  if (data.cuenta === 'eliminada') return 'Tu cuenta ha sido eliminada.';
  if (data.cuenta === 'desactivada') return 'Tu cuenta ha sido desactivada. Contacta con el administrador.';
  // Spec 007: 1 dispositivo por cuenta. Si se ha entrado en otro, esta sesión ya no existe.
  return data.sesion === false ? MOTIVO_OTRO_DISPOSITIVO : null;
}

/** Lo mismo con tres peticiones: si falta la migración 012 o para confirmar un token rechazado. */
async function motivoDeSalidaAnterior() {
  const { error } = await sb.auth.getUser();
  if (error) {
    // Sin conexión o fallo del servidor: no se expulsa a nadie por eso.
    if (![401, 403, 404].includes(error.status) && !/not exist|not found|banned/i.test(error.message || '')) return undefined;
    // Sesión borrada (otro dispositivo o cierre por el admin) frente a cuenta eliminada o desactivada.
    return (error.code === 'session_not_found' || /session not found/i.test(error.message || ''))
      ? MOTIVO_OTRO_DISPOSITIVO
      : 'Tu cuenta ya no está disponible. Si crees que es un error, contacta con el administrador.';
  }
  const { data: p, error: e2 } = await sb.from('perfiles').select('activo').eq('id', usuario.id).maybeSingle();
  if (e2) return undefined;
  if (!p) return 'Tu cuenta ha sido eliminada.';
  if (!p.activo) return 'Tu cuenta ha sido desactivada. Contacta con el administrador.';
  const { data: vigente, error: e3 } = await sb.rpc('mi_sesion_vigente');
  return !e3 && vigente === false ? MOTIVO_OTRO_DISPOSITIVO : null;
}

const MOTIVO_OTRO_DISPOSITIVO = 'Se ha cerrado la sesión en este dispositivo porque tu cuenta se ha abierto en otro '
  + '(o la ha cerrado el administrador). Vuelve a iniciar sesión para usarla aquí: se cerrará en el otro.';

async function expulsar(motivo) {
  pararTimer();
  session = null; usuario = null; perfil = null; // antes de signOut, para que no salte otro aviso
  await salirDeSupabase('local');
  pantallaLogin({ error: motivo });
}

setInterval(() => { if (document.visibilityState === 'visible') comprobarCuentaViva(); }, 5 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') comprobarCuentaViva(); });
window.addEventListener('online', comprobarCuentaViva);

/* ---------- cabecera y menú de cuenta ---------- */

function iniciales() {
  const base = (perfil && perfil.nombre) || (usuario && usuario.email) || '?';
  return base.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map(s => s[0].toUpperCase()).join('');
}

function pintarCabecera() {
  const zona = document.getElementById('cuenta');
  if (!zona) return;
  if (!usuario || !perfil) { zona.replaceChildren(); document.body.classList.add('sin-sesion'); return; }
  document.body.classList.remove('sin-sesion');
  const menu = h('div', { class: 'menu hidden', role: 'menu' },
    h('div', { class: 'menu-head' },
      h('strong', {}, perfil.nombre || 'Sin nombre'),
      h('span', { class: 'muted small' }, usuario.email),
      esAdmin() ? h('span', { class: 'pill pill-admin' }, nombreRol()) : null),
    h('button', { type: 'button', role: 'menuitem', onclick: () => irA(pantallaInicio) }, icono('examen'), 'Tests'),
    h('button', { type: 'button', role: 'menuitem', onclick: () => irA(pantallaHistorial) }, icono('historial'), 'Mi historial'),
    h('button', { type: 'button', role: 'menuitem', onclick: () => irA(pantallaPerfil) }, icono('perfil'), 'Mi cuenta'),
    esAdmin() ? h('button', { type: 'button', role: 'menuitem', onclick: () => irA(() => pantallaAdmin('resumen')) }, icono('usuarios'), 'Administración') : null,
    h('hr'),
    h('button', { type: 'button', role: 'menuitem', class: 'menu-danger', onclick: () => irA(cerrarSesion) }, icono('salir'), 'Cerrar sesión'));
  const boton = h('button', {
    class: 'avatar', type: 'button', 'aria-haspopup': 'menu', 'aria-label': 'Menú de cuenta',
    onclick: e => { e.stopPropagation(); menu.classList.toggle('hidden'); },
  }, iniciales());
  zona.replaceChildren(boton, menu);
  pintarBarraInferior();
}

/** Barra inferior (Inicio, Tests, Progreso, Mi cuenta). Se ve solo en esas pantallas (CSS con body[data-vista]). */
function pintarBarraInferior() {
  let barra = document.getElementById('nav-inferior');
  if (!barra) { barra = h('nav', { id: 'nav-inferior', class: 'nav-inferior', 'aria-label': 'Navegación principal' }); document.body.append(barra); }
  const actual = document.body.dataset.vista;
  const item = (clave, ico, texto, fn) => h('button', {
    type: 'button', class: 'nav-item', 'aria-current': actual === clave ? 'page' : null, onclick: () => irA(fn),
  }, icono(ico), h('span', {}, texto));
  barra.replaceChildren(
    item('inicio', 'inicio', 'Inicio', pantallaInicio),
    item('tests', 'examen', 'Tests', () => pantallaInicio(true)),
    item('progreso', 'grafico', 'Progreso', pantallaHistorial),
    item('cuenta', 'perfil', 'Mi cuenta', pantallaPerfil));
}
const cerrarMenus = () => document.querySelectorAll('.menu').forEach(m => m.classList.add('hidden'));
document.addEventListener('click', cerrarMenus);
document.addEventListener('keydown', e => { if (e.key === 'Escape') cerrarMenus(); });

async function irA(fn) {
  if (session && !session.terminado &&
    !(await confirmar('Tienes un test en curso. Queda guardado y podrás continuarlo después. ¿Salir?', 'Salir'))) return;
  pararTimer();
  session = null;
  fn();
}

/* ---------- preferencias y estadísticas locales ---------- */

function prefs() { return { tipo: null, puntuacion: { ...PUNTUACION_DEFECTO }, ...lsGet(LS.prefs(), {}) }; }
function guardarPref(k, v) { const p = prefs(); p[k] = v; lsSet(LS.prefs(), p); }
function objetivosDe(secciones) { return banco.objetivos.filter(o => secciones.includes(o.seccion)); }
function preguntasDe(objIds) { const set = new Set(objIds); return banco.preguntas.filter(q => set.has(q.o)); }

function registrarStats(ses) {
  const stats = lsGet(LS.stats(), {});
  for (const c of ses.ids) {
    const resp = ses.respuestas[c];
    const q = porCodigo.get(c);
    if (!resp || !q) continue;
    const s = stats[c] || { ok: 0, ko: 0 };
    if (resp === q.r) s.ok++; else s.ko++;
    s.ultima = resp === q.r ? 'ok' : 'ko';
    stats[c] = s;
  }
  lsSet(LS.stats(), stats);
}
function falladasDe(tipo) {
  const stats = lsGet(LS.stats(), {});
  const t = TIPOS[tipo];
  const objs = new Set(objetivosDe([...t.obligatorias, ...t.complementarias]).map(o => o.id));
  return banco.preguntas.filter(q => objs.has(q.o) && stats[q.c] && stats[q.c].ultima === 'ko');
}

/* ---------- resultados en el servidor (con cola sin conexión) ---------- */

function encolarResultado(fila) {
  const cola = lsGet(LS.cola(), []);
  cola.push(fila);
  lsSet(LS.cola(), cola.slice(-200));
  vaciarCola();
}
let vaciando = false;
async function vaciarCola() {
  if (vaciando || !usuario || !navigator.onLine) return;
  vaciando = true;
  try {
    let cola = lsGet(LS.cola(), []);
    while (cola.length) {
      const { error } = await sb.from('resultados').insert(cola[0]);
      if (error && error.code !== '23505') break; // 23505 = ya estaba guardado
      cola = cola.slice(1);
      lsSet(LS.cola(), cola);
    }
  } finally { vaciando = false; }
}
window.addEventListener('online', vaciarCola);

/* ---------- pantalla de inicio ---------- */

/** Cita de la fuente exigida por el Ministerio y aviso de app no oficial (Play Store). */
function avisoOrigen() {
  const fecha = banco && banco.fechaFuente ? ` Última actualización de los datos: ${fechaES(banco.fechaFuente)}.` : '';
  return h('p', { class: 'aviso-legal small muted' },
    `${ORIGEN_DATOS} (`, h('a', { href: URL_FUENTE_PREGUNTAS, target: '_blank', rel: 'noopener' }, 'banco público de preguntas del CAP'),
    `).${fecha} Test CAP es una app independiente: el Ministerio no participa en ella, ni la patrocina ni la respalda.`);
}

/** Aviso de versión de prueba (spec 006). Con acceso completo no se muestra nada. */
function tarjetaAcceso() {
  if (!banco || !banco.muestra) return null;
  const total = (banco.totalCompleto || 0).toLocaleString('es-ES');
  return h('section', { class: 'card card-accent' },
    h('div', { class: 'spread' }, h('h2', {}, 'Versión de prueba'), h('span', { class: 'pill' }, `${banco.total} de ${total} preguntas`)),
    h('p', { class: 'small' }, `Puedes probar todos los modos con ${banco.total} preguntas de muestra. `,
      PAGOS_ACTIVOS ? 'Desbloquea el banco completo para prepararte de verdad.'
        : 'Para usar el banco completo, pide acceso al administrador.'),
    PAGOS_ACTIVOS
      ? h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => irA(pantallaComprar) },
        `Desbloquear por ${PRECIO_TEXTO} (${MESES_ACCESO} meses)`))
      : h('p', { class: 'muted small' }, 'Escribe a ', h('a', { href: `mailto:${CONTACTO}` }, CONTACTO),
        ' indicando el correo con el que te registraste.'));
}

/**
 * Antes de pagar (spec 006): el cliente pide empezar ya y reconoce que pierde el derecho de desistimiento
 * (art. 103.m del TRLGDCU, contenido digital). Sin marcar las dos casillas no se puede ir al pago.
 * La aceptación viaja al pedido del proveedor de pago (datos personalizados) y queda guardada con la compra.
 */
function pantallaComprar() {
  pararTimer();
  const condiciones = h('input', { type: 'checkbox', id: 'acepto-condiciones' });
  const renuncia = h('input', { type: 'checkbox', id: 'acepto-renuncia' });
  const btnPagar = h('button', { class: 'btn primary block', type: 'button', disabled: true }, `Pagar ${PRECIO_TEXTO}`);
  const actualizar = () => { btnPagar.disabled = !(condiciones.checked && renuncia.checked && CHECKOUT_URL); };
  condiciones.addEventListener('change', actualizar);
  renuncia.addEventListener('change', actualizar);
  btnPagar.addEventListener('click', () => {
    if (btnPagar.disabled) return;
    const u = new URL(CHECKOUT_URL);
    u.searchParams.set('checkout[email]', usuario.email);
    u.searchParams.set('checkout[custom][user_id]', usuario.id);
    u.searchParams.set('checkout[custom][renuncia_desistimiento]', new Date().toISOString());
    window.open(u.toString(), '_blank', 'noopener');
    toast('Cuando termines el pago, vuelve a la app: el acceso se activa solo en unos segundos.', 8000);
  });
  render(
    h('div', { class: 'page-head' }, h('p', { class: 'eyebrow' }, 'Acceso completo'),
      h('h1', {}, `${PRECIO_TEXTO} · ${MESES_ACCESO} meses`),
      h('p', { class: 'muted' }, 'Un solo pago. No es una suscripción: no se renueva ni se cobra otra vez.')),
    h('section', { class: 'card' }, h('h2', {}, 'Qué incluye'),
      h('ul', { class: 'steps' },
        h('li', {}, `Las ${(banco && banco.totalCompleto ? banco.totalCompleto : 8655).toLocaleString('es-ES')} preguntas del banco, de mercancías y de viajeros.`),
        h('li', {}, 'Simulacros, examen de ampliación, práctica por temas y repaso de falladas.'),
        h('li', {}, 'Las actualizaciones del banco durante esos meses.'),
        h('li', {}, 'Tus resultados guardados en todos tus dispositivos.'))),
    h('section', { class: 'card' }, h('h2', {}, 'Antes de pagar'),
      h('label', { class: 'check' }, condiciones,
        h('span', { class: 'small' }, 'He leído y acepto las ', h('a', { href: 'condiciones.html', target: '_blank', rel: 'noopener' }, 'condiciones de compra'),
          ' y la ', h('a', { href: 'privacidad.html', target: '_blank', rel: 'noopener' }, 'política de privacidad'), '.')),
      h('label', { class: 'check' }, renuncia,
        h('span', { class: 'small' }, 'Pido acceder al contenido digital de inmediato y acepto que, al empezar, ',
          h('strong', {}, 'pierdo el derecho de desistimiento de 14 días'), '.')),
      CHECKOUT_URL ? null : aviso('info', 'El pago todavía no está disponible.'),
      btnPagar,
      h('p', { class: 'muted small' }, 'El pago lo gestiona un proveedor de pagos externo, que te envía el recibo por correo. Test CAP no ve ni guarda los datos de tu tarjeta.')));
}

/** Texto del acceso del usuario, para Mi cuenta. */
function textoAcceso() {
  if (!acceso || !acceso.completo) return 'Versión de prueba (preguntas de muestra).';
  if (acceso.sin_caducidad || !acceso.hasta) return 'Acceso completo, sin fecha de caducidad.';
  return `Acceso completo hasta el ${fechaES(acceso.hasta)}.`;
}

function pantallaInicio(irATests = false) {
  pararTimer();
  if (irATests !== true) irATests = false;
  const p = prefs();
  const tipo = p.tipo;
  const guardada = lsGet(LS.session(), null);
  const nombre = (perfil.nombre || '').split(' ')[0];

  const selector = h('div', { class: 'tipo-grid', role: 'group', 'aria-label': 'Tipo de transporte' },
    Object.entries(TIPOS).map(([k, t]) =>
      h('button', {
        type: 'button', class: 'tipo', 'aria-pressed': String(tipo === k),
        onclick: () => { guardarPref('tipo', k); pantallaInicio(); },
      }, h('span', { class: 'tipo-ilustracion', html: ILUSTRACIONES[k] }), h('span', { class: 'tipo-nombre' }, t.nombre),
      h('span', { class: 'tipo-sub' }, `${preguntasDe(objetivosDe(t.obligatorias).map(o => o.id)).length.toLocaleString('es-ES')} preguntas`))));

  const nodos = [
    h('div', { class: 'page-head' },
      h('p', { class: 'eyebrow' }, 'Panel de estudio'),
      h('h1', {}, nombre ? `¡Hola, ${nombre}! 👋` : 'Tests del CAP'),
      h('p', { class: 'muted' }, 'Elige el CAP que preparas y el tipo de test.')),
    tarjetaAcceso(),
    h('section', { class: 'card' }, h('h2', {}, '¿Qué CAP preparas?'), selector),
  ];

  if (guardada && !guardada.terminado) {
    nodos.push(h('section', { class: 'card card-accent' },
      h('div', { class: 'spread' },
        h('div', {}, h('strong', {}, 'Tienes un test sin terminar'),
          h('div', { class: 'muted small' }, `${guardada.titulo} · ${Object.keys(guardada.respuestas).length} de ${guardada.ids.length} respondidas`)),
        h('div', { class: 'row' },
          h('button', { class: 'btn', type: 'button', onclick: () => { lsDel(LS.session()); pantallaInicio(); } }, 'Descartar'),
          h('button', { class: 'btn primary', type: 'button', onclick: () => { session = guardada; pantallaTest(); } }, 'Continuar')))));
  }

  if (tipo) {
    const t = TIPOS[tipo];
    const nOblig = preguntasDe(objetivosDe(t.obligatorias).map(o => o.id)).length;
    const nEsp = preguntasDe(objetivosDe([t.especifica]).map(o => o.id)).length;
    const nFall = falladasDe(tipo).length;
    const modo = (ico, titulo, desc, meta, fn, disabled, etiqueta) => h('button', { class: 'mode', type: 'button', onclick: fn, disabled },
      icono(ico, 'mode-ico'),
      h('span', { class: 'mode-txt' }, h('strong', {}, titulo, etiqueta ? h('span', { class: 'mode-tag' }, etiqueta) : null), h('span', { class: 'muted small' }, desc)),
      h('span', { class: 'mode-meta' }, meta), icono('flecha', 'mode-arrow'));

    nodos.push(h('section', { class: 'card', id: 'tests' },
      h('div', { class: 'spread' }, h('h2', {}, `CAP ${t.nombre}`), h('span', { class: 'pill' }, `${nOblig.toLocaleString('es-ES')} preguntas`)),
      h('div', { class: 'modes' },
        modo('examen', 'Simulacro de examen', `Secciones ${t.obligatorias.join('ª y ')}ª · corrección al final`, '100 · 120 min',
          () => pantallaConfig({ tipo, clase: 'examen' }), false, 'Recomendado'),
        modo('ampliacion', 'Examen de ampliación', `Solo sección ${t.especifica}ª (${nEsp.toLocaleString('es-ES')} preguntas)`, '25 preguntas',
          () => pantallaConfig({ tipo, clase: 'ampliacion' })),
        modo('temas', 'Practicar por temas', 'Elige objetivos y ve la solución al momento', 'Libre',
          () => pantallaTemas(tipo)),
        modo('repaso', 'Repasar falladas', nFall ? 'Las que fallaste la última vez' : 'Aún no tienes falladas', String(nFall),
          () => pantallaConfig({ tipo, clase: 'falladas' }), !nFall))));
  }

  nodos.push(tarjetaInstalar());
  nodos.push(avisoOrigen());
  vista = irATests ? 'tests' : 'inicio';
  render(...nodos);
  if (irATests) { const t = document.getElementById('tests'); if (t) t.scrollIntoView({ block: 'start' }); }
}

function tarjetaInstalar() {
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  let incrustada = false;
  try { incrustada = window.self !== window.top; } catch { incrustada = true; }
  if (standalone || incrustada || window.Capacitor) return null;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /android/i.test(navigator.userAgent);
  return h('section', { class: 'card card-soft' },
    h('h2', {}, 'Instala la app'),
    android ? h('p', { class: 'small' }, h('a', { class: 'btn', href: 'dist/test-cap.apk', download: 'test-cap.apk' }, 'Descargar la app para Android (APK)')) : null,
    ios
      ? h('div', {},
        h('p', { class: 'small' }, 'En Safari, toca Compartir. Si no lo ves, está dentro del botón ••• o ≡ de la barra. Después baja y toca "Añadir a pantalla de inicio".'),
        h('p', { class: 'small' }, 'Al abrir la app desde el icono, puede pedirte el correo y la contraseña otra vez: es normal.'))
      : installPrompt
        ? h('button', {
          class: 'btn primary', type: 'button',
          onclick: async () => { installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; pantallaInicio(); },
        }, 'Instalar en este dispositivo')
        : h('p', { class: 'small' }, 'En Chrome o Edge: menú ⋮ → "Instalar aplicación".'),
    h('p', { class: 'muted small' }, 'Necesita conexión a internet.'));
}

/* ---------- configuración del test ---------- */

function pantallaTemas(tipo) {
  const t = TIPOS[tipo];
  const grupos = [['Formación obligatoria', 'Cuenta para el examen', objetivosDe(t.obligatorias)],
    ['Formación complementaria', 'No entra en el examen', objetivosDe(t.complementarias)]];
  const checks = [];
  render(
    h('div', { class: 'page-head' },
      h('p', { class: 'eyebrow' }, `CAP ${t.nombre}`), h('h1', {}, 'Practicar por temas')),
    h('div', { class: 'row' },
      h('button', { class: 'btn', type: 'button', onclick: () => checks.forEach(c => { c.checked = true; }) }, 'Marcar todos'),
      h('button', { class: 'btn', type: 'button', onclick: () => checks.forEach(c => { c.checked = false; }) }, 'Ninguno')),
    grupos.map(([titulo, sub, objs]) => h('section', { class: 'card' },
      h('div', { class: 'spread' }, h('h2', {}, titulo), h('span', { class: 'muted small' }, sub)),
      objs.map(o => {
        const cb = h('input', { type: 'checkbox', value: o.id, id: 'obj-' + o.id });
        checks.push(cb);
        return h('label', { class: 'check' }, cb,
          h('span', { class: 'check-txt' }, h('span', { class: 'obj-id' }, o.id), h('span', {}, o.titulo)),
          h('span', { class: 'muted small nowrap' }, `${o.n}`));
      }))),
    h('div', { class: 'row end sticky-actions' },
      h('button', { class: 'btn', type: 'button', onclick: pantallaInicio }, 'Volver'),
      h('button', {
        class: 'btn primary', type: 'button',
        onclick: () => {
          const ids = checks.filter(c => c.checked).map(c => c.value);
          if (!ids.length) return toast('Elige al menos un tema.');
          pantallaConfig({ tipo, clase: 'temas', objetivos: ids });
        },
      }, 'Continuar')));
}

function pantallaConfig({ tipo, clase, objetivos }) {
  const t = TIPOS[tipo];
  let pool, titulo, defN, defMin, defFeedback;
  if (clase === 'examen') {
    pool = preguntasDe(objetivosDe(t.obligatorias).map(o => o.id));
    titulo = `Simulacro CAP ${t.nombre}`; defN = 100; defMin = 120; defFeedback = 'final';
  } else if (clase === 'ampliacion') {
    pool = preguntasDe(objetivosDe([t.especifica]).map(o => o.id));
    titulo = `Ampliación a ${t.nombre}`; defN = 25; defMin = 30; defFeedback = 'final';
  } else if (clase === 'falladas') {
    pool = falladasDe(tipo);
    titulo = `Repaso de falladas · ${t.nombre}`; defN = Math.min(30, pool.length); defMin = 0; defFeedback = 'inmediato';
  } else {
    pool = preguntasDe(objetivos);
    titulo = `Práctica · ${objetivos.join(', ')}`; defN = Math.min(30, pool.length); defMin = 0; defFeedback = 'inmediato';
  }
  const pt = { ...PUNTUACION_DEFECTO, ...prefs().puntuacion };
  const num = (id, label, value, attrs = {}) => h('label', { class: 'field' }, h('span', { class: 'field-label' }, label),
    h('span', { class: 'field-input' }, h('input', { id, type: 'number', inputmode: 'decimal', value, ...attrs })));

  render(
    h('div', { class: 'page-head' },
      h('p', { class: 'eyebrow' }, MODOS[clase]), h('h1', {}, titulo),
      h('p', { class: 'muted' }, `${pool.length.toLocaleString('es-ES')} preguntas disponibles`)),
    h('section', { class: 'card' },
      h('h2', {}, 'Test'),
      h('div', { class: 'grid2' },
        num('c-n', 'Número de preguntas', Math.min(defN, pool.length), { min: 1, max: pool.length, step: 1 }),
        num('c-min', 'Tiempo en minutos (0 = sin límite)', defMin, { min: 0, max: 600, step: 1 }),
        h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Corrección'),
          h('span', { class: 'field-input' }, h('select', { id: 'c-fb' },
            h('option', { value: 'final', selected: defFeedback === 'final' }, 'Al final, como en el examen'),
            h('option', { value: 'inmediato', selected: defFeedback === 'inmediato' }, 'Al responder cada pregunta')))))),
    h('section', { class: 'card' },
      h('h2', {}, 'Puntuación'),
      h('div', { class: 'grid4' },
        num('c-ok', 'Acierto', pt.correcta, { step: 0.05 }),
        num('c-ko', 'Fallo', pt.incorrecta, { step: 0.05 }),
        num('c-bl', 'En blanco', pt.blanco, { step: 0.05 }),
        num('c-ap', '% para aprobar', pt.aprobado, { min: 0, max: 100, step: 1 })),
      h('p', { class: 'muted small' }, 'Ajusta los criterios a los de tu convocatoria.')),
    h('div', { class: 'row end' },
      h('button', { class: 'btn', type: 'button', onclick: () => (clase === 'temas' ? pantallaTemas(tipo) : pantallaInicio()) }, 'Volver'),
      h('button', {
        class: 'btn primary', type: 'button',
        onclick: () => {
          const val = id => Number(String(document.getElementById(id).value).replace(',', '.'));
          const n = Math.floor(val('c-n'));
          const min = val('c-min');
          const punt = { correcta: val('c-ok'), incorrecta: val('c-ko'), blanco: val('c-bl'), aprobado: val('c-ap') };
          if (!Number.isFinite(n) || n < 1) return toast('Indica un número de preguntas válido.');
          if (!Number.isFinite(min) || min < 0) return toast('Indica un tiempo válido.');
          if (Object.values(punt).some(v => !Number.isFinite(v))) return toast('Revisa los valores de puntuación.');
          if (punt.correcta <= 0) return toast('El acierto debe valer más de 0.');
          if (punt.aprobado < 0 || punt.aprobado > 100) return toast('El % para aprobar debe estar entre 0 y 100.');
          guardarPref('puntuacion', punt);
          empezarTest({
            titulo, tipo, clase, ids: shuffle(pool).slice(0, Math.min(n, pool.length)).map(q => q.c),
            minutos: min, feedback: document.getElementById('c-fb').value, puntuacion: punt,
          });
        },
      }, 'Empezar test')));
}

/* ---------- test ---------- */

function empezarTest({ titulo, tipo, clase, ids, minutos, feedback, puntuacion }) {
  session = {
    id: uuid(), titulo, tipo, clase, ids, feedback, puntuacion,
    respuestas: {}, idx: 0, terminado: false, inicio: Date.now(),
    finEn: minutos > 0 ? Date.now() + minutos * 60000 : null, versionBanco: banco.version,
  };
  guardarSesion();
  pantallaTest();
}
function guardarSesion() { if (session) lsSet(LS.session(), session); }
function pararTimer() { clearInterval(timerId); timerId = null; document.getElementById('timer').classList.add('hidden'); }
function arrancarTimer() {
  const el = document.getElementById('timer');
  if (!session.finEn) { el.classList.add('hidden'); return; }
  el.classList.remove('hidden');
  const tick = () => {
    const resta = Math.max(0, Math.round((session.finEn - Date.now()) / 1000));
    el.textContent = `${Math.floor(resta / 60)}:${String(resta % 60).padStart(2, '0')}`;
    el.classList.toggle('crit', resta <= 300);
    el.classList.toggle('warn', resta > 300 && resta <= 900);
    if (resta <= 0) { toast('Se acabó el tiempo.'); terminarTest(); }
  };
  clearInterval(timerId);
  tick();
  timerId = setInterval(tick, 1000);
}

let animTest = { dir: 0, pct: null, clave: null }; // dirección del último cambio de pregunta y progreso pintado

function pantallaTest() {
  if (session.finEn && Date.now() >= session.finEn) return terminarTest();
  session.ids = session.ids.filter(c => porCodigo.has(c));
  if (!session.ids.length) { lsDel(LS.session()); toast('Las preguntas de ese test ya no están en el banco.'); return pantallaInicio(); }
  session.idx = Math.min(session.idx, session.ids.length - 1);
  if (!timerId) arrancarTimer();

  const c = session.ids[session.idx];
  const q = porCodigo.get(c);
  const elegida = session.respuestas[c];
  const mostrar = session.feedback === 'inmediato' && elegida;
  const obj = banco.objetivos.find(o => o.id === q.o);
  const total = session.ids.length;
  const respondidas = Object.keys(session.respuestas).length;
  const ir = i => { animTest.dir = i > session.idx ? 1 : -1; session.idx = i; guardarSesion(); pantallaTest(); };

  const opciones = q.a.map((texto, i) => {
    const L = letra(i);
    let cls = 'option';
    if (mostrar) { if (L === q.r) cls += ' correct'; else if (L === elegida) cls += ' wrong'; } else if (L === elegida) cls += ' selected';
    return h('button', {
      class: cls, type: 'button', disabled: mostrar, 'aria-pressed': String(L === elegida),
      onclick: () => {
        if (elegida === L && session.feedback === 'final') delete session.respuestas[c];
        else session.respuestas[c] = L;
        guardarSesion();
        pantallaTest();
      },
    }, h('span', { class: 'letter' }, L), h('span', { class: 'option-txt' }, texto));
  });
  const ultima = session.idx === total - 1;

  const clave = session.ids[0] + ':' + total;
  if (animTest.clave !== clave) { animTest.clave = clave; animTest.pct = null; }
  const pct = ((session.idx + 1) / total) * 100;
  const barra = h('div', { style: `width:${animTest.pct ?? pct}%` });
  animTest.pct = pct;
  const dir = animTest.dir; animTest.dir = 0;
  const tarjeta = h('section', { class: 'card question-card' + (dir > 0 ? ' q-next' : dir < 0 ? ' q-prev' : '') },
    h('div', { class: 'q-meta' },
      h('span', { class: 'q-num' }, `Pregunta ${session.idx + 1}`, h('span', { class: 'muted' }, ` / ${total}`)),
      h('span', { class: 'badges' },
        h('span', { class: 'badge', title: obj ? obj.titulo : '' }, `Objetivo ${q.o}`),
        h('span', { class: 'badge' }, `COD ${q.c}`))),
    h('p', { class: 'question' }, q.p),
    h('div', { class: 'options' }, opciones),
    session.feedback === 'final' && elegida ? h('p', { class: 'muted small' }, 'Pulsa otra vez tu respuesta para dejarla en blanco.') : null);
  // Deslizar a izquierda/derecha sobre la pregunta para pasar a la siguiente/anterior.
  let x0 = null, y0 = null;
  tarjeta.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  tarjeta.addEventListener('touchend', e => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    x0 = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (dx < 0 && session.idx < total - 1) ir(session.idx + 1);
    else if (dx > 0 && session.idx > 0) ir(session.idx - 1);
  }, { passive: true });

  render(
    h('div', { class: 'test-head' },
      h('div', {}, h('p', { class: 'eyebrow' }, MODOS[session.clase]), h('strong', {}, session.titulo)),
      h('span', { class: 'muted small' }, `${respondidas}/${total} respondidas`)),
    h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': total, 'aria-valuenow': session.idx + 1 }, barra),
    tarjeta,
    h('div', { class: 'row test-nav' },
      ultima ? null : h('button', { class: 'btn danger', type: 'button', onclick: confirmarTerminar }, 'Terminar test'),
      h('span', { class: 'grow' }),
      h('button', { class: 'btn', type: 'button', disabled: session.idx === 0, onclick: () => ir(session.idx - 1) }, 'Anterior'),
      ultima
        ? h('button', { class: 'btn primary', type: 'button', onclick: confirmarTerminar }, 'Terminar test')
        : h('button', { class: 'btn primary', type: 'button', onclick: () => ir(session.idx + 1) }, elegida ? 'Siguiente' : 'Saltar')));
  // La barra se pinta con el progreso anterior y crece hasta el nuevo.
  requestAnimationFrame(() => requestAnimationFrame(() => { barra.style.width = `${pct}%`; }));
}

async function confirmarTerminar() {
  const sin = session.ids.length - Object.keys(session.respuestas).length;
  if (sin > 0 && !(await confirmar(`Te quedan ${sin} preguntas sin responder. ¿Terminar el test?`, 'Terminar'))) return;
  terminarTest();
}

function calcular(ses) {
  const pt = ses.puntuacion;
  let ok = 0, ko = 0, blanco = 0;
  for (const c of ses.ids) {
    const r = ses.respuestas[c];
    if (!r) blanco++; else if (r === porCodigo.get(c).r) ok++; else ko++;
  }
  const puntos = ok * pt.correcta + ko * pt.incorrecta + blanco * pt.blanco;
  const max = ses.ids.length * pt.correcta;
  const pct = max > 0 ? (puntos / max) * 100 : 0;
  return { ok, ko, blanco, puntos, max, pct, aprobado: pct >= pt.aprobado };
}

function terminarTest() {
  pararTimer();
  if (!session.terminado) {
    session.terminado = true;
    session.fin = Date.now();
    registrarStats(session);
    guardarSesion();
    const r = calcular(session);
    encolarResultado({
      tipo: session.tipo, modo: session.clase, preguntas: session.ids.length,
      correctas: r.ok, falladas: r.ko, blanco: r.blanco,
      puntos: Math.round(r.puntos * 100) / 100, porcentaje: Math.round(Math.max(-9999, r.pct) * 100) / 100,
      aprobado: r.aprobado, duracion_seg: Math.round((session.fin - session.inicio) / 1000),
      version_banco: session.versionBanco || banco.version, id_cliente: session.id || uuid(),
    });
  }
  pantallaResultado();
}

function pantallaResultado() {
  const r = calcular(session);
  const minutos = Math.round(((session.fin || Date.now()) - session.inicio) / 60000);
  const stat = (num, label, cls = '') => h('div', { class: 'stat ' + cls }, h('div', { class: 'stat-num' }, num), h('div', { class: 'stat-label' }, label));
  render(
    h('div', { class: 'page-head' }, h('p', { class: 'eyebrow' }, MODOS[session.clase]), h('h1', {}, 'Resultado'),
      h('p', { class: 'muted' }, session.titulo)),
    h('section', { class: `result ${r.aprobado ? 'ok' : 'bad'}` },
      h('div', { class: 'result-score' }, `${fmt(r.pct)}%`),
      h('div', {},
        h('div', { class: 'result-label' }, r.aprobado ? 'Aprobado' : 'No aprobado'),
        h('div', { class: 'small' }, `${fmt(r.puntos)} de ${fmt(r.max)} puntos · mínimo ${fmt(session.puntuacion.aprobado)}%`))),
    h('section', { class: 'stats' },
      stat(r.ok, `Correctas · ${fmt(r.ok * session.puntuacion.correcta)} pts`, 'ok'),
      stat(r.ko, `Falladas · ${fmt(r.ko * session.puntuacion.incorrecta)} pts`, 'bad'),
      stat(r.blanco, `En blanco · ${fmt(r.blanco * session.puntuacion.blanco)} pts`),
      stat(`${minutos} min`, 'Tiempo empleado')),
    h('p', { class: 'muted small' }, 'El resultado se guarda en tu historial.'),
    h('div', { class: 'row end' },
      h('button', { class: 'btn', type: 'button', onclick: () => { lsDel(LS.session()); session = null; pantallaInicio(); } }, 'Inicio'),
      h('button', { class: 'btn primary', type: 'button', onclick: () => pantallaRevision('ko') }, 'Revisar respuestas')));
}

function pantallaRevision(filtro) {
  const filtros = { ko: 'Falladas', blanco: 'En blanco', ok: 'Correctas', todas: 'Todas' };
  const items = session.ids.map((c, i) => ({ i, q: porCodigo.get(c), r: session.respuestas[c] }))
    .filter(({ q, r }) => filtro === 'todas' || (filtro === 'ok' && r === q.r) || (filtro === 'ko' && r && r !== q.r) || (filtro === 'blanco' && !r));
  render(
    h('div', { class: 'page-head' }, h('h1', {}, 'Revisión')),
    h('div', { class: 'tabs', role: 'tablist' },
      Object.entries(filtros).map(([k, v]) => h('button', {
        type: 'button', role: 'tab', 'aria-selected': String(k === filtro), onclick: () => pantallaRevision(k),
      }, v))),
    items.length ? null : h('p', { class: 'empty' }, 'No hay preguntas en este grupo.'),
    items.map(({ i, q, r }) => h('section', { class: 'card question-card' },
      h('div', { class: 'q-meta' },
        h('span', { class: 'q-num' }, `Pregunta ${i + 1}`),
        h('span', { class: 'badges' }, h('span', { class: 'badge' }, `Objetivo ${q.o}`), h('span', { class: 'badge' }, `COD ${q.c}`))),
      h('p', { class: 'question' }, q.p),
      h('div', { class: 'options' }, q.a.map((t, j) => {
        const L = letra(j);
        const cls = L === q.r ? 'option correct' : (L === r ? 'option wrong' : 'option');
        return h('div', { class: cls }, h('span', { class: 'letter' }, L), h('span', { class: 'option-txt' }, t));
      })),
      h('div', { class: `feedback ${!r ? '' : r === q.r ? 'ok' : 'bad'}` },
        h('strong', {}, !r ? `En blanco · correcta: ${q.r}` : r === q.r ? 'Correcta' : `Respondiste ${r} · correcta: ${q.r}`),
        q.n ? h('span', { class: 'small' }, `Norma: ${q.n}`) : null))),
    h('div', { class: 'row end' },
      h('button', { class: 'btn', type: 'button', onclick: pantallaResultado }, 'Resultado'),
      h('button', { class: 'btn primary', type: 'button', onclick: () => { lsDel(LS.session()); session = null; pantallaInicio(); } }, 'Inicio')));
}

/* ---------- historial ---------- */

function tablaResultados(filas, conUsuario = false) {
  if (!filas.length) return h('p', { class: 'empty' }, 'Todavía no hay tests terminados.');
  return h('div', { class: 'table-wrap' }, h('table', { class: 'table table-res' },
    h('thead', {}, h('tr', {},
      h('th', {}, 'Fecha'), conUsuario ? h('th', {}, 'Usuario') : null, h('th', {}, 'Test'),
      h('th', { class: 'num' }, 'Nota'), h('th', { class: 'num' }, 'Aciertos'), h('th', {}, 'Resultado'))),
    h('tbody', {}, filas.map(f => h('tr', {},
      h('td', { class: 'nowrap' }, fechaES(f.creado, true)),
      conUsuario ? h('td', {}, f.perfiles ? (f.perfiles.nombre || f.perfiles.email) : '—') : null,
      h('td', {}, h('span', { class: 'pill pill-test pill-' + f.tipo }, `${MODOS[f.modo] || f.modo} · ${TIPOS[f.tipo] ? TIPOS[f.tipo].nombre : f.tipo}`)),
      h('td', { class: 'num ' + (Number(f.porcentaje) < 0 ? 'txt-bad' : f.aprobado ? 'txt-ok' : 'txt-info') }, `${fmt(Number(f.porcentaje))}%`),
      h('td', { class: 'num' }, `${f.correctas}/${f.preguntas}`),
      h('td', {}, h('span', { class: 'pill ' + (f.aprobado ? 'pill-ok' : 'pill-bad') }, f.aprobado ? 'Aprobado' : 'Suspenso')))))));
}

async function pantallaHistorial() {
  const pendientes = lsGet(LS.cola(), []).length;
  const cont = h('div', {}, h('p', { class: 'muted' }, 'Cargando…'));
  vista = 'progreso';
  render(
    h('div', { class: 'page-head' }, h('p', { class: 'eyebrow' }, 'Tu progreso'), h('h1', {}, 'Mi historial')),
    pendientes ? aviso('info', `${pendientes} resultado(s) pendientes de enviar. Se guardarán al recuperar la conexión.`) : null,
    h('section', { class: 'card' }, cont));
  const { data, error } = await sb.from('resultados')
    .select('creado, tipo, modo, preguntas, correctas, falladas, blanco, porcentaje, aprobado')
    .eq('user_id', usuario.id).order('creado', { ascending: false }).limit(100);
  if (error) { cont.replaceChildren(aviso('error', traducirError(error))); return; }
  const ex = data.filter(f => f.modo === 'examen');
  const resumen = h('div', { class: 'stats' },
    h('div', { class: 'stat' }, h('div', { class: 'stat-num' }, data.length), h('div', { class: 'stat-label' }, 'Tests (últimos 100)')),
    h('div', { class: 'stat' }, h('div', { class: 'stat-num' }, ex.length), h('div', { class: 'stat-label' }, 'Simulacros')),
    h('div', { class: 'stat ok' }, h('div', { class: 'stat-num' }, ex.length ? `${fmt(100 * ex.filter(f => f.aprobado).length / ex.length)}%` : '—'),
      h('div', { class: 'stat-label' }, 'Simulacros aprobados')),
    h('div', { class: 'stat' }, h('div', { class: 'stat-num' }, ex.length ? `${fmt(ex.reduce((s, f) => s + Number(f.porcentaje), 0) / ex.length)}%` : '—'),
      h('div', { class: 'stat-label' }, 'Nota media en simulacros')));
  cont.replaceChildren(resumen, tablaResultados(data));
}

/* ---------- mi cuenta ---------- */

function pantallaPerfil() {
  const zona1 = h('div'), zona2 = h('div');
  const zonaMfa = h('div');
  setTimeout(() => seccionMfa(zonaMfa), 0);
  const btn1 = h('button', { class: 'btn primary', type: 'submit' }, 'Guardar nombre');
  const f1 = h('form', {
    class: 'form', novalidate: true,
    onsubmit: async e => {
      e.preventDefault();
      const nombre = f1.nombre.value.trim().slice(0, 80);
      if (!nombre) { zona1.replaceChildren(aviso('error', 'Escribe tu nombre.')); return; }
      botonCargando(btn1, true);
      const { error } = await sb.from('perfiles').update({ nombre }).eq('id', usuario.id);
      botonCargando(btn1, false);
      if (error) { zona1.replaceChildren(aviso('error', traducirError(error))); return; }
      perfil.nombre = nombre; lsSet(LS.perfil(), perfil); pintarCabecera();
      zona1.replaceChildren(aviso('ok', 'Nombre guardado.'));
    },
  }, zona1, campo('nombre', 'Nombre', { type: 'text', value: perfil.nombre || '', maxlength: 80, autocomplete: 'name' }), h('div', { class: 'row end' }, btn1));

  const btn2 = h('button', { class: 'btn primary', type: 'submit' }, 'Cambiar contraseña');
  const f2 = h('form', {
    class: 'form', novalidate: true,
    onsubmit: async e => {
      e.preventDefault();
      const pass = f2.password.value;
      const err = claveSegura(pass) || (pass !== f2.password2.value ? 'Las contraseñas no coinciden.' : null);
      if (err) { zona2.replaceChildren(aviso('error', err)); return; }
      botonCargando(btn2, true);
      const { error } = await sb.auth.updateUser({ password: pass });
      botonCargando(btn2, false);
      if (error) { zona2.replaceChildren(aviso('error', traducirError(error))); return; }
      f2.reset();
      zona2.replaceChildren(aviso('ok', 'Contraseña cambiada.'));
    },
  }, zona2,
  campo('password', 'Nueva contraseña', { type: 'password', autocomplete: 'new-password' }),
  campo('password2', 'Repite la contraseña', { type: 'password', autocomplete: 'new-password' }),
  h('div', { class: 'row end' }, btn2));

  vista = 'cuenta';
  render(
    h('div', { class: 'page-head' }, h('p', { class: 'eyebrow' }, 'Cuenta'), h('h1', {}, 'Mi cuenta'),
      h('p', { class: 'muted' }, usuario.email, esAdmin() ? ` · ${nombreRol()}` : '')),
    h('section', { class: 'card' }, h('h2', {}, 'Tu acceso'), h('p', {}, textoAcceso()),
      acceso && acceso.completo ? null : h('p', { class: 'muted small' }, 'Para el banco completo, escribe a ',
        h('a', { href: `mailto:${CONTACTO}` }, CONTACTO), '.')),
    h('section', { class: 'card' }, h('h2', {}, 'Datos'), f1),
    h('section', { class: 'card' }, h('h2', {}, 'Contraseña'), f2),
    h('section', { class: 'card' }, h('h2', {}, 'Verificación en dos pasos'), zonaMfa),
    h('section', { class: 'card' }, h('h2', {}, 'Sesión'),
      h('p', { class: 'muted small' }, 'Cierra la sesión en este dispositivo.'),
      h('button', { class: 'btn danger', type: 'button', onclick: cerrarSesion }, 'Cerrar sesión')),
    h('section', { class: 'card' }, h('h2', {}, 'Ayuda'),
      h('p', { class: 'muted small' }, '¿Algo no funciona? Cuéntalo y recibirás un número de tique.'),
      h('button', { class: 'btn', type: 'button', onclick: pedirAyuda }, 'Tengo un problema')),
    h('section', { class: 'card' }, h('h2', {}, 'Privacidad y datos'),
      h('p', { class: 'small' }, 'Consulta qué datos guardamos y para qué en la ',
        h('a', { href: 'privacidad.html' }, 'política de privacidad'), '. Datos del titular en el ',
        h('a', { href: 'aviso-legal.html' }, 'aviso legal'), '.'),
      h('p', { class: 'muted small' }, 'Eliminar la cuenta borra para siempre tu perfil y todos tus resultados. No se puede deshacer.'),
      h('button', { class: 'btn danger', type: 'button', onclick: eliminarMiCuenta }, 'Eliminar mi cuenta')));
}

/** Baja de la cuenta (spec 004): contraseña actual + escribir ELIMINAR; se comprueba en el servidor. */
function eliminarMiCuenta() {
  const pass = h('input', { id: 'baja-password', type: 'password', autocomplete: 'current-password' });
  const texto = h('input', { id: 'baja-confirmar', type: 'text', autocomplete: 'off', placeholder: 'ELIMINAR' });
  const zonaAviso = h('div');
  const btnOk = h('button', { class: 'btn danger-solid', type: 'submit' }, 'Eliminar mi cuenta');
  const cerrar = () => capa.remove();
  const form = h('form', {
    class: 'form', novalidate: true,
    onsubmit: async e => {
      e.preventDefault();
      if (texto.value.trim().toUpperCase() !== 'ELIMINAR') { zonaAviso.replaceChildren(aviso('error', 'Escribe ELIMINAR para confirmar.')); return; }
      if (!pass.value) { zonaAviso.replaceChildren(aviso('error', 'Escribe tu contraseña.')); return; }
      const captchaToken = await pedirCaptcha();
      if (!captchaToken) return;
      botonCargando(btnOk, true, 'Eliminando…');
      try {
        await llamarFuncion('mi-cuenta', { accion: 'eliminar', password: pass.value, confirmacion: 'ELIMINAR', captchaToken });
      } catch (err) {
        botonCargando(btnOk, false);
        zonaAviso.replaceChildren(aviso('error', traducirError(err)));
        return;
      }
      const id = usuario.id;
      cerrar();
      ['cap.prefs', 'cap.stats', 'cap.session', 'cap.cola', 'cap.perfil'].forEach(k => lsDel(`${k}.${id}`));
      await expulsar('Tu cuenta y tus datos se han eliminado.');
    },
  },
  h('p', {}, h('strong', {}, 'Se borrarán para siempre tu cuenta, tu perfil y todos tus resultados.')),
  zonaAviso,
  h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Tu contraseña'), h('span', { class: 'field-input' }, pass)),
  h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Escribe ELIMINAR para confirmar'), h('span', { class: 'field-input' }, texto)),
  h('div', { class: 'row end' }, h('button', { class: 'btn', type: 'button', onclick: cerrar }, 'Cancelar'), btnOk));
  const capa = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' }, h('div', { class: 'card modal-card' }, h('h2', {}, 'Eliminar mi cuenta'), form));
  document.body.append(capa);
  pass.focus();
}

/** Muestra un enlace de acceso para mandarlo por un canal privado (spec 004). */
function mostrarEnlace(titulo, explicacion, enlace) {
  const campoEnlace = h('textarea', { id: 'enlace-acceso', class: 'enlace', readonly: true, rows: 4 }, enlace);
  const btnCopiar = h('button', { class: 'btn primary', type: 'button' }, 'Copiar enlace');
  btnCopiar.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(enlace); toast('Enlace copiado.'); }
    catch { campoEnlace.focus(); campoEnlace.select(); toast('Mantén pulsado para copiar el enlace seleccionado.'); }
  });
  const btnCompartir = navigator.share ? h('button', {
    class: 'btn', type: 'button',
    onclick: () => navigator.share({ title: 'Test CAP', text: enlace }).catch(() => {}),
  }, 'Compartir') : null;
  const capa = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' },
    h('div', { class: 'card modal-card' },
      h('h2', {}, titulo),
      h('p', { class: 'small' }, explicacion),
      aviso('info', 'Este enlace da acceso a la cuenta: mándalo solo a esa persona, por un canal privado (por ejemplo, WhatsApp). Caduca pronto (normalmente en 1 hora) y solo sirve una vez.'),
      campoEnlace,
      h('div', { class: 'row end' },
        h('button', { class: 'btn', type: 'button', onclick: () => capa.remove() }, 'Cerrar'), btnCompartir, btnCopiar)));
  document.body.append(capa);
}

async function pedirEnlace(email, nombre = '', nota = '', pendiente = false) {
  const r = await llamarAdmin({ accion: 'enlace', email, nombre, nota, redirectTo: redirectApp() });
  // Sin token_hash (función del servidor anterior a la spec 012) se usa el enlace antiguo.
  if (r.token_hash) r.enlace = montarEnlaceAcceso(r.token_hash, r.tipo);
  if (r.tipo === 'invite' || pendiente) {
    mostrarEnlace('Enlace de invitación', `Al abrirlo, ${email} creará su contraseña y entrará en la app. No se ha enviado ningún correo.`, r.enlace);
  } else {
    mostrarEnlace('Enlace para cambiar la contraseña', `${email} ya tiene cuenta. Con este enlace podrá poner una contraseña nueva. No se ha enviado ningún correo.`, r.enlace);
  }
}

/* ---------- administración ---------- */
// Orden: llamadas al servidor → panel y pestañas (en el orden en que se ven) → ventanas y ayudas del panel.

async function llamarFuncion(nombre, body) {
  const { data, error } = await sb.functions.invoke(nombre, { body });
  if (error) {
    let msg = error.message;
    try { const j = await error.context.json(); if (j && j.error) msg = j.error; } catch { /* sin cuerpo */ }
    throw new Error(msg);
  }
  return data;
}

const llamarAdmin = body => llamarFuncion('admin-usuarios', body);

/** Accesos vigentes (spec 006) de esos usuarios: Map user_id → compra activa que dura más (sin caducidad gana). */
async function accesosVigentes(ids) {
  const accesos = new Map();
  if (!ids.length) return accesos;
  const { data } = await sb.from('compras').select('user_id, origen, hasta').in('user_id', ids).eq('estado', 'activa');
  const ahora = new Date();
  for (const c of data || []) {
    if (c.hasta && new Date(c.hasta) <= ahora) continue;
    const prev = accesos.get(c.user_id);
    if (!prev || !c.hasta || (prev.hasta && new Date(c.hasta) > new Date(prev.hasta))) accesos.set(c.user_id, c);
  }
  return accesos;
}

/** Pestañas del panel, en el orden en que se muestran: clave → [icono, título, función, nombre corto (barra del móvil)]. */
function pestanasAdmin() {
  return esPrincipal()
    ? {
      resumen: ['grafico', 'Resumen', adminResumen, 'Resumen'],
      usuarios: ['usuarios', 'Usuarios', adminUsuarios, 'Usuarios'],
      incidencias: ['alerta', 'Incidencias', adminIncidencias, 'Fallos'],
      altas: ['alta', 'Altas nuevas', adminAltas, 'Altas'],
      admins: ['escudo', 'Administradores', adminAdmins, 'Admins'],
      resultados: ['historial', 'Resultados', adminResultados, 'Notas'],
      banco: ['banco', 'Banco de preguntas', adminBanco, 'Banco'],
    }
    : {
      resumen: ['grafico', 'Resumen', adminResumen, 'Resumen'],
      usuarios: ['usuarios', 'Mis usuarios', adminUsuarios, 'Usuarios'],
      resultados: ['historial', 'Resultados', adminResultados, 'Notas'],
    };
}

function pantallaAdmin(pestana = 'resumen') {
  if (!esAdmin()) return pantallaInicio();
  const tabs = pestanasAdmin();
  if (!tabs[pestana]) pestana = 'resumen';
  const cont = h('div');
  const zonaMfa = h('div');
  // Barra lateral oscura (en el móvil, barra inferior fija). El nombre de cada sección va en aria-label,
  // en un tooltip al pasar el ratón o enfocar con teclado, y como texto corto bajo el icono en el móvil.
  const barra = h('nav', { class: 'admin-rail', 'aria-label': 'Secciones de administración' },
    h('button', { type: 'button', class: 'rail-item rail-inicio', 'aria-label': 'Volver al inicio', 'data-label': 'Inicio', onclick: pantallaInicio }, icono('inicio')),
    h('span', { class: 'rail-sep', 'aria-hidden': 'true' }),
    Object.entries(tabs).map(([k, [ico, txt, , corto]]) =>
      h('button', {
        type: 'button', class: 'rail-item', 'aria-label': txt, 'data-label': txt,
        'aria-current': k === pestana ? 'page' : null, onclick: () => pantallaAdmin(k),
      }, icono(ico), h('span', { class: 'rail-txt', 'aria-hidden': 'true' }, corto))));
  render(h('div', { class: 'admin-layout' }, barra,
    h('div', { class: 'admin-main' },
      h('div', { class: 'page-head' }, h('p', { class: 'eyebrow' }, 'Administración'), h('h1', {}, tabs[pestana][1])),
      zonaMfa,
      cont)));
  cont.replaceChildren(h('p', { class: 'muted' }, 'Comprobando la verificación…'));
  // Se comprueba ANTES de cargar nada: con la fase B activa, sin sesión verificada no se pide ningún dato.
  nivelVerificacion().then(aal => {
    if (!zonaMfa.isConnected) return;
    if (aal.currentLevel !== 'aal2' && esPrincipal()) {
      zonaMfa.replaceChildren(h('div', { class: 'alert error', style: 'margin-bottom:16px' },
        'El panel del administrador principal exige la verificación en dos pasos. Actívala en Mi cuenta y vuelve a entrar.',
        ' ', h('button', { class: 'btn link', type: 'button', onclick: pantallaPerfil }, 'Ir a Mi cuenta')));
      cont.replaceChildren(); return;
    }
    tabs[pestana][2](cont);
  });
}

/* --- pestaña Resumen --- */

async function adminResumen(cont) {
  cont.replaceChildren(h('p', { class: 'muted' }, 'Cargando…'));
  const { data, error } = await sb.rpc('estadisticas_admin');
  if (error) { cont.replaceChildren(aviso('error', traducirError(error))); return; }
  const s = data || {};
  const stat = (n, l, cls = '') => h('div', { class: 'stat ' + cls }, h('div', { class: 'stat-num' }, (n ?? '—').toLocaleString('es-ES')), h('div', { class: 'stat-label' }, l));
  cont.replaceChildren(...[
    h('section', { class: 'card' }, h('h2', {}, 'Cuentas'),
      h('div', { class: 'stats' },
        stat(s.usuarios, esPrincipal() ? 'Usuarios registrados' : 'Cuentas (tú y tus invitados)'),
        stat(s.usuarios_activos, 'Cuentas activas', 'ok'),
        stat(s.nuevos_7d, 'Nuevos esta semana'),
        esPrincipal() ? stat(s.admins, 'Administradores') : null)),
    h('section', { class: 'card' }, h('h2', {}, 'Tests'),
      h('div', { class: 'stats' },
        stat(s.tests_total, 'Tests terminados'),
        stat(s.tests_7d, 'Tests esta semana'),
        stat(s.activos_7d, 'Personas que han hecho tests esta semana'),
        stat(s.aprobados_pct == null ? '—' : `${fmt(s.aprobados_pct)}%`, 'Simulacros aprobados'))),
    esPrincipal() ? null : h('p', { class: 'muted small' }, 'Datos tuyos y de los usuarios que has invitado.'),
  ].filter(Boolean));
}

/* --- pestaña Usuarios --- */

async function adminUsuarios(cont, { q = '', pagina = 0, invitar = false, admin = null } = {}) {
  const POR_PAGINA = 25;
  const recargar = (cambios = {}) => adminUsuarios(cont, { q, pagina, admin, ...cambios });
  // Principal sin búsqueda ni administrador elegido: ve solo a los administradores secundarios (con su contador).
  const vistaAdmins = esPrincipal() && !admin && !q;
  const buscar = h('input', { id: 'buscar-usuario', type: 'search', placeholder: 'Buscar por correo o nombre', value: q, autocomplete: 'off' });
  const lista = h('div', {}, h('p', { class: 'muted' }, 'Cargando…'));
  const zonaTope = h('p', { class: 'muted small' });
  const tarjetaInvitar = formularioInvitar(zonaTope, () => recargar());
  tarjetaInvitar.classList.toggle('hidden', !invitar);
  cont.replaceChildren(...[
    h('form', {
      class: 'toolbar', onsubmit: e => { e.preventDefault(); recargar({ q: buscar.value.trim(), pagina: 0 }); },
    }, h('span', { class: 'field-input grow' }, buscar), h('button', { class: 'btn', type: 'submit' }, 'Buscar'),
    h('button', {
      class: 'btn primary', type: 'button',
      onclick: () => { if (!tarjetaInvitar.classList.toggle('hidden')) tarjetaInvitar.querySelector('input').focus(); },
    }, 'Invitar usuario')),
    tarjetaInvitar,
    admin ? h('button', { class: 'btn sm volver', type: 'button', onclick: () => recargar({ admin: null, pagina: 0 }) }, '‹ Administradores') : null,
    h('section', { class: 'card' }, lista)].filter(Boolean));
  if (vistaAdmins) { await listaAdmins(lista, recargar); return; }

  let consulta = sb.from('perfiles').select('id, email, nombre, rol, activo, creado, ultimo_acceso, principal, invitado_por, revision, alta_completada', { count: 'exact' })
    .order('creado', { ascending: false }).range(pagina * POR_PAGINA, pagina * POR_PAGINA + POR_PAGINA - 1);
  const limpio = q.replace(/[%,()*\\]/g, ' ').trim();
  if (limpio) consulta = consulta.or(`email.ilike.%${limpio}%,nombre.ilike.%${limpio}%`);
  let tituloLista = 'usuarios';
  if (admin && admin.id === 'directos') {
    consulta = consulta.eq('rol', 'usuario');
    if (admin.secundarios.length) consulta = consulta.or(`invitado_por.is.null,invitado_por.not.in.(${admin.secundarios.join(',')})`);
    tituloLista = 'usuarios directos';
  } else if (admin) {
    consulta = consulta.eq('invitado_por', admin.id);
    tituloLista = `usuarios de ${admin.nombre}`;
  }
  const { data, error, count } = await consulta;
  if (error) { lista.replaceChildren(aviso('error', traducirError(error))); return; }

  const ids = data.map(u => u.id);
  const [accesos, dispositivos, nombresAdmin] = await Promise.all([
    accesosVigentes(ids), dispositivosDe(ids), esPrincipal() ? nombresDeAdmins() : new Map(),
  ]);
  if (!esPrincipal()) pintarTopeInvitados(zonaTope);

  const ctx = { accesos, dispositivos, nombresAdmin, recargar };
  const paginas = Math.max(1, Math.ceil((count || 0) / POR_PAGINA));
  // replaceChildren escribe "null" como texto: se quitan los huecos vacíos (como en adminResumen).
  lista.replaceChildren(...[
    h('div', { class: 'spread' }, h('h2', {}, `${(count || 0).toLocaleString('es-ES')} ${(count === 1 ? tituloLista.replace(/^usuarios/, 'usuario') : tituloLista)}`), h('span', { class: 'muted small' }, `Página ${pagina + 1} de ${paginas}`)),
    data.length ? h('div', { class: 'pl-lista' }, ...data.map(u => filaUsuario(u, ctx))) : h('p', { class: 'empty' }, 'No hay usuarios con esa búsqueda.'),
    paginas > 1 ? h('div', { class: 'row end' },
      h('button', { class: 'btn', type: 'button', disabled: pagina === 0, onclick: () => recargar({ pagina: pagina - 1 }) }, 'Anterior'),
      h('button', { class: 'btn', type: 'button', disabled: pagina + 1 >= paginas, onclick: () => recargar({ pagina: pagina + 1 }) }, 'Siguiente')) : null,
  ].filter(Boolean));
}

/** Fila compacta que se abre en tarjeta al tocarla. Solo una abierta a la vez dentro de la misma lista. */
function filaPlegable({ inicial, nombre, sub, etiqueta, inactiva = false }, ...cuerpo) {
  const id = 'pl-' + Math.random().toString(36).slice(2, 9);
  const detalle = h('div', { class: 'pl-body hidden', id }, ...cuerpo.filter(Boolean));
  const cab = h('button', {
    type: 'button', class: 'pl-head', 'aria-expanded': 'false', 'aria-controls': id,
    onclick: () => {
      const abrir = detalle.classList.contains('hidden');
      const lista = fila.parentElement;
      if (lista) for (const otra of lista.querySelectorAll(':scope > .pl-row.abierta')) {
        otra.classList.remove('abierta'); otra.querySelector('.pl-body').classList.add('hidden');
        otra.querySelector('.pl-head').setAttribute('aria-expanded', 'false');
      }
      detalle.classList.toggle('hidden', !abrir); fila.classList.toggle('abierta', abrir);
      cab.setAttribute('aria-expanded', String(abrir));
    },
  },
  h('span', { class: 'user-avatar' }, inicial),
  h('span', { class: 'pl-txt' }, h('span', { class: 'user-name' }, nombre), h('span', { class: 'muted small ellipsis' }, sub)),
  etiqueta,
  h('span', { class: 'pl-chev', 'aria-hidden': 'true' }, '▾'));
  const fila = h('div', { class: 'pl-row' + (inactiva ? ' inactive' : '') }, cab, detalle);
  return fila;
}

/** Vista del principal en Usuarios: solo los administradores secundarios, con cuántos usuarios tiene cada uno. */
async function listaAdmins(lista, recargar) {
  const { data, error } = await sb.rpc('resumen_admins');
  if (error) { lista.replaceChildren(aviso('error', traducirError(error))); return; }
  const secundarios = data.filter(a => !a.principal);
  const ids = secundarios.map(a => a.admin_id);
  // Directos: los de cualquier administrador principal (los que no cuelgan de un secundario).
  const sumar = (filas, campo) => filas.reduce((t, a) => t + (a[campo] || 0), 0);
  const principales = data.filter(a => a.principal);
  const directos = sumar(principales, 'usuarios'), directosConectados = sumar(principales, 'conectados');
  const plural = (n, uno, varios) => `${(n || 0).toLocaleString('es-ES')} ${n === 1 ? uno : varios}`;
  const accion = async (texto, body, peligro = false) => {
    if (!(await confirmar(texto, 'Confirmar', 'Cancelar', peligro))) return;
    try { await llamarAdmin(body); toast('Hecho.'); recargar(); } catch (e) { toast(traducirError(e)); }
  };
  const total = sumar(data, 'usuarios'), conectados = sumar(data, 'conectados');
  const filas = secundarios.map(a => {
    const nombre = a.nombre || a.email;
    const dato = (n, l, cls = '') => h('div', { class: 'stat ' + cls }, h('div', { class: 'stat-num' }, (n || 0).toLocaleString('es-ES')), h('div', { class: 'stat-label' }, l));
    return filaPlegable({
      inicial: nombre.slice(0, 1).toUpperCase(), nombre, sub: a.email, inactiva: !a.activo,
      etiqueta: h('span', { class: 'pill ' + (a.usuarios ? 'pill-admin' : '') }, plural(a.usuarios, 'usuario', 'usuarios')),
    },
    h('div', { class: 'stats stats-mini' },
      dato(a.en_prueba, 'En prueba'), dato(a.con_acceso, 'Con acceso', 'ok'),
      dato(a.desactivados, 'Desactivados', 'bad'), dato(a.sin_revisar, 'Sin revisar'), dato(a.conectados, 'Conectados ahora')),
    h('div', { class: 'user-tags' },
      h('span', { class: 'pill pill-admin' }, 'Admin secundario'),
      h('span', { class: 'pill ' + (a.activo ? 'pill-ok' : 'pill-bad') }, a.activo ? 'Activo' : 'Desactivado')),
    h('div', { class: 'user-actions' },
      h('button', { class: 'btn sm primary', type: 'button', onclick: () => recargar({ admin: { id: a.admin_id, nombre }, pagina: 0 }) }, 'Ver sus usuarios ›'),
      menuAcciones([['Cuenta', [
        ['Quitar rol de administrador', () => accion(`¿Quitar el rol de administrador a ${a.email}? Sus usuarios pasarán a ti.`, { accion: 'rol', id: a.admin_id, rol: 'usuario' })],
        [a.activo ? 'Desactivar cuenta' : 'Reactivar cuenta', () => accion(
          a.activo ? `¿Desactivar a ${a.email}? No podrá iniciar sesión.` : `¿Reactivar a ${a.email}?`,
          { accion: 'activo', id: a.admin_id, activo: !a.activo }, a.activo)],
      ]]])));
  });
  lista.replaceChildren(
    h('div', { class: 'spread' }, h('h2', {}, plural(secundarios.length, 'administrador secundario', 'administradores secundarios')),
      h('span', { class: 'muted small' }, `${plural(total, 'usuario', 'usuarios')} en total · ${plural(conectados, 'conectado', 'conectados')}`)),
    h('p', { class: 'muted small' }, 'Toca uno para ver sus datos. Para nombrar otro, búscalo y usa "Más acciones" → "Hacer administrador".'),
    h('div', { class: 'pl-lista' }, ...(filas.length ? filas : [h('p', { class: 'empty' }, 'Aún no hay administradores secundarios.')])),
    h('button', { class: 'btn block directos', type: 'button', onclick: () => recargar({ admin: { id: 'directos', secundarios: ids }, pagina: 0 }) },
      `Mis usuarios directos: ${directos.toLocaleString('es-ES')} · ${plural(directosConectados, 'conectado', 'conectados')} ›`));
}

/** Tarjeta "Invitar a un usuario" (oculta hasta pulsar "Invitar usuario"). */
function formularioInvitar(zonaTope, alTerminar) {
  const email = h('input', { id: 'inv-email', type: 'email', placeholder: 'correo@ejemplo.com', autocomplete: 'off' });
  const nombre = h('input', { id: 'inv-nombre', type: 'text', placeholder: 'Nombre', maxlength: 80 });
  const nota = h('input', { id: 'inv-nota', type: 'text', maxlength: 300,
    placeholder: esPrincipal() ? 'Opcional' : '¿Quién es? Lo verá el administrador principal' });
  const leer = () => ({ email: email.value.trim().toLowerCase(), nombre: nombre.value.trim(), nota: nota.value.trim() });
  const limpiar = () => { email.value = ''; nombre.value = ''; nota.value = ''; };
  const btnCorreo = h('button', { class: 'btn primary', type: 'submit' }, 'Enviar por correo');
  const btnEnlace = h('button', { class: 'btn', type: 'button', id: 'btn-copiar-enlace' }, 'Copiar enlace');
  btnEnlace.addEventListener('click', async () => {
    const d = leer();
    if (!correoValido(d.email)) return toast('Escribe un correo válido.');
    botonCargando(btnEnlace, true, 'Generando…');
    try { await pedirEnlace(d.email, d.nombre, d.nota); limpiar(); } catch (err) { toast(traducirError(err), 7000); }
    botonCargando(btnEnlace, false);
  });
  const campoInv = (etiqueta, input) => h('label', { class: 'field' }, h('span', { class: 'field-label' }, etiqueta), h('span', { class: 'field-input' }, input));
  return h('section', { class: 'card card-accent' },
    h('h2', {}, 'Invitar a un usuario'),
    h('p', { class: 'muted small' }, 'Entra en la versión de prueba hasta que le des acceso. '
      + '"Copiar enlace" te da un enlace para mandarlo tú y no gasta el cupo de correos.'),
    zonaTope,
    h('form', {
      onsubmit: async e => {
        e.preventDefault();
        const d = leer();
        if (!correoValido(d.email)) return toast('Escribe un correo válido.');
        botonCargando(btnCorreo, true, 'Enviando…');
        try {
          await llamarAdmin({ accion: 'invitar', ...d, redirectTo: redirectApp() });
          toast(`Invitación enviada a ${d.email}.`); limpiar(); alTerminar();
        } catch (err) {
          const txt = traducirError(err);
          toast(/correos en la última hora/.test(txt) ? `${txt} Mientras tanto, usa "Copiar enlace".` : txt, 7000);
        }
        botonCargando(btnCorreo, false);
      },
    },
    h('div', { class: 'grid-campos' }, campoInv('Correo', email), campoInv('Nombre', nombre), campoInv('Nota', nota)),
    h('div', { class: 'row end' }, btnEnlace, btnCorreo)));
}

/** Sesiones abiertas de esos usuarios: Map user_id → [dispositivos], el más reciente primero. */
async function dispositivosDe(ids) {
  const mapa = new Map();
  if (!ids.length) return mapa;
  const { data } = await sb.rpc('dispositivos_de', { p_usuarios: ids });
  for (const d of data || []) { if (!mapa.has(d.user_id)) mapa.set(d.user_id, []); mapa.get(d.user_id).push(d); }
  return mapa;
}

/** Nombre visible de cada administrador (para "Invitado por"). Solo el principal. */
async function nombresDeAdmins() {
  const { data } = await sb.from('perfiles').select('id, email, nombre').eq('rol', 'admin');
  return new Map((data || []).map(a => [a.id, a.nombre || a.email]));
}

/** Tope de invitados en prueba de un administrador no principal (spec 008): lo comprueba también el servidor. */
async function pintarTopeInvitados(zona) {
  const { data } = await sb.from('perfiles').select('id').eq('invitado_por', usuario.id).eq('activo', true);
  const ids = (data || []).map(u => u.id);
  const enPrueba = ids.length - (await accesosVigentes(ids)).size;
  zona.replaceChildren(`Invitados en versión de prueba: ${enPrueba} de 10. `,
    enPrueba >= 10 ? h('strong', {}, 'Has llegado al máximo: da acceso o desactiva alguno para invitar a más.') : '');
}

/** Una persona en la lista de Usuarios: datos, etiquetas, acción principal y menú "Más acciones". */
function filaUsuario(u, { accesos, dispositivos, nombresAdmin, recargar }) {
  const yo = u.id === usuario.id;
  const acceso = accesos.get(u.id);
  // Invitado que aún no ha creado su contraseña (spec 012): lo apunta la base de datos.
  const pendiente = !!u.invitado_por && !u.alta_completada && u.activo;
  const sesiones = dispositivos.get(u.id) || [];
  const textoAcceso = u.rol === 'admin' ? 'Acceso completo (admin)'
    : !acceso ? 'Versión de prueba' : acceso.hasta ? `Acceso hasta ${fechaES(acceso.hasta)}` : 'Acceso sin caducidad';
  // La sesión se renueva más o menos cada hora; ultimo_acceso, cada 5 min con la app a la vista (spec 011).
  const actividad = sesiones.length
    ? new Date(Math.max(new Date(sesiones[0].ultima_actividad), new Date(u.ultimo_acceso || 0))) : null;
  const conectado = !!actividad && Date.now() - actividad < 15 * 60 * 1000;
  const textoSesion = !sesiones.length ? 'Sin sesión abierta'
    : `Sesión abierta: ${resumirNavegador(sesiones[0].navegador)} · ${conectado ? 'conectado ahora' : `activo ${fechaES(actividad.toISOString(), true)}`}`
      + (sesiones.length > 1 ? ` (+${sesiones.length - 1})` : '');

  const accion = async (texto, body, peligro = false) => {
    if (!(await confirmar(texto, 'Confirmar', 'Cancelar', peligro))) return;
    try { await llamarAdmin(body); toast('Hecho.'); recargar(); } catch (e) { toast(traducirError(e)); }
  };

  // Menú "Más acciones", por grupos. Solo aparece lo que se puede hacer con esta persona.
  const grupos = [
    ['Acceso', [
      u.rol !== 'admin' && acceso && ['Quitar acceso', async () => {
        if (!(await confirmar(`¿Quitar el acceso completo a ${u.email}? Volverá a la versión de prueba (conserva sus resultados).`, 'Quitar acceso', 'Cancelar', true))) return;
        const { error } = await sb.from('compras').update({ estado: 'revocada' }).eq('user_id', u.id).eq('estado', 'activa');
        if (error) return toast(traducirError(error));
        toast('Acceso quitado.'); recargar();
      }],
    ]],
    ['Contraseña y sesión', [
      !pendiente && ['Enviar recuperación de contraseña', async () => {
        if (!(await confirmar(`¿Enviar a ${u.email} un enlace para cambiar la contraseña?`, 'Enviar'))) return;
        const captchaToken = await pedirCaptcha();
        if (!captchaToken) return;
        const { error } = await sb.auth.resetPasswordForEmail(u.email, { redirectTo: redirectApp(), captchaToken });
        toast(error ? traducirError(error) : 'Enlace enviado.');
      }],
      !yo && u.activo && [pendiente ? 'Copiar enlace de invitación' : 'Copiar enlace de acceso', async () => {
        toast('Generando enlace…');
        try { await pedirEnlace(u.email, '', '', pendiente); } catch (err) { toast(traducirError(err), 7000); }
      }],
      !yo && sesiones.length && ['Cerrar su sesión', async () => {
        if (!(await confirmar(`¿Cerrar la sesión de ${u.email}? Tendrá que volver a iniciar sesión (su cuenta sigue activa).`, 'Cerrar sesión'))) return;
        const { error } = await sb.rpc('cerrar_dispositivos_de', { p_usuario: u.id });
        if (error) return toast(traducirError(error));
        toast('Sesión cerrada. Saldrá de la app en unos minutos.'); recargar();
      }],
      !yo && esPrincipal() && ['Quitar verificación en dos pasos', () => accion(
        `¿Quitar la verificación en dos pasos de ${u.email}? Podrá entrar solo con su contraseña y, si es administrador, tendrá que volver a activarla para usar el panel.`,
        { accion: 'quitar_mfa', id: u.id }, true)],
    ]],
    ['Cuenta', [
      !yo && esPrincipal() && !u.principal && [u.rol === 'admin' ? 'Quitar rol de administrador' : 'Hacer administrador', () => accion(
        u.rol === 'admin'
          ? `¿Quitar el rol de administrador a ${u.email}? Sus usuarios pasarán a ti.`
          : `¿Hacer administrador a ${u.email}? Podrá invitar usuarios y gestionar solo a los suyos.`,
        { accion: 'rol', id: u.id, rol: u.rol === 'admin' ? 'usuario' : 'admin' })],
      !yo && !u.principal && [u.activo ? 'Desactivar cuenta' : 'Reactivar cuenta', () => accion(
        u.activo ? `¿Desactivar a ${u.email}? No podrá iniciar sesión.` : `¿Reactivar a ${u.email}?`,
        { accion: 'activo', id: u.id, activo: !u.activo }, u.activo)],
      !yo && esPrincipal() && u.rol !== 'admin' && ['Eliminar cuenta', () => accion(
        `¿Eliminar la cuenta de ${u.email} y todos sus resultados? No se puede deshacer.`, { accion: 'eliminar', id: u.id }, true), true],
    ]],
  ];

  const reenviar = async e => {
    const btn = e.currentTarget;
    botonCargando(btn, true, 'Enviando…');
    try { await llamarAdmin({ accion: 'reenviar', id: u.id, redirectTo: redirectApp() }); toast(`Invitación reenviada a ${u.email}.`); }
    catch (err) { toast(traducirError(err), 7000); }
    botonCargando(btn, false);
  };

  const etiquetaEstado = !u.activo ? h('span', { class: 'pill pill-bad' }, 'Desactivado')
    : u.rol === 'admin' ? h('span', { class: 'pill pill-admin' }, u.principal ? 'Principal' : 'Admin')
    : pendiente ? h('span', { class: 'pill pill-pendiente' }, 'Pendiente')
    : h('span', { class: 'pill ' + (acceso ? 'pill-ok' : '') }, acceso ? 'Activo' : 'Prueba');
  return filaPlegable({
    inicial: (u.nombre || u.email).slice(0, 1).toUpperCase(),
    nombre: (u.nombre || 'Sin nombre') + (yo ? ' (tú)' : ''), sub: u.email, etiqueta: etiquetaEstado, inactiva: !u.activo,
  },
  h('div', { class: 'muted small' }, `Alta ${fechaES(u.creado)} · último acceso ${fechaES(u.ultimo_acceso)}`),
  h('div', { class: 'muted small' }, textoSesion),
  esPrincipal() && u.rol === 'usuario'
    ? h('div', { class: 'muted small' }, `Invitado por: ${u.invitado_por ? (nombresAdmin.get(u.invitado_por) || 'un administrador') : 'nadie (registro antiguo)'}`)
    : null,
  h('div', { class: 'user-tags' },
    h('span', { class: 'pill ' + (u.rol === 'admin' ? 'pill-admin' : '') }, u.principal ? 'Principal' : u.rol === 'admin' ? 'Admin' : 'Usuario'),
    pendiente ? h('span', { class: 'pill pill-pendiente' }, 'Invitación pendiente') : null,
    u.revision === 'pendiente' && esPrincipal() ? h('span', { class: 'pill pill-bad' }, 'Sin revisar') : null,
    h('span', { class: 'pill ' + (u.activo ? 'pill-ok' : 'pill-bad') }, u.activo ? 'Activo' : 'Desactivado'),
    h('span', { class: 'pill ' + (u.rol === 'admin' || acceso ? 'pill-ok' : '') }, textoAcceso)),
  h('div', { class: 'user-actions' },
    u.rol === 'admin' ? null : h('button', {
      class: 'btn sm primary', type: 'button', onclick: () => darAcceso(u, recargar),
    }, acceso ? 'Cambiar acceso' : 'Dar acceso'),
    pendiente ? h('button', { class: 'btn sm', type: 'button', onclick: reenviar }, 'Reenviar invitación') : null,
    menuAcciones(grupos)));
}

/** Botón "Más acciones" con un menú desplegable. grupos: [[título, [[texto, fn, peligro?] | falsy, …]], …]. */
function menuAcciones(grupos) {
  const visibles = grupos.map(([t, items]) => [t, items.filter(Boolean)]).filter(([, items]) => items.length);
  if (!visibles.length) return null;
  const menu = h('div', { class: 'menu hidden', role: 'menu' },
    ...visibles.flatMap(([titulo, items], i) => [
      i ? h('hr') : null,
      h('div', { class: 'menu-titulo' }, titulo),
      ...items.map(([texto, fn, peligro]) => h('button', {
        type: 'button', role: 'menuitem', class: peligro ? 'menu-danger' : '', onclick: () => { cerrarMenus(); fn(); },
      }, texto)),
    ]).filter(Boolean));
  const boton = h('button', {
    class: 'btn sm', type: 'button', 'aria-haspopup': 'menu',
    onclick: e => { e.stopPropagation(); const abierto = !menu.classList.contains('hidden'); cerrarMenus(); menu.classList.toggle('hidden', abierto); },
  }, 'Más acciones ▾');
  return h('span', { class: 'menu-ancla' }, boton, menu);
}

/* --- pestaña Incidencias (solo principal, spec 013) --- */

const TIPOS_INCIDENCIA = {
  ayuda: 'Pide ayuda', arranque: 'No arranca', preguntas: 'Sin preguntas', codigo: 'Error de código', servidor: 'Error del servidor',
  datos: 'Error de datos', login: 'Inicio de sesión', enlace: 'Enlace de acceso', sesion: 'Sesión no válida', red: 'Sin conexión',
};

async function adminIncidencias(cont, estado = 'abierta') {
  cont.replaceChildren(h('p', { class: 'muted' }, 'Cargando…'));
  const { data, error } = await sb.from('incidencias')
    .select('ticket, creada, ultima, veces, tipo, mensaje, detalle, contacto, pantalla, app_version, dispositivo, estado, perfiles(nombre, email)')
    .eq('estado', estado).order('ultima', { ascending: false }).limit(100);
  if (error) { cont.replaceChildren(aviso('error', traducirError(error))); return; }
  const recargar = (e = estado) => adminIncidencias(cont, e);
  const cambiar = async i => {
    const { error: e } = await sb.from('incidencias').update({ estado: estado === 'abierta' ? 'resuelta' : 'abierta' }).eq('ticket', i.ticket);
    if (e) return toast(traducirError(e));
    toast(estado === 'abierta' ? 'Incidencia resuelta.' : 'Incidencia abierta de nuevo.'); recargar();
  };
  const copiar = async i => {
    try { await navigator.clipboard.writeText(`Test-Cap: arregla la incidencia ${i.ticket}`); toast('Copiado. Pégalo en Claude.'); }
    catch { toast(`Dile a Claude: arregla la incidencia ${i.ticket}`, 7000); }
  };
  const dato = (t, v) => v ? h('p', { class: 'small inc-dato' }, h('strong', {}, `${t}: `), v) : null;
  const filas = data.map(i => filaPlegable({
    inicial: '!', nombre: i.ticket,
    sub: `${TIPOS_INCIDENCIA[i.tipo] || i.tipo} · ${i.perfiles ? i.perfiles.nombre || i.perfiles.email : 'sin sesión'}`,
    etiqueta: h('span', { class: 'pill ' + (i.tipo === 'ayuda' ? 'pill-admin' : '') }, `×${i.veces}`),
  },
  dato('Qué ha pasado', i.mensaje),
  dato('Usuario', i.perfiles ? `${i.perfiles.nombre || 'Sin nombre'} (${i.perfiles.email})` : i.contacto || 'Sin sesión'),
  dato('Primera vez', fechaES(i.creada, true)), dato('Última vez', fechaES(i.ultima, true)),
  dato('Pantalla y versión', `${i.pantalla || '—'} · ${i.app_version || '—'}`),
  dato('Dispositivo', i.dispositivo), dato('Detalle técnico', i.detalle),
  h('div', { class: 'user-actions' },
    h('button', { class: 'btn sm primary', type: 'button', onclick: () => cambiar(i) }, estado === 'abierta' ? 'Marcar resuelta' : 'Volver a abrir'),
    h('button', { class: 'btn sm', type: 'button', onclick: () => copiar(i) }, 'Copiar para Claude'))));
  cont.replaceChildren(
    h('div', { class: 'row toolbar' }, ['abierta', 'resuelta'].map(e => h('button', {
      class: 'btn sm' + (e === estado ? ' primary' : ''), type: 'button', 'aria-pressed': String(e === estado), onclick: () => recargar(e),
    }, e === 'abierta' ? 'Abiertas' : 'Resueltas'))),
    h('section', { class: 'card' }, filas.length ? h('div', { class: 'pl-lista' }, ...filas)
      : h('p', { class: 'empty' }, estado === 'abierta' ? 'Ninguna incidencia abierta.' : 'Ninguna incidencia resuelta.')));
}

/* --- pestaña Altas nuevas (solo principal) --- */

/** Bandeja del principal (spec 008): altas que aún no ha revisado. */
async function adminAltas(cont) {
  cont.replaceChildren(h('p', { class: 'muted' }, 'Cargando…'));
  const { data, error } = await sb.from('perfiles')
    .select('id, email, nombre, activo, creado, invitado_por, nota_alta')
    .eq('revision', 'pendiente').order('creado', { ascending: false }).limit(100);
  if (error) { cont.replaceChildren(aviso('error', traducirError(error))); return; }
  const ids = [...new Set(data.map(u => u.invitado_por).filter(Boolean))];
  const admins = new Map();
  if (ids.length) {
    const { data: as } = await sb.from('perfiles').select('id, email, nombre').in('id', ids);
    for (const a of as || []) admins.set(a.id, a.nombre ? `${a.nombre} (${a.email})` : a.email);
  }
  const accesos = await accesosVigentes(data.map(u => u.id));
  const recargar = () => adminAltas(cont);
  const filas = data.map(u => h('div', { class: 'user-row' + (u.activo ? '' : ' inactive') },
    h('div', { class: 'user-avatar' }, (u.nombre || u.email).slice(0, 1).toUpperCase()),
    h('div', { class: 'user-main' },
      h('div', { class: 'user-name' }, u.nombre || 'Sin nombre'),
      h('div', { class: 'muted small ellipsis' }, u.email),
      h('div', { class: 'muted small mono' }, `ID ${u.id}`),
      h('div', { class: 'muted small' }, `Alta ${fechaES(u.creado, true)} · invitado por ${admins.get(u.invitado_por) || 'un administrador principal'}`),
      u.nota_alta ? h('div', { class: 'small' }, `Nota del administrador: «${u.nota_alta}»`) : h('div', { class: 'muted small' }, 'Sin nota del administrador.')),
    h('div', { class: 'user-tags' },
      h('span', { class: 'pill ' + (accesos.has(u.id) ? 'pill-ok' : '') }, accesos.has(u.id) ? 'Con acceso' : 'Versión de prueba'),
      u.activo ? null : h('span', { class: 'pill pill-bad' }, 'Suspendido')),
    h('div', { class: 'user-actions' },
      h('button', {
        class: 'btn sm primary', type: 'button',
        onclick: async () => {
          const nota = await pedirNota('Marcar como revisada', `${u.email} sigue como está. Desaparece de esta bandeja.`, 'Marcar revisada');
          if (nota === null) return;
          const { error: e } = await sb.rpc('revisar_alta', { p_usuario: u.id, p_nota: nota });
          if (e) return toast(traducirError(e));
          toast('Alta revisada.'); recargar();
        },
      }, 'Marcar revisada'),
      u.activo ? h('button', {
        class: 'btn sm', type: 'button',
        onclick: async () => {
          const nota = await pedirNota('Suspender', `${u.email} saldrá de la app y no podrá entrar hasta que lo reactives (en Usuarios). Explica el motivo:`, 'Suspender', true);
          if (nota === null) return;
          try {
            await llamarAdmin({ accion: 'activo', id: u.id, activo: false, nota });
            await sb.rpc('revisar_alta', { p_usuario: u.id, p_nota: nota ? `Suspendida: ${nota}` : 'Suspendida' });
            toast('Cuenta suspendida.'); recargar();
          } catch (e) { toast(traducirError(e)); }
        },
      }, 'Suspender') : null,
      h('button', {
        class: 'btn sm danger', type: 'button',
        onclick: async () => {
          if (!(await confirmar(`¿Dar de baja a ${u.email}? Se elimina la cuenta y todos sus resultados. No se puede deshacer.`, 'Dar de baja', 'Cancelar', true))) return;
          try { await llamarAdmin({ accion: 'eliminar', id: u.id }); toast('Cuenta eliminada.'); recargar(); }
          catch (e) { toast(traducirError(e)); }
        },
      }, 'Dar de baja'))));
  cont.replaceChildren(h('section', { class: 'card' },
    h('div', { class: 'spread' }, h('h2', {}, `${data.length} altas sin revisar`)),
    h('p', { class: 'muted small' }, 'Usuarios invitados por los administradores que aún no has revisado. Pueden usar la app mientras tanto '
      + '(en versión de prueba hasta que su administrador les dé acceso).'),
    ...(filas.length ? filas : [h('p', { class: 'empty' }, 'No hay altas pendientes.')])));
}

/* --- pestaña Administradores (solo principal) --- */

/** Panel del principal: cada administrador y sus usuarios. */
async function adminAdmins(cont) {
  cont.replaceChildren(h('p', { class: 'muted' }, 'Cargando…'));
  const { data, error } = await sb.rpc('resumen_admins');
  if (error) { cont.replaceChildren(aviso('error', traducirError(error))); return; }
  const num = n => h('td', { class: 'num' }, (n || 0).toLocaleString('es-ES'));
  cont.replaceChildren(h('section', { class: 'card' },
    h('h2', {}, 'Administradores'),
    h('p', { class: 'muted small' }, 'Para nombrar uno: Usuarios → "Más acciones" → "Hacer administrador". "Conectados" = activos en los últimos 15 minutos.'),
    h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
      h('thead', {}, h('tr', {}, ...['Administrador', 'Usuarios', 'En prueba', 'Con acceso', 'Desactivados', 'Sin revisar', 'Conectados']
        .map(t => h('th', {}, t)))),
      h('tbody', {}, ...data.map(a => h('tr', {},
        h('td', {}, h('div', {}, a.nombre || a.email), h('div', { class: 'muted small' }, a.email),
          h('span', { class: 'pill ' + (a.principal ? 'pill-admin' : '') }, a.principal ? 'Principal' : 'Administrador'),
          a.activo ? null : h('span', { class: 'pill pill-bad' }, 'Desactivado')),
        num(a.usuarios), num(a.en_prueba), num(a.con_acceso), num(a.desactivados), num(a.sin_revisar), num(a.conectados))))))));
}

/* --- pestaña Resultados --- */

async function adminResultados(cont) {
  cont.replaceChildren(h('p', { class: 'muted' }, 'Cargando…'));
  const { data, error } = await sb.from('resultados')
    .select('creado, tipo, modo, preguntas, correctas, porcentaje, aprobado, perfiles(nombre, email)')
    .order('creado', { ascending: false }).limit(100);
  if (error) { cont.replaceChildren(aviso('error', traducirError(error))); return; }
  cont.replaceChildren(h('section', { class: 'card' }, h('h2', {}, 'Últimos 100 tests'), tablaResultados(data, true)));
}

/* --- pestaña Banco de preguntas (solo principal) --- */

async function adminBanco(cont) {
  const zonaCandidato = h('div');
  const zonaVersiones = h('div', {}, h('p', { class: 'muted' }, 'Cargando versiones…'));
  const input = h('input', {
    type: 'file', accept: '.zip,application/zip', class: 'hidden',
    onchange: async e => {
      const f = e.target.files[0]; e.target.value = '';
      if (!f) return;
      zonaCandidato.replaceChildren(h('section', { class: 'card' }, h('p', { class: 'muted' }, `Leyendo y validando ${f.name}…`)));
      try { mostrarCandidato(f, await leerZip(f)); }
      catch (err) { zonaCandidato.replaceChildren(h('section', { class: 'card' }, aviso('error', 'No se puede publicar: ' + err.message))); }
    },
  });

  function mostrarCandidato(file, nuevo) {
    const diff = compararBancos(banco, nuevo);
    const riesgo = (diff.eliminadas + diff.cambiaRespuesta) / Math.max(1, banco.total);
    const igual = nuevo.version === banco.version;
    const fila = (t, v, cls = '') => h('tr', {}, h('td', {}, t), h('td', { class: 'num ' + cls }, v.toLocaleString('es-ES')));
    const btnPub = h('button', { class: 'btn primary', type: 'button', disabled: igual }, 'Publicar para todos');
    btnPub.addEventListener('click', async () => {
      const ok = riesgo > 0.10
        ? await pedirTexto(`Este banco elimina o cambia la respuesta de ${diff.eliminadas + diff.cambiaRespuesta} preguntas (${fmt(riesgo * 100)} %). Es un cambio grande: revisa que el ZIP sea el correcto.`, 'PUBLICAR')
        : await confirmar(`¿Publicar este banco (${nuevo.total.toLocaleString('es-ES')} preguntas) para todos los usuarios?`, 'Publicar');
      if (!ok) return;
      botonCargando(btnPub, true, 'Publicando…');
      try {
        const { data: r, error } = await sb.rpc('publicar_banco', { p_banco: nuevo });
        if (error) throw error;
        toast(`Publicado: ${r.total.toLocaleString('es-ES')} preguntas (muestra gratuita: ${r.muestra}). Los usuarios lo reciben al abrir la app.`, 7000);
        zonaCandidato.replaceChildren();
        await sincronizarBanco();
        adminBanco(cont);
      } catch (err) { toast(traducirError(err), 8000); botonCargando(btnPub, false); }
    });
    zonaCandidato.replaceChildren(h('section', { class: 'card card-accent' },
      h('div', { class: 'spread' }, h('h2', {}, 'ZIP validado'), h('span', { class: 'pill pill-ok' }, 'Sin errores')),
      h('p', { class: 'muted small' }, `${file.name} · fuente del ${fechaES(nuevo.fechaFuente)} · versión ${nuevo.version}`),
      igual ? aviso('info', 'Este ZIP tiene exactamente las mismas preguntas que el banco actual. No hay nada que publicar.') : null,
      riesgo > 0.10 ? aviso('error', `Atención: cambio grande (${fmt(riesgo * 100)} % de preguntas eliminadas o con otra respuesta).`) : null,
      h('div', { class: 'table-wrap' }, h('table', { class: 'table' }, h('tbody', {},
        fila('Preguntas en el ZIP', nuevo.total),
        fila('Nuevas', diff.nuevas, diff.nuevas ? 'txt-ok' : ''),
        fila('Eliminadas', diff.eliminadas, diff.eliminadas ? 'txt-bad' : ''),
        fila('Con la respuesta cambiada', diff.cambiaRespuesta, diff.cambiaRespuesta ? 'txt-bad' : ''),
        fila('Con el texto corregido', diff.cambiaTexto)))),
      h('div', { class: 'row end' },
        h('button', { class: 'btn', type: 'button', onclick: () => zonaCandidato.replaceChildren() }, 'Cancelar'), btnPub)));
  }

  async function cargarVersiones() {
    const [{ data, error }, { data: guardadas }] = await Promise.all([
      sb.from('banco_versiones').select('id, version, fecha_fuente, total, mensaje, creado, perfiles(nombre, email)')
        .order('creado', { ascending: false }).limit(20),
      sb.from('banco_completo').select('version, activo'),
    ]);
    if (error) { zonaVersiones.replaceChildren(aviso('error', traducirError(error))); return; }
    const enServidor = new Map((guardadas || []).map(g => [g.version, g.activo]));
    const activa = (guardadas || []).find(g => g.activo);
    let marcada = false;
    zonaVersiones.replaceChildren(
      h('div', { class: 'spread' }, h('h2', {}, 'Historial de versiones'), h('span', { class: 'muted small' }, 'Las 20 últimas')),
      ...data.map(v => {
        const esActiva = !marcada && activa && v.version === activa.version;
        if (esActiva) marcada = true;
        return h('div', { class: 'version-row' },
          h('div', { class: 'user-main' },
            h('div', { class: 'user-name' }, `#${v.id} · ${v.total.toLocaleString('es-ES')} preguntas`,
              esActiva ? h('span', { class: 'pill pill-ok', style: 'margin-left:8px' }, 'Activa') : null),
            h('div', { class: 'muted small' }, `Fuente del ${fechaES(v.fecha_fuente)} · versión `, h('span', { class: 'mono' }, v.version)),
            h('div', { class: 'muted small' }, `${fechaES(v.creado, true)}${v.perfiles ? ' · ' + (v.perfiles.nombre || v.perfiles.email) : ''}`),
            v.mensaje ? h('div', { class: 'muted small' }, v.mensaje) : null),
          !esActiva && enServidor.has(v.version) && (!activa || v.version !== activa.version)
            ? h('div', { class: 'user-actions' }, h('button', {
              class: 'btn sm', type: 'button',
              onclick: async () => {
                if (!(await confirmar(`¿Volver a la versión ${v.version} (${v.total} preguntas)? Los usuarios la recibirán al abrir la app.`, 'Volver a esta versión'))) return;
                const { error: e } = await sb.rpc('activar_banco', { p_version: v.version });
                if (e) return toast(traducirError(e), 8000);
                toast('Versión activada.'); await sincronizarBanco(); adminBanco(cont);
              },
            }, 'Volver a esta versión')) : null);
      }));
  }

  const btnAct = h('button', {
    class: 'btn', type: 'button',
    onclick: async () => { botonCargando(btnAct, true, 'Buscando…'); await sincronizarBanco({ silencioso: false }).catch(e => toast(e.message)); botonCargando(btnAct, false); adminBanco(cont); },
  }, 'Actualizar este dispositivo');

  cont.replaceChildren(
    h('section', { class: 'card' },
      h('h2', {}, 'Publicar un banco nuevo'),
      h('ol', { class: 'steps' },
        h('li', {}, 'Descarga el ZIP de preguntas en .txt que publica el Ministerio.'),
        h('li', {}, 'Súbelo aquí: la app comprueba todas las preguntas y te enseña qué cambia.'),
        h('li', {}, 'Pulsa "Publicar para todos". Se guarda al momento y cada usuario lo recibe al abrir la app. La muestra gratuita se genera sola.')),
      h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => input.click() }, 'Subir ZIP'), input)),
    zonaCandidato,
    h('section', { class: 'card' },
      h('h2', {}, 'Banco en este dispositivo'),
      h('div', { class: 'stats' },
        h('div', { class: 'stat' }, h('div', { class: 'stat-num' }, banco.total.toLocaleString('es-ES')), h('div', { class: 'stat-label' }, 'Preguntas')),
        h('div', { class: 'stat' }, h('div', { class: 'stat-num sm' }, fechaES(banco.fechaFuente)), h('div', { class: 'stat-label' }, 'Fecha de la fuente')),
        h('div', { class: 'stat' }, h('div', { class: 'stat-num sm mono' }, banco.version), h('div', { class: 'stat-label' }, 'Versión'))),
      h('div', { class: 'row' }, btnAct)),
    h('section', { class: 'card' }, zonaVersiones));
  cargarVersiones();
}

/* --- ventanas y ayudas del panel --- */

/** Dar o cambiar el acceso completo de un usuario (spec 006). Revoca los accesos anteriores y crea uno nuevo. */
function darAcceso(u, alTerminar) {
  const sel = h('select', { id: 'acceso-plazo' },
    h('option', { value: '1' }, '1 mes'), h('option', { value: '3' }, '3 meses'),
    h('option', { value: '6', selected: true }, '6 meses'), h('option', { value: '12' }, '12 meses'),
    h('option', { value: '0' }, 'Sin caducidad'));
  const nota = h('input', { id: 'acceso-nota', type: 'text', maxlength: 200, placeholder: 'Opcional: motivo, pago en mano…' });
  const btnOk = h('button', { class: 'btn primary', type: 'button' }, 'Dar acceso');
  const cerrar = () => capa.remove();
  btnOk.addEventListener('click', async () => {
    const meses = Number(sel.value);
    let hasta = null;
    if (meses) { const d = new Date(); d.setMonth(d.getMonth() + meses); hasta = d.toISOString(); }
    botonCargando(btnOk, true, 'Guardando…');
    const { error: e1 } = await sb.from('compras').update({ estado: 'revocada' })
      .eq('user_id', u.id).eq('estado', 'activa').eq('origen', 'admin');
    const { error: e2 } = e1 ? { error: e1 } : await sb.from('compras').insert({
      user_id: u.id, origen: 'admin', hasta, nota: nota.value.trim() || null, creado_por: usuario.id,
    });
    if (e2) { botonCargando(btnOk, false); return toast(traducirError(e2), 7000); }
    cerrar();
    toast(meses ? `Acceso completo hasta el ${fechaES(hasta)}.` : 'Acceso completo sin caducidad.');
    alTerminar();
  });
  const capa = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' },
    h('div', { class: 'card modal-card' },
      h('h2', {}, 'Dar acceso completo'),
      h('p', { class: 'muted small' }, u.email),
      h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Durante'), h('span', { class: 'field-input' }, sel)),
      h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Nota'), h('span', { class: 'field-input' }, nota)),
      h('p', { class: 'muted small' }, 'Lo verá la próxima vez que abra la app (o en menos de 30 minutos si ya la tiene abierta).'),
      h('div', { class: 'row end' }, h('button', { class: 'btn', type: 'button', onclick: cerrar }, 'Cancelar'), btnOk)));
  document.body.append(capa);
  sel.focus();
}

/** Pide una nota opcional. Devuelve el texto ('' si vacío) o null si se cancela. */
function pedirNota(titulo, mensaje, aceptar, peligro = false) {
  return new Promise(resolve => {
    const input = h('textarea', { id: 'nota-texto', rows: 3, maxlength: 300, placeholder: 'Nota (opcional)' });
    const cerrar = v => { capa.remove(); resolve(v); };
    const capa = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' },
      h('div', { class: 'card modal-card' },
        h('h2', {}, titulo), h('p', { class: 'small' }, mensaje),
        h('label', { class: 'field' }, h('span', { class: 'field-input' }, input)),
        h('div', { class: 'row end' },
          h('button', { class: 'btn', type: 'button', onclick: () => cerrar(null) }, 'Cancelar'),
          h('button', { class: 'btn ' + (peligro ? 'danger-solid' : 'primary'), type: 'button', onclick: () => cerrar(input.value.trim()) }, aceptar))));
    document.body.append(capa);
    input.focus();
  });
}

/** Pide escribir una palabra para confirmar algo arriesgado (publicar un banco con muchos cambios). */
function pedirTexto(mensaje, esperado) {
  return new Promise(resolve => {
    const input = h('input', { id: 'confirmar-texto', type: 'text', autocomplete: 'off', placeholder: esperado });
    const cerrar = v => { capa.remove(); resolve(v); };
    const capa = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' },
      h('div', { class: 'card modal-card' },
        h('p', {}, mensaje),
        h('label', { class: 'field' }, h('span', { class: 'field-label' }, `Escribe ${esperado} para confirmar`), h('span', { class: 'field-input' }, input)),
        h('div', { class: 'row end' },
          h('button', { class: 'btn', type: 'button', onclick: () => cerrar(false) }, 'Cancelar'),
          h('button', { class: 'btn danger-solid', type: 'button', onclick: () => cerrar(input.value.trim().toUpperCase() === esperado) }, 'Publicar'))));
    document.body.append(capa);
    input.focus();
  });
}

/** Resumen legible del navegador de una sesión (sin IP ni datos identificativos). */
function resumirNavegador(ua = '') {
  const so = /android/i.test(ua) ? 'Android' : /iphone|ipad|ipod/i.test(ua) ? 'iPhone/iPad'
    : /windows/i.test(ua) ? 'Windows' : /mac os/i.test(ua) ? 'Mac' : /linux/i.test(ua) ? 'Linux' : 'Dispositivo';
  const app = /; wv\)/.test(ua) ? 'app instalada (APK)' : /edg\//i.test(ua) ? 'Edge' : /firefox/i.test(ua) ? 'Firefox'
    : /chrome|crios/i.test(ua) ? 'Chrome' : /safari/i.test(ua) ? 'Safari' : 'navegador';
  return `${so} · ${app}`;
}

/* ---------- arranque ---------- */

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  installPrompt = e;
  if (usuario && (!session || session.terminado)) pantallaInicio();
});

document.getElementById('btn-home').addEventListener('click', () => { if (usuario) irA(pantallaInicio); });

function errorFatal(titulo, texto, tipo = 'arranque') {
  reportar(tipo, `${titulo}: ${texto}`);
  render(h('div', { class: 'auth-form solo' }, h('div', { class: 'auth-card' }, h('h2', {}, titulo), h('p', {}, texto),
    h('button', { class: 'btn primary', type: 'button', onclick: () => location.reload() }, 'Reintentar'),
    h('p', { class: 'auth-alt' }, botonAyuda()))));
}

/** Con la verificación activada, cambiar la contraseña exige antes el código. */
async function irANuevaClave() {
  const aal = await nivelVerificacion();
  if (aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') pantallaCodigoMfa(pantallaNuevaClave);
  else pantallaNuevaClave();
}

/* --- actualizaciones y conexión (spec 009) --- */

/**
 * Versión de la app: número que sube con cada cambio (la fecha AAAAMMDD; si ya se usó ese día, el siguiente).
 * Tiene que ser igual a "ultima" de version.json; lo exige scripts/version.mjs en cada pull request.
 * Para obligar a todos a actualizar, pon también ese número en "minima".
 */
const APP_VERSION = 20270101;

/**
 * ¿El app.js publicado es ya más nuevo que el que está en marcha? Se lee su número, no la huella (ETag): GitHub Pages
 * da huellas distintas para el mismo archivo según el servidor que responda, y el aviso salía sin haber cambios.
 */
async function hayVersionNueva() {
  const r = await fetch('app.js', { cache: 'no-store' });
  const m = r.ok && /^const APP_VERSION = (\d+);/m.exec(await r.text());
  return !!m && Number(m[1]) > APP_VERSION;
}

/** Baja los archivos saltándose la copia guardada y recarga; con un simple reload() podría volver a arrancar la anterior. */
async function actualizarApp() {
  try { await Promise.all(['./', 'app.js', 'styles.css', 'index.html'].map(f => fetch(f, { cache: 'reload' }))); } catch { /* sin red: se recarga igual */ }
  location.reload();
}

/** versionCode del APK instalado (null en la web o en un APK sin el plugin App). */
async function buildApk() {
  const App = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
  if (!App || !App.getInfo) return null;
  try { const n = Number((await App.getInfo()).build); return Number.isFinite(n) ? n : null; } catch { return null; }
}

/** Mira si hay versión nueva, obligatoria o un APK mínimo. Se llama al abrir, al volver a la app y cada 5 minutos. */
async function comprobarVersion() {
  if (!navigator.onLine || !/^https?:$/.test(location.protocol)) return;
  try {
    const r = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return;
    const v = await r.json();
    const build = await buildApk();
    if (build != null && v.apk_minimo && build < v.apk_minimo) return avisoVersion('apk', v);
    if (v.minima && APP_VERSION < v.minima) return avisoVersion('obligatoria', v);
    if (v.ultima > APP_VERSION && await hayVersionNueva()) avisoVersion('nueva', v);
  } catch { /* sin datos de versión: se vuelve a mirar más tarde */ }
}

/** Barra "Hay una versión nueva". "obligatoria" y "apk" no se pueden cerrar. */
function avisoVersion(tipo, v) {
  const previo = document.getElementById('aviso-version');
  if (previo && previo.dataset.tipo === tipo) return;
  if (previo) previo.remove();
  const bloquea = tipo !== 'nueva';
  const textos = {
    nueva: ['Hay una versión nueva de Test CAP', 'Actualiza para tener los últimos cambios.'],
    obligatoria: ['Actualización obligatoria', 'Hay que actualizar para seguir usando la app. Si estás en un test, se perderá el que llevas.'],
    apk: ['Instala la nueva versión de la app', 'Descárgala, ábrela y pulsa "Actualizar". Tus datos se mantienen.'],
  };
  const [titulo, texto] = textos[tipo];
  const urlApk = (v && v.apk_url) || 'https://github.com/wilfredmorales/Test-Cap/raw/main/dist/test-cap.apk';
  const aviso = h('div', { id: 'aviso-version', class: 'aviso-version' + (bloquea ? ' bloquea' : ''), 'data-tipo': tipo, role: 'alertdialog', 'aria-labelledby': 'aviso-version-t' },
    h('div', { class: 'aviso-version-caja' },
      h('strong', { id: 'aviso-version-t' }, titulo),
      h('p', { class: 'small' }, texto),
      h('div', { class: 'row' },
        tipo === 'apk'
          ? h('a', { class: 'btn primary', href: urlApk, target: '_blank', rel: 'noopener' }, 'Descargar')
          : h('button', { class: 'btn primary', type: 'button', onclick: e => { e.currentTarget.disabled = true; actualizarApp(); } }, 'Actualizar'),
        bloquea ? null : h('button', { class: 'btn', type: 'button', onclick: () => aviso.remove() }, 'Más tarde'))));
  document.body.append(aviso);
}

/** Falso solo cuando se ha comprobado que no hay red. En el APK sin permiso de red, navigator.onLine dice siempre que sí. */
let hayRed = true;
let comprobandoRed = false;
const RED_CADA = 15000, RED_ESPERA = 8000, RED_REINTENTO = 2000;

/** Cualquier respuesta, aunque sea de error, significa que hay red. */
async function responde(url) {
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), RED_ESPERA);
  try { await fetch(url, { method: 'HEAD', cache: 'no-store', signal: corte.signal }); return true; }
  catch { return false; } finally { clearTimeout(reloj); }
}

/** Pide un archivo mínimo a la web. */
const respondeLaWeb = () => responde(`version.json?red=${Date.now()}`);

/**
 * ¿Responde la web o, si GitHub está caído, Supabase? (spec 010). A la vez, para no tardar más en avisar.
 * Sin clave, Supabase contesta 401 en la puerta de entrada, sin gastar base de datos.
 */
function respondeAlguien() {
  return new Promise(resolver => {
    const pruebas = [respondeLaWeb(), responde(`${SUPABASE_URL}/auth/v1/health`)];
    pruebas.forEach(p => p.then(ok => { if (ok) resolver(true); }));
    Promise.all(pruebas).then(() => resolver(false));
  });
}

/** Comprueba la red de verdad (spec 009). Hacen falta dos fallos seguidos para bloquear, así un microcorte no molesta. */
async function comprobarRed() {
  if (comprobandoRed || !/^https?:$/.test(location.protocol)) return;
  comprobandoRed = true;
  try {
    let ok = navigator.onLine && await (hayRed ? respondeLaWeb() : respondeAlguien());
    if (!ok && navigator.onLine && hayRed) {
      await new Promise(r => setTimeout(r, RED_REINTENTO));
      ok = await respondeAlguien();
    }
    const vuelve = ok && !hayRed;
    hayRed = ok;
    pintarConexion();
    if (vuelve) { vaciarIncidencias(); vaciarCola(); comprobarCuentaViva(); comprobarVersion(); }
  } finally { comprobandoRed = false; }
}

/** La app funciona solo con internet: sin conexión, una capa lo dice y bloquea hasta que vuelva. */
function pintarConexion() {
  const capa = document.getElementById('sin-conexion');
  if (navigator.onLine && hayRed) { if (capa) capa.remove(); return; }
  if (capa) return;
  if (document.activeElement) document.activeElement.blur(); // que el teclado no siga actuando detrás
  document.body.append(h('div', { id: 'sin-conexion', class: 'aviso-version bloquea', role: 'alertdialog', 'aria-labelledby': 'sin-conexion-t' },
    h('div', { class: 'aviso-version-caja' },
      h('strong', { id: 'sin-conexion-t' }, 'Sin conexión a internet'),
      h('p', { class: 'small' }, 'Test CAP necesita internet. Esto se quita solo al volver la conexión.'),
      h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: comprobarRed }, 'Reintentar')))));
}
window.addEventListener('offline', () => { hayRed = false; pintarConexion(); });
window.addEventListener('online', comprobarRed);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { comprobarRed(); comprobarVersion(); } });

async function init() {
  // Sin modo sin conexión (spec 009): se dan de baja los service workers y cachés que quedaran.
  try {
    if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())).catch(() => {});
    if (window.caches) caches.keys().then(ks => ks.forEach(k => caches.delete(k))).catch(() => {});
  } catch { /* nada que limpiar */ }
  pintarConexion();
  comprobarRed();
  setInterval(() => { if (document.visibilityState === 'visible') comprobarRed(); }, RED_CADA);
  comprobarVersion();
  setInterval(comprobarVersion, 5 * 60 * 1000);
  if (!window.supabase) return errorFatal('No se pudo iniciar', 'Falta la librería de cuentas. Recarga la página.');

  // Errores que vuelven en el enlace del correo (caducado, ya usado...)
  const params = new URLSearchParams(location.hash.slice(1));
  const errorEnlace = params.get('error_description');
  const enlaceAcceso = leerEnlaceAcceso();
  enRecuperacion = !enlaceAcceso && params.get('type') === 'recovery';
  const esInvitacion = !enlaceAcceso && params.get('type') === 'invite';

  sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'cap-auth' },
    global: { fetch: fetchVigilado },
  });
  vaciarIncidencias();
  sb.auth.onAuthStateChange((evento, s) => {
    if (evento === 'PASSWORD_RECOVERY') { enRecuperacion = true; setTimeout(irANuevaClave, 0); }
    if (evento === 'SIGNED_OUT' && usuario) { usuario = null; perfil = null; setTimeout(() => pantallaLogin({ info: `Tu sesión ha terminado. ${MOTIVO_OTRO_DISPOSITIVO}` }), 0); }
    if (evento === 'TOKEN_REFRESHED' && s && usuario) vaciarCola();
  });

  const { data } = await sb.auth.getSession();
  if (enlaceAcceso) {
    if (enlaceAcceso.valido) { pantallaAceptarEnlace(enlaceAcceso, data.session ? data.session.user.email : ''); return; }
    borrarEnlaceDeLaBarra();
    if (!data.session) { pantallaLogin({ error: 'El enlace está incompleto. Cópialo entero o pide otro a tu administrador.' }); return; }
  }
  if (location.hash && /access_token|error/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
  if (enRecuperacion && data.session) { irANuevaClave(); return; }
  // El enlace de invitación ya inicia sesión: antes de entrar, el invitado crea su contraseña.
  // Se recuerda por si cierra la app sin hacerlo.
  if (esInvitacion && data.session) lsSet('cap.claveInvitacionPendiente', data.session.user.id);
  if (data.session && lsGet('cap.claveInvitacionPendiente', null) === data.session.user.id) { pantallaNuevaClave(true); return; }
  if (data.session) await entrarConSesion(data.session);
  else if (errorEnlace) reportar('enlace', errorEnlace);
  if (!data.session) pantallaLogin({ error: errorEnlace ? traducirError({ message: errorEnlace }) : null });
}

document.addEventListener('DOMContentLoaded', init);
// Otro enlace abierto en esta misma pestaña solo cambia lo que va tras #: la página no se recarga sola.
window.addEventListener('hashchange', () => { if (leerEnlaceAcceso()) location.reload(); });
