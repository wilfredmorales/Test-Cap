# Mapa del código — Test-Cap

## Qué hace la app
Tests del CAP de mercancías y viajeros (web/PWA y APK con Capacitor). Todo el código de la app está en `app.js`; las cuentas, roles, resultados y el banco completo viven en Supabase (proyecto Test-CAP), protegidos con RLS, captcha Turnstile y verificación en dos pasos para administradores.

> El **Inventario** se genera solo (no editar a mano). La tabla **Dónde tocar** sí se mantiene a mano cuando algo cambia de sitio.
> Ver impacto de un cambio: `npm run impacto`. Estado de las capas automáticas: `npm run mapa:estado`.

## Dónde tocar
| Si quieres cambiar… | Archivo | Sección / función |
|---|---|---|
| Precio, meses de acceso, contacto, URLs, activar pagos | `app.js` | configuración → `PRECIO_TEXTO`, `MESES_ACCESO`, `PAGOS_ACTIVOS`, `CHECKOUT_URL` |
| Tipos de test y puntuación por defecto | `app.js` | configuración → `TIPOS`, `MODOS`, `PUNTUACION_DEFECTO` |
| Cómo se corrige un test (aciertos, fallos, nota) | `app.js` | test → `calcular()`, `terminarTest()` |
| Pantalla del test, temporizador | `app.js` | test → `pantallaTest()`, `arrancarTimer()` |
| Elegir temas y configurar un test | `app.js` | configuración del test → `pantallaTemas()`, `pantallaConfig()` |
| Pantalla de inicio, tarjeta de acceso/compra | `app.js` | pantalla de inicio → `pantallaInicio()`, `tarjetaAcceso()`, `pantallaComprar()` |
| Login, registro, recuperar contraseña | `app.js` | pantallas de acceso → `pantallaLogin()`, `pantallaRecuperar()`, `pantallaNuevaClave()` |
| Mensajes de error de acceso | `app.js` | cuentas (Supabase Auth) → `traducirError()` |
| Captcha | `app.js` | captcha → `pedirCaptcha()` (+ `TURNSTILE_SITEKEY`) |
| Verificación en dos pasos | `app.js` | verificación en dos pasos (TOTP) → `seccionMfa()`, `activarMfa()` |
| Límite de dispositivos / expulsar sesión | `app.js` + `supabase/migrations/…010_limite_dispositivos.sql` y `…012_mi_estado.sql` | la cuenta sigue existiendo y activa → `comprobarCuentaViva()`, `motivoDeSalida()`, `expulsar()` |
| Quién sale como "conectado" (última actividad) | `supabase/migrations/…013_conectados_reales.sql` + `app.js` | `mi_estado()` la apunta y `resumen_admins()` la cuenta; administración → `listaAdmins()`, `filaUsuario()` |
| Banco de preguntas (descarga, actualización) | `app.js` | banco de preguntas → `sincronizarBanco()`, `compararBancos()` |
| Importar el ZIP oficial de .txt | `app.js` | importar el ZIP oficial → `leerZip()`, `parseTxt()` |
| Historial y resultados guardados | `app.js` | historial / resultados en el servidor → `pantallaHistorial()`, `vaciarCola()` |
| Mi cuenta, borrar cuenta | `app.js` + `supabase/functions/mi-cuenta` | mi cuenta → `pantallaPerfil()`, `eliminarMiCuenta()` |
| Panel de administración (secciones, su orden y la barra lateral) | `app.js` + `styles.css` | administración → `pestanasAdmin()`, `pantallaAdmin()` y `adminResumen/Usuarios/Altas/Admins/Resultados/Banco()`; estilos en `styles.css` → "panel de administración: barra lateral" |
| Fila de un usuario y su menú "Más acciones" | `app.js` | administración → `filaUsuario()`, `menuAcciones()` |
| Listas compactas que se abren en tarjeta; vista de administradores del principal | `app.js` + `styles.css` | administración → `filaPlegable()`, `listaAdmins()`; estilos en `styles.css` → "listas compactas" |
| Estilo "edición vibrante" (paleta y colores por componente) | `styles.css` | bloque final "Edición vibrante" |
| Barra inferior (Inicio, Tests, Progreso, Mi cuenta) | `app.js` + `styles.css` | `pintarBarraInferior()`, variable `vista` en `render()`; estilos → "Diseño de la propuesta" |
| Invitar usuarios (formulario, tope de invitados) | `app.js` | administración → `formularioInvitar()`, `pintarTopeInvitados()` |
| Página que se abre con un enlace de invitación o de contraseña | `app.js` + `docs/correos/plantillas.md` | pantallas de acceso → `leerEnlaceAcceso()`, `montarEnlaceAcceso()`, `pantallaAceptarEnlace()` |
| Invitación pendiente y reenviarla | `app.js` + `supabase/functions/admin-usuarios` (acción `reenviar`) + `supabase/migrations/…014_alta_completada.sql` | administración → `filaUsuario()` |
| Acciones de administrador en el servidor | `supabase/functions/admin-usuarios/index.ts` | — |
| Publicar una versión del banco | `supabase/functions/publicar-banco` + `app.js` → `adminBanco()` | — |
| Permisos de la base de datos (RLS, RPC) | `supabase/migrations/` (nueva migración + su `_down`) | probar con `supabase/tests/seguridad_rls.sql` |
| Estilos y colores | `styles.css` | — |
| Seguridad de la página (CSP), carga de scripts | `index.html` | — |
| Aviso de versión nueva, versión mínima, APK mínimo, pantalla sin conexión | `app.js` + `version.json` (los dos números a la vez; lo comprueba `scripts/version.mjs`) | actualizaciones y conexión → `comprobarVersion()`, `hayVersionNueva()`, `avisoVersion()`, `actualizarApp()`, `comprobarRed()`, `respondeAlguien()`, `pintarConexion()`, `APP_VERSION` |
| La app es solo con internet (`sw.js` se da de baja; el APK carga la web) | `sw.js`, `capacitor.config.json`, `sin-conexion.html` | — |
| Compilar el APK | `.github/workflows/apk-android.yml`, `capacitor.config.json` | — |

## Inventario (automático, no editar a mano)
<!-- AUTO:INICIO -->
- **app.js** (2726 líneas) ⚠️ grande, valorar dividir
  - 📁 configuración
    - `esAdmin()` — función · ← usada por `cerrarSesion()`, `esPrincipal()`, `nombreRol()`, `pantallaAdmin()`, `pantallaPerfil()`, `pintarCabecera()`, `seccionMfa()`
    - `esPrincipal()` — función · ← usada por `adminResumen()`, `adminUsuarios()`, `filaUsuario()`, `formularioInvitar()`, `nombreRol()`, `pantallaAdmin()`, `pestanasAdmin()`, `seccionMfa()`
    - `nombreRol()` — función · ← usada por `pantallaPerfil()`, `pintarCabecera()`
    - `redirectApp()` — función · ← usada por `filaUsuario()`, `formularioInvitar()`, `montarEnlaceAcceso()`, `pantallaLogin()`, `pantallaRecuperar()`, `pantallaRegistro()`, `pedirEnlace()`, `reenviar()`
  - 📁 utilidades
    - `$app()` — función · ← usada por `render()`, inicio (app.js)
    - `h()` — función · ← usada por `activarMfa()`, `adminAdmins()`, `adminAltas()`, `adminBanco()`, `adminResultados()`, `adminResumen()`, `adminUsuarios()`, `aviso()`, `avisoOrigen()`, `avisoVersion()`, `campo()`, `campoInv()`, `cargarVersiones()`, `confirmar()`, `darAcceso()`, `dato()`, `eliminarMiCuenta()`, `entrarConSesion()`, `errorFatal()`, `fila()`, `filaPlegable()`, `filaUsuario()`, `formularioInvitar()`, `icono()`, `item()`, `listaAdmins()`, `marcoAcceso()`, `menuAcciones()`, `modo()`, `mostrarCandidato()`, `mostrarEnlace()`, `num()`, `pantallaAceptarEnlace()`, `pantallaAdmin()`, `pantallaCodigoMfa()`, `pantallaComprar()`, `pantallaConfig()`, `pantallaHistorial()`, `pantallaInicio()`, `pantallaLogin()`, `pantallaNuevaClave()`, `pantallaPerfil()`, `pantallaRecuperar()`, `pantallaRegistro()`, `pantallaResultado()`, `pantallaRevision()`, `pantallaTemas()`, `pantallaTest()`, `pedirCaptcha()`, `pedirNota()`, `pedirTexto()`, `pintarBarraInferior()`, `pintarCabecera()`, `pintarConexion()`, `pintarTopeInvitados()`, `seccionMfa()`, `stat()`, `tablaResultados()`, `tarjetaAcceso()`, `tarjetaInstalar()`
    - `icono()` — función · ← usada por `campo()`, `item()`, `modo()`, `pantallaAdmin()`, `pintarCabecera()`
    - `render()` — función · ← usada por `entrarConSesion()`, `errorFatal()`, `pantallaAceptarEnlace()`, `pantallaAdmin()`, `pantallaCodigoMfa()`, `pantallaComprar()`, `pantallaConfig()`, `pantallaHistorial()`, `pantallaInicio()`, `pantallaLogin()`, `pantallaNuevaClave()`, `pantallaPerfil()`, `pantallaRecuperar()`, `pantallaRegistro()`, `pantallaResultado()`, `pantallaRevision()`, `pantallaTemas()`, `pantallaTest()`
  - 📁 animaciones de entrada al hacer scroll
    - `sinMovimiento()` — función · ← usada por `prepararEntrada()`
    - `prepararEntrada()` — función · ← usada por inicio (app.js)
    - `toast()` — función · ← usada por `accion()`, `activarMfa()`, `adminAltas()`, `adminBanco()`, `cargarVersiones()`, `darAcceso()`, `filaUsuario()`, `formularioInvitar()`, `mostrarCandidato()`, `mostrarEnlace()`, `pantallaComprar()`, `pantallaConfig()`, `pantallaLogin()`, `pantallaNuevaClave()`, `pantallaTemas()`, `pantallaTest()`, `pedirCaptcha()`, `reenviar()`, `seccionMfa()`, `sincronizarBanco()`, `tick()`
    - `confirmar()` — función · ← usada por `accion()`, `adminAltas()`, `cargarVersiones()`, `confirmarTerminar()`, `filaUsuario()`, `irA()`, `mostrarCandidato()`, `seccionMfa()`
    - `cerrar()` — función · ← usada por `confirmar()`
  - 📁 captcha
    - `cargarTurnstile()` — función · ← usada por `pedirCaptcha()`
    - `fallo()` — función · ← usada por `cargarTurnstile()`
    - `pedirCaptcha()` — función · ← usada por `eliminarMiCuenta()`, `filaUsuario()`, `pantallaLogin()`, `pantallaRecuperar()`, `pantallaRegistro()`
    - `cerrar()` — función · ← usada por `pedirCaptcha()`
    - `clave()` — función · ← usada por `LS.cola()`, `LS.perfil()`, `LS.prefs()`, `LS.session()`, `LS.stats()`, `sincronizarBanco()`
    - `lsGet()` — función · ← usada por `cargarPerfil()`, `encolarResultado()`, `entrarConSesion()`, `falladasDe()`, `init()`, `pantallaHistorial()`, `pantallaInicio()`, `prefs()`, `registrarStats()`, `sincronizarBanco()`, `vaciarCola()`
    - `lsSet()` — función · ← usada por `aplicarBanco()`, `cargarPerfil()`, `encolarResultado()`, `guardarPref()`, `guardarSesion()`, `init()`, `pantallaAceptarEnlace()`, `pantallaPerfil()`, `registrarStats()`, `sincronizarBanco()`, `vaciarCola()`
    - `lsDel()` — función · ← usada por `eliminarMiCuenta()`, `entrarConSesion()`, `pantallaInicio()`, `pantallaNuevaClave()`, `pantallaResultado()`, `pantallaRevision()`, `pantallaTest()`, `salirDeSupabase()`
    - `LS.prefs()` — método · ← usada por `guardarPref()`, `prefs()`
    - `LS.stats()` — método · ← usada por `falladasDe()`, `registrarStats()`
    - `LS.session()` — método · ← usada por `entrarConSesion()`, `guardarSesion()`, `pantallaInicio()`, `pantallaResultado()`, `pantallaRevision()`, `pantallaTest()`
    - `LS.cola()` — método · ← usada por `encolarResultado()`, `pantallaHistorial()`, `vaciarCola()`
    - `LS.perfil()` — método · ← usada por `cargarPerfil()`, `pantallaPerfil()`
    - `shuffle()` — función · ← usada por `pantallaConfig()`
    - `fmt()` — función · ← usada por `adminResumen()`, `mostrarCandidato()`, `pantallaHistorial()`, `pantallaResultado()`, `tablaResultados()`
    - `letra()` — función · ← usada por `pantallaRevision()`, `pantallaTest()`, `parseTxt()`
    - `uuid()` — función · ← usada por `empezarTest()`, `terminarTest()`
    - `fechaES()` — función · ← usada por `adminAltas()`, `adminBanco()`, `avisoOrigen()`, `cargarVersiones()`, `darAcceso()`, `filaUsuario()`, `mostrarCandidato()`, `seccionMfa()`, `tablaResultados()`, `textoAcceso()`
    - `correoValido()` — función · ← usada por `formularioInvitar()`, `pantallaLogin()`, `pantallaRecuperar()`, `pantallaRegistro()`
  - 📁 IndexedDB (banco guardado en el dispositivo)
    - `idb()` — función · ← usada por `idbGet()`, `idbSet()`
    - `idbGet()` — función · ← usada por `sincronizarBanco()`
    - `idbSet()` — función · ← usada por `aplicarBanco()`, `sincronizarBanco()`
  - 📁 banco de preguntas
    - `usarBanco()` — función · ← usada por `aplicarBanco()`, `sincronizarBanco()`
    - `sincronizarBanco()` — función · 🗄️ RPC `mi_acceso`, tabla dinámica ⚠️ · ← usada por `adminBanco()`, `cargarVersiones()`, `comprobarCuentaViva()`, `entrarConSesion()`, `mostrarCandidato()`
    - `compararBancos()` — función · ← usada por `aplicarBanco()`, `mostrarCandidato()`, `sincronizarBanco()`
    - `resumenCambios()` — función · ← usada por `sincronizarBanco()`
    - `aplicarBanco()` — función · ← nadie la usa (¿sobra? revisa llamadas dinámicas)
  - 📁 importar el ZIP oficial de .txt
    - `parseTxt()` — función · ← usada por `leerZip()`
    - `textoCanonico()` — función · ← usada por `leerZip()`
    - `hashTexto()` — función · ← usada por `leerZip()`
    - `leerZip()` — función · ← usada por `adminBanco()`
  - 📁 cuentas (Supabase Auth)
    - `traducirError()` — función · ← usada por `accion()`, `activarMfa()`, `adminAdmins()`, `adminAltas()`, `adminResultados()`, `adminResumen()`, `adminUsuarios()`, `cargarVersiones()`, `darAcceso()`, `eliminarMiCuenta()`, `entrarConSesion()`, `filaUsuario()`, `formularioInvitar()`, `init()`, `listaAdmins()`, `mostrarCandidato()`, `pantallaAceptarEnlace()`, `pantallaCodigoMfa()`, `pantallaHistorial()`, `pantallaLogin()`, `pantallaNuevaClave()`, `pantallaPerfil()`, `pantallaRecuperar()`, `pantallaRegistro()`, `reenviar()`, `seccionMfa()`, `sincronizarBanco()`
    - `claveSegura()` — función · ← usada por `pantallaNuevaClave()`, `pantallaPerfil()`, `pantallaRegistro()`
    - `cargarPerfil()` — función · 🗄️ tabla `perfiles` · ← usada por `entrarConSesion()`
    - `entrarConSesion()` — función · ← usada por `init()`, `pantallaLogin()`, `pantallaNuevaClave()`, `pantallaRegistro()`
    - `salirDeSupabase()` — función · ← usada por `cerrarSesion()`, `entrarConSesion()`, `expulsar()`
    - `cerrarSesion()` — función · ← usada por `pantallaCodigoMfa()`, `pantallaNuevaClave()`, `pantallaPerfil()`, `pintarCabecera()`
  - 📁 verificación en dos pasos (TOTP)
    - `nivelVerificacion()` — función · ← usada por `entrarConSesion()`, `irANuevaClave()`, `pantallaAdmin()`
    - `factoresTotp()` — función · ← usada por `pantallaCodigoMfa()`, `seccionMfa()`
    - `pantallaCodigoMfa()` — función · ← usada por `entrarConSesion()`, `irANuevaClave()`
    - `seccionMfa()` — función · ← usada por `activarMfa()`, `pantallaPerfil()`
    - `activarMfa()` — función · ⚠️ 62 líneas · ← usada por `seccionMfa()`
  - 📁 pantallas de acceso
    - `campo()` — función · ← usada por `activarMfa()`, `pantallaCodigoMfa()`, `pantallaLogin()`, `pantallaNuevaClave()`, `pantallaPerfil()`, `pantallaRecuperar()`, `pantallaRegistro()`
    - `marcoAcceso()` — función · ← usada por `pantallaAceptarEnlace()`, `pantallaCodigoMfa()`, `pantallaLogin()`, `pantallaNuevaClave()`, `pantallaRecuperar()`, `pantallaRegistro()`
    - `aviso()` — función · ← usada por `activarMfa()`, `adminAdmins()`, `adminAltas()`, `adminBanco()`, `adminResultados()`, `adminResumen()`, `adminUsuarios()`, `cargarVersiones()`, `eliminarMiCuenta()`, `listaAdmins()`, `mostrarCandidato()`, `mostrarEnlace()`, `pantallaAceptarEnlace()`, `pantallaCodigoMfa()`, `pantallaComprar()`, `pantallaHistorial()`, `pantallaLogin()`, `pantallaNuevaClave()`, `pantallaPerfil()`, `pantallaRecuperar()`, `pantallaRegistro()`, `seccionMfa()`
    - `botonCargando()` — función · ← usada por `activarMfa()`, `adminBanco()`, `darAcceso()`, `eliminarMiCuenta()`, `formularioInvitar()`, `mostrarCandidato()`, `pantallaAceptarEnlace()`, `pantallaCodigoMfa()`, `pantallaLogin()`, `pantallaNuevaClave()`, `pantallaPerfil()`, `pantallaRecuperar()`, `pantallaRegistro()`, `reenviar()`, `seccionMfa()`
    - `pausaTrasError()` — función · ← usada por `activarMfa()`, `pantallaCodigoMfa()`
    - `pantallaLogin()` — función · ← usada por `cerrarSesion()`, `entrarConSesion()`, `expulsar()`, `init()`, `pantallaAceptarEnlace()`, `pantallaNuevaClave()`, `pantallaRecuperar()`, `pantallaRegistro()`
    - `pantallaRegistro()` — función · ← nadie la usa (¿sobra? revisa llamadas dinámicas)
    - `pantallaRecuperar()` — función · ← usada por `pantallaLogin()`
    - `leerEnlaceAcceso()` — función · ← usada por `init()`, inicio (app.js)
    - `montarEnlaceAcceso()` — función · ← usada por `pedirEnlace()`
    - `borrarEnlaceDeLaBarra()` — función · ← usada por `init()`, `pantallaAceptarEnlace()`
    - `pantallaAceptarEnlace()` — función · ← usada por `init()`
    - `pantallaNuevaClave()` — función · ← usada por `init()`, `irANuevaClave()`, `pantallaAceptarEnlace()`
  - 📁 la cuenta sigue existiendo y activa
    - `comprobarCuentaViva()` — función · ← usada por `comprobarRed()`, inicio (app.js)
    - `motivoDeSalida()` — función · 🗄️ RPC `mi_estado` · ← usada por `comprobarCuentaViva()`
    - `motivoDeSalidaAnterior()` — función · 🗄️ RPC `mi_sesion_vigente`, tabla `perfiles` · ← usada por `motivoDeSalida()`
    - `expulsar()` — función · ← usada por `comprobarCuentaViva()`, `eliminarMiCuenta()`
  - 📁 cabecera y menú de cuenta
    - `iniciales()` — función · ← usada por `pintarCabecera()`
    - `pintarCabecera()` — función · ← usada por `pantallaPerfil()`, `render()`
    - `pintarBarraInferior()` — función · ← usada por `pintarCabecera()`
    - `item()` — función · ← usada por `pintarBarraInferior()`
    - `cerrarMenus()` — función · ← usada por `menuAcciones()`, inicio (app.js)
    - `irA()` — función · ← usada por `item()`, `pintarCabecera()`, `tarjetaAcceso()`, inicio (app.js)
  - 📁 preferencias y estadísticas locales
    - `prefs()` — función · ← usada por `guardarPref()`, `pantallaConfig()`, `pantallaInicio()`
    - `guardarPref()` — función · ← usada por `pantallaConfig()`, `pantallaInicio()`
    - `objetivosDe()` — función · ← usada por `falladasDe()`, `pantallaConfig()`, `pantallaInicio()`, `pantallaTemas()`
    - `preguntasDe()` — función · ← usada por `pantallaConfig()`, `pantallaInicio()`
    - `registrarStats()` — función · ← usada por `terminarTest()`
    - `falladasDe()` — función · ← usada por `pantallaConfig()`, `pantallaInicio()`
  - 📁 resultados en el servidor (con cola sin conexión)
    - `encolarResultado()` — función · ← usada por `terminarTest()`
    - `vaciarCola()` — función · 🗄️ tabla `resultados` · ← usada por `comprobarRed()`, `encolarResultado()`, `entrarConSesion()`, `init()`, inicio (app.js)
  - 📁 pantalla de inicio
    - `avisoOrigen()` — función · ← usada por `marcoAcceso()`, `pantallaInicio()`
    - `tarjetaAcceso()` — función · ← usada por `pantallaInicio()`
    - `pantallaComprar()` — función · ← usada por `tarjetaAcceso()`
    - `actualizar()` — función · ← usada por `pantallaComprar()`
    - `textoAcceso()` — función · ← usada por `pantallaPerfil()`
    - `pantallaInicio()` — función · ⚠️ 64 líneas · ← usada por `comprobarCuentaViva()`, `entrarConSesion()`, `pantallaAdmin()`, `pantallaConfig()`, `pantallaResultado()`, `pantallaRevision()`, `pantallaTemas()`, `pantallaTest()`, `pintarBarraInferior()`, `pintarCabecera()`, `tarjetaInstalar()`, inicio (app.js)
    - `modo()` — función · ← usada por `pantallaInicio()`
    - `tarjetaInstalar()` — función · ← usada por `pantallaInicio()`
  - 📁 configuración del test
    - `pantallaTemas()` — función · ← usada por `pantallaConfig()`, `pantallaInicio()`
    - `pantallaConfig()` — función · ⚠️ 63 líneas · ← usada por `pantallaInicio()`, `pantallaTemas()`
    - `num()` — función · ← usada por `pantallaConfig()`
    - `val()` — función · ← usada por `pantallaConfig()`
  - 📁 test
    - `empezarTest()` — función · ← usada por `pantallaConfig()`
    - `guardarSesion()` — función · ← usada por `empezarTest()`, `ir()`, `pantallaTest()`, `terminarTest()`
    - `pararTimer()` — función · ← usada por `cerrarSesion()`, `expulsar()`, `irA()`, `pantallaCodigoMfa()`, `pantallaComprar()`, `pantallaInicio()`, `pantallaLogin()`, `terminarTest()`
    - `arrancarTimer()` — función · ← usada por `pantallaTest()`
    - `tick()` — función · ← usada por `arrancarTimer()`
    - `pantallaTest()` — función · ⚠️ 75 líneas · ← usada por `empezarTest()`, `ir()`, `pantallaInicio()`
    - `ir()` — función · ← usada por `pantallaTest()`
    - `confirmarTerminar()` — función · ← usada por `pantallaTest()`
    - `calcular()` — función · ← usada por `pantallaResultado()`, `terminarTest()`
    - `terminarTest()` — función · ← usada por `confirmarTerminar()`, `pantallaTest()`, `tick()`
    - `pantallaResultado()` — función · ← usada por `pantallaRevision()`, `terminarTest()`
    - `stat()` — función · ← usada por `pantallaResultado()`
    - `pantallaRevision()` — función · ← usada por `pantallaResultado()`
  - 📁 historial
    - `tablaResultados()` — función · ← usada por `adminResultados()`, `pantallaHistorial()`
    - `pantallaHistorial()` — función · 🗄️ tabla `resultados` · ← usada por `pintarBarraInferior()`, `pintarCabecera()`
  - 📁 mi cuenta
    - `pantallaPerfil()` — función · ⚠️ 60 líneas · 🗄️ tabla `perfiles` · ← usada por `pantallaAdmin()`, `pintarBarraInferior()`, `pintarCabecera()`
    - `eliminarMiCuenta()` — función · ← usada por `pantallaPerfil()`
    - `cerrar()` — función · ← usada por `eliminarMiCuenta()`
    - `mostrarEnlace()` — función · ← usada por `pedirEnlace()`
    - `pedirEnlace()` — función · ← usada por `filaUsuario()`, `formularioInvitar()`
  - 📁 administración
    - `llamarFuncion()` — función · ← usada por `eliminarMiCuenta()`, `llamarAdmin()`
    - `llamarAdmin()` — función · ← usada por `accion()`, `adminAltas()`, `formularioInvitar()`, `pedirEnlace()`, `reenviar()`
    - `accesosVigentes()` — función · 🗄️ tabla `compras` · ← usada por `adminAltas()`, `adminUsuarios()`, `pintarTopeInvitados()`
    - `pestanasAdmin()` — función · ← usada por `pantallaAdmin()`
    - `pantallaAdmin()` — función · ← usada por `pintarCabecera()`
  - 📁 pestaña Resumen
    - `adminResumen()` — función · 🗄️ RPC `estadisticas_admin` · ← usada por `pestanasAdmin()`
    - `stat()` — función · ← usada por `adminResumen()`
  - 📁 pestaña Usuarios
    - `adminUsuarios()` — función · ⚠️ 56 líneas · 🗄️ tabla `perfiles` · ← usada por `pestanasAdmin()`, `recargar()`
    - `recargar()` — función · ← usada por `adminUsuarios()`
    - `filaPlegable()` — función · ← usada por `filaUsuario()`, `listaAdmins()`
    - `listaAdmins()` — función · 🗄️ RPC `resumen_admins` · ← usada por `adminUsuarios()`
    - `sumar()` — función · ← usada por `listaAdmins()`
    - `plural()` — función · ← usada por `listaAdmins()`
    - `accion()` — función · ← usada por `listaAdmins()`
    - `dato()` — función · ← usada por `listaAdmins()`
    - `formularioInvitar()` — función · ← usada por `adminUsuarios()`
    - `leer()` — función · ← usada por `formularioInvitar()`
    - `limpiar()` — función · ← usada por `formularioInvitar()`
    - `campoInv()` — función · ← usada por `formularioInvitar()`
    - `dispositivosDe()` — función · 🗄️ RPC `dispositivos_de` · ← usada por `adminUsuarios()`
    - `nombresDeAdmins()` — función · 🗄️ tabla `perfiles` · ← usada por `adminUsuarios()`
    - `pintarTopeInvitados()` — función · 🗄️ tabla `perfiles` · ← usada por `adminUsuarios()`
    - `filaUsuario()` — función · ⚠️ 101 líneas · 🗄️ RPC `cerrar_dispositivos_de`, tabla `compras` · ← usada por `adminUsuarios()`
    - `accion()` — función · ← usada por `filaUsuario()`
    - `reenviar()` — función · ← usada por `filaUsuario()`
    - `menuAcciones()` — función · ← usada por `filaUsuario()`, `listaAdmins()`
  - 📁 pestaña Altas nuevas (solo principal)
    - `adminAltas()` — función · ⚠️ 62 líneas · 🗄️ RPC `revisar_alta`, tabla `perfiles` · ← usada por `pestanasAdmin()`, `recargar()`
    - `recargar()` — función · ← usada por `adminAltas()`
  - 📁 pestaña Administradores (solo principal)
    - `adminAdmins()` — función · 🗄️ RPC `resumen_admins` · ← usada por `pestanasAdmin()`
    - `num()` — función · ← usada por `adminAdmins()`
  - 📁 pestaña Resultados
    - `adminResultados()` — función · 🗄️ tabla `resultados` · ← usada por `pestanasAdmin()`
  - 📁 pestaña Banco de preguntas (solo principal)
    - `adminBanco()` — función · ⚠️ 109 líneas · ← usada por `cargarVersiones()`, `mostrarCandidato()`, `pestanasAdmin()`
    - `mostrarCandidato()` — función · 🗄️ RPC `publicar_banco` · ← usada por `adminBanco()`
    - `fila()` — función · ← usada por `mostrarCandidato()`
    - `cargarVersiones()` — función · 🗄️ RPC `activar_banco`, tabla `banco_completo`, tabla `banco_versiones` · ← usada por `adminBanco()`
  - 📁 ventanas y ayudas del panel
    - `darAcceso()` — función · 🗄️ tabla `compras` · ← usada por `filaUsuario()`
    - `cerrar()` — función · ← usada por `darAcceso()`
    - `pedirNota()` — función · ← usada por `adminAltas()`
    - `cerrar()` — función · ← usada por `pedirNota()`
    - `pedirTexto()` — función · ← usada por `mostrarCandidato()`
    - `cerrar()` — función · ← usada por `pedirTexto()`
    - `resumirNavegador()` — función · ← usada por `filaUsuario()`
  - 📁 arranque
    - `errorFatal()` — función · ← usada por `entrarConSesion()`, `init()`
    - `irANuevaClave()` — función · ← usada por `init()`, `pantallaAceptarEnlace()`
  - 📁 actualizaciones y conexión (spec 009)
    - `hayVersionNueva()` — función · ← usada por `comprobarVersion()`
    - `actualizarApp()` — función · ← usada por `avisoVersion()`
    - `buildApk()` — función · ← usada por `comprobarVersion()`
    - `comprobarVersion()` — función · ← usada por `comprobarRed()`, `init()`, inicio (app.js)
    - `avisoVersion()` — función · ← usada por `comprobarVersion()`
    - `responde()` — función · ← usada por `respondeAlguien()`, `respondeLaWeb()`
    - `respondeLaWeb()` — función · ← usada por `comprobarRed()`, `respondeAlguien()`
    - `respondeAlguien()` — función · ← usada por `comprobarRed()`
    - `comprobarRed()` — función · ← usada por `init()`, `pintarConexion()`, inicio (app.js)
    - `pintarConexion()` — función · ← usada por `comprobarRed()`, `init()`, inicio (app.js)
    - `init()` — función · ← usada por inicio (app.js)
- **aviso-legal.html** (75 líneas)
- **condiciones.html** (88 líneas)
- **docs/seguridad/parches/01_endurecer_base_de_datos.sql** (44 líneas)
    - SQL function `privado.limitar_resultados`
    - SQL trigger `limitar_resultados`
- **docs/seguridad/parches/02_mfa_administradores.sql** (19 líneas)
    - SQL function `privado.es_admin`
- **index.html** (46 líneas)
- **privacidad.html** (153 líneas)
- **sin-conexion.html** (23 líneas)
- **supabase/functions/admin-usuarios/index.ts** (225 líneas)
    - `respuesta()` — función · ← usada por `errorInterno()`, `soloPrincipal()`, inicio (supabase/functions/admin-usuarios/index.ts)
    - `errorInterno()` — función · ← usada por inicio (supabase/functions/admin-usuarios/index.ts)
    - `clave()` — función · ← usada por inicio (supabase/functions/admin-usuarios/index.ts)
    - `soloPrincipal()` — función · ← usada por inicio (supabase/functions/admin-usuarios/index.ts)
    - `gestiono()` — función · 🗄️ tabla `perfiles` · ← usada por inicio (supabase/functions/admin-usuarios/index.ts)
    - `invitadosEnPrueba()` — función · 🗄️ tabla `compras`, tabla `perfiles` · ← usada por inicio (supabase/functions/admin-usuarios/index.ts)
    - `marcarAlta()` — función · 🗄️ tabla `perfiles` · ← usada por inicio (supabase/functions/admin-usuarios/index.ts)
    - 🗄️ fuera de funciones: tabla `perfiles`
- **supabase/functions/mi-cuenta/index.ts** (78 líneas)
    - `respuesta()` — función · ← usada por `errorInterno()`, inicio (supabase/functions/mi-cuenta/index.ts)
    - `errorInterno()` — función · ← usada por inicio (supabase/functions/mi-cuenta/index.ts)
    - `clave()` — función · ← usada por inicio (supabase/functions/mi-cuenta/index.ts)
    - 🗄️ fuera de funciones: tabla `perfiles`
- **supabase/functions/publicar-banco/index.ts** (9 líneas)
- **supabase/migrations/20261124170000_001_usuarios.sql** (150 líneas)
    - SQL table `public.perfiles`
    - SQL table `public.resultados`
    - SQL function `privado.es_admin`
    - SQL function `privado.crear_perfil`
    - SQL trigger `al_crear_usuario`
    - SQL function `privado.sincronizar_email`
    - SQL trigger `al_cambiar_email`
    - SQL function `privado.proteger_perfil`
    - SQL trigger `proteger_perfil`
    - SQL policy `perfiles_ver`
    - SQL policy `perfiles_editar`
    - SQL policy `resultados_ver`
    - SQL policy `resultados_crear`
    - SQL function `public.estadisticas_admin`
- **supabase/migrations/20261124170000_001_usuarios_down.sql** (9 líneas)
- **supabase/migrations/20261124171000_002_estadisticas_invoker.sql** (3 líneas)
- **supabase/migrations/20261124172000_003_proteger_perfil_invoker.sql** (5 líneas)
- **supabase/migrations/20261125090000_004_banco_versiones.sql** (28 líneas)
    - SQL table `public.banco_versiones`
    - SQL policy `banco_versiones_ver`
- **supabase/migrations/20261125090000_004_banco_versiones_down.sql** (3 líneas)
- **supabase/migrations/20261125100000_005_endurecer_permisos.sql** (37 líneas)
    - SQL function `privado.limitar_resultados`
    - SQL trigger `limitar_resultados`
- **supabase/migrations/20261125100000_005_endurecer_permisos_down.sql** (9 líneas)
- **supabase/migrations/20261125200000_006_admin_exige_mfa.sql** (13 líneas)
    - SQL function `privado.es_admin`
- **supabase/migrations/20261125200000_006_admin_exige_mfa_down.sql** (10 líneas)
    - SQL function `privado.es_admin`
- **supabase/migrations/20261125230000_007_service_role_privado.sql** (7 líneas)
- **supabase/migrations/20261125230000_007_service_role_privado_down.sql** (4 líneas)
- **supabase/migrations/20261126190000_008_siempre_un_admin.sql** (30 líneas)
    - SQL function `privado.siempre_un_admin`
    - SQL trigger `siempre_un_admin`
- **supabase/migrations/20261126190000_008_siempre_un_admin_down.sql** (3 líneas)
- **supabase/migrations/20261127100000_009_acceso_y_banco_privado.sql** (188 líneas)
    - SQL table `public.compras`
    - SQL policy `compras_ver`
    - SQL policy `compras_dar`
    - SQL policy `compras_quitar`
    - SQL function `privado.tiene_acceso`
    - SQL function `public.mi_acceso`
    - SQL table `public.banco_completo`
    - SQL table `public.banco_muestra`
    - SQL policy `banco_completo_ver`
    - SQL policy `banco_completo_admin_ins`
    - SQL policy `banco_completo_admin_upd`
    - SQL policy `banco_muestra_ver`
    - SQL policy `banco_muestra_admin_ins`
    - SQL policy `banco_muestra_admin_upd`
    - SQL policy `banco_versiones_admin_ins`
    - SQL function `privado.generar_muestra`
    - SQL function `public.publicar_banco`
    - SQL function `public.activar_banco`
- **supabase/migrations/20261127100000_009_acceso_y_banco_privado_down.sql** (12 líneas)
- **supabase/migrations/20261127200000_010_limite_dispositivos.sql** (74 líneas)
    - SQL function `privado.max_dispositivos`
    - SQL function `privado.limitar_sesiones`
    - SQL trigger `limitar_sesiones`
    - SQL function `public.mi_sesion_vigente`
    - SQL function `public.dispositivos_de`
    - SQL function `public.cerrar_dispositivos_de`
- **supabase/migrations/20261127200000_010_limite_dispositivos_down.sql** (8 líneas)
- **supabase/migrations/20261128100000_011_administradores_con_equipo.sql** (234 líneas)
    - SQL function `privado.es_principal`
    - SQL function `privado.es_admin`
    - SQL function `privado.administra`
    - SQL policy `perfiles_ver`
    - SQL policy `perfiles_editar`
    - SQL policy `resultados_ver`
    - SQL policy `compras_ver`
    - SQL policy `compras_dar`
    - SQL policy `compras_quitar`
    - SQL policy `banco_completo_admin_ins`
    - SQL policy `banco_completo_admin_upd`
    - SQL policy `banco_muestra_admin_ins`
    - SQL policy `banco_muestra_admin_upd`
    - SQL policy `banco_versiones_ver`
    - SQL policy `banco_versiones_admin_ins`
    - SQL function `privado.proteger_perfil`
    - SQL function `privado.siempre_un_admin`
    - SQL function `public.dispositivos_de`
    - SQL function `public.cerrar_dispositivos_de`
    - SQL function `public.resumen_admins`
    - SQL function `public.revisar_alta`
- **supabase/migrations/20261128100000_011_administradores_con_equipo_down.sql** (32 líneas)
    - SQL function `privado.es_admin`
    - SQL policy `perfiles_ver`
    - SQL policy `perfiles_editar`
    - SQL policy `resultados_ver`
    - SQL policy `compras_ver`
    - SQL policy `compras_dar`
    - SQL policy `compras_quitar`
- **supabase/migrations/20261225170000_012_mi_estado.sql** (15 líneas)
    - SQL function `public.mi_estado`
- **supabase/migrations/20261225170000_012_mi_estado_down.sql** (3 líneas)
- **supabase/migrations/20261229130000_013_conectados_reales.sql** (60 líneas)
    - SQL function `public.mi_estado`
    - SQL function `public.resumen_admins`
- **supabase/migrations/20261229130000_013_conectados_reales_down.sql** (39 líneas)
    - SQL function `public.mi_estado`
    - SQL function `public.resumen_admins`
- **supabase/migrations/20261229150000_014_alta_completada.sql** (26 líneas)
    - SQL function `privado.marcar_alta_completada`
    - SQL trigger `al_crear_clave`
- **supabase/migrations/20261229150000_014_alta_completada_down.sql** (5 líneas)
- **supabase/tests/seguridad_rls.sql** (347 líneas)
    - SQL table `public._prueba_permisos_por_defecto`
- **sw.js** (8 líneas)

### Quién llama a quién
```mermaid
flowchart LR
  subgraph app_js["app.js"]
    app_js_esAdmin_38["esAdmin()"]
    app_js_esPrincipal_39["esPrincipal()"]
    app_js_nombreRol_40["nombreRol()"]
    app_js_redirectApp_46["redirectApp()"]
    app_js__app_64["$app()"]
    app_js_h_66["h()"]
    app_js_icono_102["icono()"]
    app_js_render_144["render()"]
    app_js_sinMovimiento_153["sinMovimiento()"]
    app_js_prepararEntrada_163["prepararEntrada()"]
    app_js_toast_177["toast()"]
    app_js_confirmar_186["confirmar()"]
    app_js_cerrar_188["cerrar()"]
    app_js_cargarTurnstile_204["cargarTurnstile()"]
    app_js_fallo_208["fallo()"]
    app_js_pedirCaptcha_221["pedirCaptcha()"]
    app_js_cerrar_229["cerrar()"]
    app_js_clave_254["clave()"]
    app_js_lsGet_255["lsGet()"]
    app_js_lsSet_258["lsSet()"]
    app_js_lsDel_259["lsDel()"]
    app_js_LS_prefs_261["LS.prefs()"]
    app_js_LS_stats_261["LS.stats()"]
    app_js_LS_session_262["LS.session()"]
    app_js_LS_cola_262["LS.cola()"]
    app_js_LS_perfil_262["LS.perfil()"]
    app_js_shuffle_265["shuffle()"]
    app_js_fmt_273["fmt()"]
    app_js_letra_274["letra()"]
    app_js_uuid_275["uuid()"]
    app_js_fechaES_279["fechaES()"]
    app_js_correoValido_285["correoValido()"]
    app_js_idb_289["idb()"]
    app_js_idbGet_297["idbGet()"]
    app_js_idbSet_306["idbSet()"]
    app_js_usarBanco_320["usarBanco()"]
    app_js_sincronizarBanco_330["sincronizarBanco()"]
    app_js_compararBancos_375["compararBancos()"]
    app_js_resumenCambios_388["resumenCambios()"]
    app_js_aplicarBanco_396["aplicarBanco()"]
    app_js_parseTxt_406["parseTxt()"]
    app_js_textoCanonico_439["textoCanonico()"]
    app_js_hashTexto_443["hashTexto()"]
    app_js_leerZip_451["leerZip()"]
    app_js_traducirError_483["traducirError()"]
    app_js_claveSegura_505["claveSegura()"]
    app_js_cargarPerfil_511["cargarPerfil()"]
    app_js_entrarConSesion_525["entrarConSesion()"]
    app_js_salirDeSupabase_564["salirDeSupabase()"]
    app_js_cerrarSesion_570["cerrarSesion()"]
    app_js_nivelVerificacion_583["nivelVerificacion()"]
    app_js_factoresTotp_587["factoresTotp()"]
    app_js_pantallaCodigoMfa_594["pantallaCodigoMfa()"]
    app_js_seccionMfa_631["seccionMfa()"]
    app_js_activarMfa_668["activarMfa()"]
    app_js_campo_733["campo()"]
    app_js_marcoAcceso_746["marcoAcceso()"]
    app_js_aviso_767["aviso()"]
    app_js_botonCargando_769["botonCargando()"]
    app_js_pausaTrasError_777["pausaTrasError()"]
    app_js_pantallaLogin_782["pantallaLogin()"]
    app_js_pantallaRegistro_833["pantallaRegistro()"]
    app_js_pantallaRecuperar_882["pantallaRecuperar()"]
    app_js_leerEnlaceAcceso_913["leerEnlaceAcceso()"]
    app_js_montarEnlaceAcceso_920["montarEnlaceAcceso()"]
    app_js_borrarEnlaceDeLaBarra_921["borrarEnlaceDeLaBarra()"]
    app_js_pantallaAceptarEnlace_925["pantallaAceptarEnlace()"]
    app_js_pantallaNuevaClave_961["pantallaNuevaClave()"]
    app_js_comprobarCuentaViva_999["comprobarCuentaViva()"]
    app_js_motivoDeSalida_1015["motivoDeSalida()"]
    app_js_motivoDeSalidaAnterior_1032["motivoDeSalidaAnterior()"]
    app_js_expulsar_1053["expulsar()"]
    app_js_iniciales_1066["iniciales()"]
    app_js_pintarCabecera_1071["pintarCabecera()"]
    app_js_pintarBarraInferior_1096["pintarBarraInferior()"]
    app_js_item_1100["item()"]
    app_js_cerrarMenus_1109["cerrarMenus()"]
    app_js_irA_1113["irA()"]
    app_js_prefs_1123["prefs()"]
    app_js_guardarPref_1124["guardarPref()"]
    app_js_objetivosDe_1125["objetivosDe()"]
    app_js_preguntasDe_1126["preguntasDe()"]
    app_js_registrarStats_1128["registrarStats()"]
    app_js_falladasDe_1141["falladasDe()"]
    app_js_encolarResultado_1150["encolarResultado()"]
    app_js_vaciarCola_1157["vaciarCola()"]
    app_js_avisoOrigen_1175["avisoOrigen()"]
    app_js_tarjetaAcceso_1183["tarjetaAcceso()"]
    app_js_pantallaComprar_1203["pantallaComprar()"]
    app_js_actualizar_1208["actualizar()"]
    app_js_textoAcceso_1243["textoAcceso()"]
    app_js_pantallaInicio_1249["pantallaInicio()"]
    app_js_modo_1289["modo()"]
    app_js_tarjetaInstalar_1314["tarjetaInstalar()"]
    app_js_pantallaTemas_1337["pantallaTemas()"]
    app_js_pantallaConfig_1369["pantallaConfig()"]
    app_js_num_1386["num()"]
    app_js_val_1415["val()"]
    app_js_empezarTest_1435["empezarTest()"]
    app_js_guardarSesion_1444["guardarSesion()"]
    app_js_pararTimer_1445["pararTimer()"]
    app_js_arrancarTimer_1446["arrancarTimer()"]
    app_js_tick_1450["tick()"]
    app_js_pantallaTest_1464["pantallaTest()"]
    app_js_ir_1478["ir()"]
    app_js_confirmarTerminar_1540["confirmarTerminar()"]
    app_js_calcular_1546["calcular()"]
    app_js_terminarTest_1559["terminarTest()"]
    app_js_pantallaResultado_1578["pantallaResultado()"]
    app_js_stat_1581["stat()"]
    app_js_pantallaRevision_1601["pantallaRevision()"]
    app_js_tablaResultados_1632["tablaResultados()"]
    app_js_pantallaHistorial_1647["pantallaHistorial()"]
    app_js_pantallaPerfil_1672["pantallaPerfil()"]
    app_js_eliminarMiCuenta_1734["eliminarMiCuenta()"]
    app_js_cerrar_1739["cerrar()"]
    app_js_mostrarEnlace_1773["mostrarEnlace()"]
    app_js_pedirEnlace_1795["pedirEnlace()"]
    app_js_llamarFuncion_1809["llamarFuncion()"]
    app_js_llamarAdmin_1819["llamarAdmin()"]
    app_js_accesosVigentes_1822["accesosVigentes()"]
    app_js_pestanasAdmin_1836["pestanasAdmin()"]
    app_js_pantallaAdmin_1853["pantallaAdmin()"]
    app_js_adminResumen_1890["adminResumen()"]
    app_js_stat_1895["stat()"]
    app_js_adminUsuarios_1915["adminUsuarios()"]
    app_js_recargar_1917["recargar()"]
    app_js_filaPlegable_1973["filaPlegable()"]
    app_js_listaAdmins_1998["listaAdmins()"]
    app_js_sumar_2004["sumar()"]
    app_js_plural_2007["plural()"]
    app_js_accion_2008["accion()"]
    app_js_dato_2015["dato()"]
    app_js_formularioInvitar_2045["formularioInvitar()"]
    app_js_leer_2050["leer()"]
    app_js_limpiar_2051["limpiar()"]
    app_js_campoInv_2061["campoInv()"]
    app_js_dispositivosDe_2088["dispositivosDe()"]
    app_js_nombresDeAdmins_2097["nombresDeAdmins()"]
    app_js_pintarTopeInvitados_2103["pintarTopeInvitados()"]
    app_js_filaUsuario_2112["filaUsuario()"]
    app_js_accion_2128["accion()"]
    app_js_reenviar_2179["reenviar()"]
    app_js_menuAcciones_2215["menuAcciones()"]
    app_js_adminAltas_2236["adminAltas()"]
    app_js_recargar_2249["recargar()"]
    app_js_adminAdmins_2302["adminAdmins()"]
    app_js_num_2306["num()"]
    app_js_adminResultados_2322["adminResultados()"]
    app_js_adminBanco_2333["adminBanco()"]
    app_js_mostrarCandidato_2347["mostrarCandidato()"]
    app_js_fila_2351["fila()"]
    app_js_cargarVersiones_2383["cargarVersiones()"]
    app_js_darAcceso_2446["darAcceso()"]
    app_js_cerrar_2453["cerrar()"]
    app_js_pedirNota_2482["pedirNota()"]
    app_js_cerrar_2485["cerrar()"]
    app_js_pedirTexto_2499["pedirTexto()"]
    app_js_cerrar_2502["cerrar()"]
    app_js_resumirNavegador_2516["resumirNavegador()"]
    app_js_errorFatal_2534["errorFatal()"]
    app_js_irANuevaClave_2540["irANuevaClave()"]
    app_js_hayVersionNueva_2559["hayVersionNueva()"]
    app_js_actualizarApp_2566["actualizarApp()"]
    app_js_buildApk_2572["buildApk()"]
    app_js_comprobarVersion_2579["comprobarVersion()"]
    app_js_avisoVersion_2593["avisoVersion()"]
    app_js_responde_2623["responde()"]
    app_js_respondeLaWeb_2631["respondeLaWeb()"]
    app_js_respondeAlguien_2637["respondeAlguien()"]
    app_js_comprobarRed_2646["comprobarRed()"]
    app_js_pintarConexion_2663["pintarConexion()"]
    app_js_init_2678["init()"]
  end
  subgraph supabase_functions_admin_usuarios_index_ts["supabase/functions/admin-usuarios/index.ts"]
    supabase_functions_admin_usuarios_index_ts_respuesta_14["respuesta()"]
    supabase_functions_admin_usuarios_index_ts_errorInterno_19["errorInterno()"]
    supabase_functions_admin_usuarios_index_ts_soloPrincipal_60["soloPrincipal()"]
  end
  subgraph supabase_functions_mi_cuenta_index_ts["supabase/functions/mi-cuenta/index.ts"]
    supabase_functions_mi_cuenta_index_ts_respuesta_10["respuesta()"]
    supabase_functions_mi_cuenta_index_ts_errorInterno_13["errorInterno()"]
  end
  app_js_LS_cola_262 --> app_js_clave_254
  app_js_LS_perfil_262 --> app_js_clave_254
  app_js_LS_prefs_261 --> app_js_clave_254
  app_js_LS_session_262 --> app_js_clave_254
  app_js_LS_stats_261 --> app_js_clave_254
  app_js_accion_2008 --> app_js_confirmar_186
  app_js_accion_2008 --> app_js_llamarAdmin_1819
  app_js_accion_2008 --> app_js_toast_177
  app_js_accion_2008 --> app_js_traducirError_483
  app_js_accion_2128 --> app_js_confirmar_186
  app_js_accion_2128 --> app_js_llamarAdmin_1819
  app_js_accion_2128 --> app_js_toast_177
  app_js_accion_2128 --> app_js_traducirError_483
  app_js_activarMfa_668 --> app_js_aviso_767
  app_js_activarMfa_668 --> app_js_botonCargando_769
  app_js_activarMfa_668 --> app_js_campo_733
  app_js_activarMfa_668 --> app_js_h_66
  app_js_activarMfa_668 --> app_js_pausaTrasError_777
  app_js_activarMfa_668 --> app_js_seccionMfa_631
  app_js_activarMfa_668 --> app_js_toast_177
  app_js_activarMfa_668 --> app_js_traducirError_483
  app_js_adminAdmins_2302 --> app_js_aviso_767
  app_js_adminAdmins_2302 --> app_js_h_66
  app_js_adminAdmins_2302 --> app_js_num_2306
  app_js_adminAdmins_2302 --> app_js_traducirError_483
  app_js_adminAltas_2236 --> app_js_accesosVigentes_1822
  app_js_adminAltas_2236 --> app_js_aviso_767
  app_js_adminAltas_2236 --> app_js_confirmar_186
  app_js_adminAltas_2236 --> app_js_fechaES_279
  app_js_adminAltas_2236 --> app_js_h_66
  app_js_adminAltas_2236 --> app_js_llamarAdmin_1819
  app_js_adminAltas_2236 --> app_js_pedirNota_2482
  app_js_adminAltas_2236 --> app_js_recargar_2249
  app_js_adminAltas_2236 --> app_js_toast_177
  app_js_adminAltas_2236 --> app_js_traducirError_483
  app_js_adminBanco_2333 --> app_js_aviso_767
  app_js_adminBanco_2333 --> app_js_botonCargando_769
  app_js_adminBanco_2333 --> app_js_cargarVersiones_2383
  app_js_adminBanco_2333 --> app_js_fechaES_279
  app_js_adminBanco_2333 --> app_js_h_66
  app_js_adminBanco_2333 --> app_js_leerZip_451
  app_js_adminBanco_2333 --> app_js_mostrarCandidato_2347
  app_js_adminBanco_2333 --> app_js_sincronizarBanco_330
  app_js_adminBanco_2333 --> app_js_toast_177
  app_js_adminResultados_2322 --> app_js_aviso_767
  app_js_adminResultados_2322 --> app_js_h_66
  app_js_adminResultados_2322 --> app_js_tablaResultados_1632
  app_js_adminResultados_2322 --> app_js_traducirError_483
  app_js_adminResumen_1890 --> app_js_aviso_767
  app_js_adminResumen_1890 --> app_js_esPrincipal_39
  app_js_adminResumen_1890 --> app_js_fmt_273
  app_js_adminResumen_1890 --> app_js_h_66
  app_js_adminResumen_1890 --> app_js_stat_1895
  app_js_adminResumen_1890 --> app_js_traducirError_483
  app_js_adminUsuarios_1915 --> app_js_accesosVigentes_1822
  app_js_adminUsuarios_1915 --> app_js_aviso_767
  app_js_adminUsuarios_1915 --> app_js_dispositivosDe_2088
  app_js_adminUsuarios_1915 --> app_js_esPrincipal_39
  app_js_adminUsuarios_1915 --> app_js_filaUsuario_2112
  app_js_adminUsuarios_1915 --> app_js_formularioInvitar_2045
  app_js_adminUsuarios_1915 --> app_js_h_66
  app_js_adminUsuarios_1915 --> app_js_listaAdmins_1998
  app_js_adminUsuarios_1915 --> app_js_nombresDeAdmins_2097
  app_js_adminUsuarios_1915 --> app_js_pintarTopeInvitados_2103
  app_js_adminUsuarios_1915 --> app_js_recargar_1917
  app_js_adminUsuarios_1915 --> app_js_traducirError_483
  app_js_aplicarBanco_396 --> app_js_compararBancos_375
  app_js_aplicarBanco_396 --> app_js_idbSet_306
  app_js_aplicarBanco_396 --> app_js_lsSet_258
  app_js_aplicarBanco_396 --> app_js_usarBanco_320
  app_js_arrancarTimer_1446 --> app_js_tick_1450
  app_js_avisoOrigen_1175 --> app_js_fechaES_279
  app_js_avisoOrigen_1175 --> app_js_h_66
  app_js_avisoVersion_2593 --> app_js_actualizarApp_2566
  app_js_avisoVersion_2593 --> app_js_h_66
  app_js_aviso_767 --> app_js_h_66
  app_js_campoInv_2061 --> app_js_h_66
  app_js_campo_733 --> app_js_h_66
  app_js_campo_733 --> app_js_icono_102
  app_js_cargarPerfil_511 --> app_js_LS_perfil_262
  app_js_cargarPerfil_511 --> app_js_lsGet_255
  app_js_cargarPerfil_511 --> app_js_lsSet_258
  app_js_cargarTurnstile_204 --> app_js_fallo_208
  app_js_cargarVersiones_2383 --> app_js_adminBanco_2333
  app_js_cargarVersiones_2383 --> app_js_aviso_767
  app_js_cargarVersiones_2383 --> app_js_confirmar_186
  app_js_cargarVersiones_2383 --> app_js_fechaES_279
  app_js_cargarVersiones_2383 --> app_js_h_66
  app_js_cargarVersiones_2383 --> app_js_sincronizarBanco_330
  app_js_cargarVersiones_2383 --> app_js_toast_177
  app_js_cargarVersiones_2383 --> app_js_traducirError_483
  app_js_cerrarSesion_570 --> app_js_esAdmin_38
  app_js_cerrarSesion_570 --> app_js_pantallaLogin_782
  app_js_cerrarSesion_570 --> app_js_pararTimer_1445
  app_js_cerrarSesion_570 --> app_js_salirDeSupabase_564
  app_js_comprobarCuentaViva_999 --> app_js_expulsar_1053
  app_js_comprobarCuentaViva_999 --> app_js_motivoDeSalida_1015
  app_js_comprobarCuentaViva_999 --> app_js_pantallaInicio_1249
  app_js_comprobarCuentaViva_999 --> app_js_sincronizarBanco_330
  app_js_comprobarRed_2646 --> app_js_comprobarCuentaViva_999
  app_js_comprobarRed_2646 --> app_js_comprobarVersion_2579
  app_js_comprobarRed_2646 --> app_js_pintarConexion_2663
  app_js_comprobarRed_2646 --> app_js_respondeAlguien_2637
  app_js_comprobarRed_2646 --> app_js_respondeLaWeb_2631
  app_js_comprobarRed_2646 --> app_js_vaciarCola_1157
  app_js_comprobarVersion_2579 --> app_js_avisoVersion_2593
  app_js_comprobarVersion_2579 --> app_js_buildApk_2572
  app_js_comprobarVersion_2579 --> app_js_hayVersionNueva_2559
  app_js_confirmarTerminar_1540 --> app_js_confirmar_186
  app_js_confirmarTerminar_1540 --> app_js_terminarTest_1559
  app_js_confirmar_186 --> app_js_cerrar_188
  app_js_confirmar_186 --> app_js_h_66
  app_js_darAcceso_2446 --> app_js_botonCargando_769
  app_js_darAcceso_2446 --> app_js_cerrar_2453
  app_js_darAcceso_2446 --> app_js_fechaES_279
  app_js_darAcceso_2446 --> app_js_h_66
  app_js_darAcceso_2446 --> app_js_toast_177
  app_js_darAcceso_2446 --> app_js_traducirError_483
  app_js_dato_2015 --> app_js_h_66
  app_js_eliminarMiCuenta_1734 --> app_js_aviso_767
  app_js_eliminarMiCuenta_1734 --> app_js_botonCargando_769
  app_js_eliminarMiCuenta_1734 --> app_js_cerrar_1739
  app_js_eliminarMiCuenta_1734 --> app_js_expulsar_1053
  app_js_eliminarMiCuenta_1734 --> app_js_h_66
  app_js_eliminarMiCuenta_1734 --> app_js_llamarFuncion_1809
  app_js_eliminarMiCuenta_1734 --> app_js_lsDel_259
  app_js_eliminarMiCuenta_1734 --> app_js_pedirCaptcha_221
  app_js_eliminarMiCuenta_1734 --> app_js_traducirError_483
  app_js_empezarTest_1435 --> app_js_guardarSesion_1444
  app_js_empezarTest_1435 --> app_js_pantallaTest_1464
  app_js_empezarTest_1435 --> app_js_uuid_275
  app_js_encolarResultado_1150 --> app_js_LS_cola_262
  app_js_encolarResultado_1150 --> app_js_lsGet_255
  app_js_encolarResultado_1150 --> app_js_lsSet_258
  app_js_encolarResultado_1150 --> app_js_vaciarCola_1157
  app_js_entrarConSesion_525 --> app_js_LS_session_262
  app_js_entrarConSesion_525 --> app_js_cargarPerfil_511
  app_js_entrarConSesion_525 --> app_js_errorFatal_2534
  app_js_entrarConSesion_525 --> app_js_h_66
  app_js_entrarConSesion_525 --> app_js_lsDel_259
  app_js_entrarConSesion_525 --> app_js_lsGet_255
  app_js_entrarConSesion_525 --> app_js_nivelVerificacion_583
  app_js_entrarConSesion_525 --> app_js_pantallaCodigoMfa_594
  app_js_entrarConSesion_525 --> app_js_pantallaInicio_1249
  app_js_entrarConSesion_525 --> app_js_pantallaLogin_782
  app_js_entrarConSesion_525 --> app_js_render_144
  app_js_entrarConSesion_525 --> app_js_salirDeSupabase_564
  app_js_entrarConSesion_525 --> app_js_sincronizarBanco_330
  app_js_entrarConSesion_525 --> app_js_traducirError_483
  app_js_entrarConSesion_525 --> app_js_vaciarCola_1157
```
_(Diagrama recortado: 547 relaciones; la lista de arriba está completa.)_
<!-- AUTO:FIN -->
