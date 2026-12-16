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
| Límite de dispositivos / expulsar sesión | `app.js` + `supabase/migrations/…010_limite_dispositivos.sql` | la cuenta sigue existiendo y activa → `comprobarCuentaViva()`, `expulsar()` |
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
| Acciones de administrador en el servidor | `supabase/functions/admin-usuarios/index.ts` | — |
| Publicar una versión del banco | `supabase/functions/publicar-banco` + `app.js` → `adminBanco()` | — |
| Permisos de la base de datos (RLS, RPC) | `supabase/migrations/` (nueva migración + su `_down`) | probar con `supabase/tests/seguridad_rls.sql` |
| Estilos y colores | `styles.css` | — |
| Seguridad de la página (CSP), carga de scripts | `index.html` | — |
| Aviso de versión nueva, versión mínima, APK mínimo, pantalla sin conexión | `app.js` + `version.json` | actualizaciones y conexión → `comprobarVersion()`, `avisoVersion()`, `pintarConexion()`, `APP_VERSION` |
| La app es solo con internet (`sw.js` se da de baja; el APK carga la web) | `sw.js`, `capacitor.config.json`, `sin-conexion.html` | — |
| Compilar el APK | `.github/workflows/apk-android.yml`, `capacitor.config.json` | — |

## Inventario (automático, no editar a mano)
<!-- AUTO:INICIO -->
- **app.js** (2488 líneas) ⚠️ grande, valorar dividir
  - 📁 configuración
    - `esAdmin()` — función · ← usada por `cerrarSesion()`, `esPrincipal()`, `nombreRol()`, `pantallaAdmin()`, `pantallaPerfil()`, `pintarCabecera()`, `seccionMfa()`
    - `esPrincipal()` — función · ← usada por `adminResumen()`, `adminUsuarios()`, `filaUsuario()`, `formularioInvitar()`, `nombreRol()`, `pantallaAdmin()`, `pestanasAdmin()`, `seccionMfa()`
    - `nombreRol()` — función · ← usada por `pantallaPerfil()`, `pintarCabecera()`
    - `redirectApp()` — función · ← usada por `filaUsuario()`, `formularioInvitar()`, `pantallaLogin()`, `pantallaRecuperar()`, `pantallaRegistro()`, `pedirEnlace()`
  - 📁 utilidades
    - `$app()` — función · ← usada por `render()`
    - `h()` — función · ← usada por `activarMfa()`, `adminAdmins()`, `adminAltas()`, `adminBanco()`, `adminResultados()`, `adminResumen()`, `adminUsuarios()`, `aviso()`, `avisoOrigen()`, `avisoVersion()`, `campo()`, `campoInv()`, `cargarVersiones()`, `confirmar()`, `darAcceso()`, `dato()`, `eliminarMiCuenta()`, `entrarConSesion()`, `errorFatal()`, `fila()`, `filaPlegable()`, `filaUsuario()`, `formularioInvitar()`, `icono()`, `item()`, `listaAdmins()`, `marcoAcceso()`, `menuAcciones()`, `modo()`, `mostrarCandidato()`, `mostrarEnlace()`, `num()`, `pantallaAdmin()`, `pantallaCodigoMfa()`, `pantallaComprar()`, `pantallaConfig()`, `pantallaHistorial()`, `pantallaInicio()`, `pantallaLogin()`, `pantallaNuevaClave()`, `pantallaPerfil()`, `pantallaRecuperar()`, `pantallaRegistro()`, `pantallaResultado()`, `pantallaRevision()`, `pantallaTemas()`, `pantallaTest()`, `pedirCaptcha()`, `pedirNota()`, `pedirTexto()`, `pintarBarraInferior()`, `pintarCabecera()`, `pintarConexion()`, `pintarTopeInvitados()`, `seccionMfa()`, `stat()`, `tablaResultados()`, `tarjetaAcceso()`, `tarjetaInstalar()`
    - `icono()` — función · ← usada por `campo()`, `item()`, `modo()`, `pantallaAdmin()`, `pantallaInicio()`, `pintarCabecera()`
    - `render()` — función · ← usada por `entrarConSesion()`, `errorFatal()`, `pantallaAdmin()`, `pantallaCodigoMfa()`, `pantallaComprar()`, `pantallaConfig()`, `pantallaHistorial()`, `pantallaInicio()`, `pantallaLogin()`, `pantallaNuevaClave()`, `pantallaPerfil()`, `pantallaRecuperar()`, `pantallaRegistro()`, `pantallaResultado()`, `pantallaRevision()`, `pantallaTemas()`, `pantallaTest()`
    - `toast()` — función · ← usada por `accion()`, `activarMfa()`, `adminAltas()`, `adminBanco()`, `cargarVersiones()`, `darAcceso()`, `filaUsuario()`, `formularioInvitar()`, `mostrarCandidato()`, `mostrarEnlace()`, `pantallaComprar()`, `pantallaConfig()`, `pantallaLogin()`, `pantallaNuevaClave()`, `pantallaTemas()`, `pantallaTest()`, `pedirCaptcha()`, `seccionMfa()`, `sincronizarBanco()`, `tick()`
    - `confirmar()` — función · ← usada por `accion()`, `adminAltas()`, `cargarVersiones()`, `confirmarTerminar()`, `filaUsuario()`, `irA()`, `mostrarCandidato()`, `seccionMfa()`
    - `cerrar()` — función · ← usada por `confirmar()`
  - 📁 captcha
    - `cargarTurnstile()` — función · ← usada por `pedirCaptcha()`
    - `fallo()` — función · ← usada por `cargarTurnstile()`
    - `pedirCaptcha()` — función · ← usada por `eliminarMiCuenta()`, `filaUsuario()`, `pantallaLogin()`, `pantallaRecuperar()`, `pantallaRegistro()`
    - `cerrar()` — función · ← usada por `pedirCaptcha()`
    - `clave()` — función · ← usada por `LS.cola()`, `LS.perfil()`, `LS.prefs()`, `LS.session()`, `LS.stats()`, `sincronizarBanco()`
    - `lsGet()` — función · ← usada por `cargarPerfil()`, `encolarResultado()`, `entrarConSesion()`, `falladasDe()`, `init()`, `pantallaHistorial()`, `pantallaInicio()`, `prefs()`, `registrarStats()`, `sincronizarBanco()`, `vaciarCola()`
    - `lsSet()` — función · ← usada por `aplicarBanco()`, `cargarPerfil()`, `encolarResultado()`, `guardarPref()`, `guardarSesion()`, `init()`, `pantallaPerfil()`, `registrarStats()`, `sincronizarBanco()`, `vaciarCola()`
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
    - `traducirError()` — función · ← usada por `accion()`, `activarMfa()`, `adminAdmins()`, `adminAltas()`, `adminResultados()`, `adminResumen()`, `adminUsuarios()`, `cargarVersiones()`, `darAcceso()`, `eliminarMiCuenta()`, `entrarConSesion()`, `filaUsuario()`, `formularioInvitar()`, `init()`, `listaAdmins()`, `mostrarCandidato()`, `pantallaCodigoMfa()`, `pantallaHistorial()`, `pantallaLogin()`, `pantallaNuevaClave()`, `pantallaPerfil()`, `pantallaRecuperar()`, `pantallaRegistro()`, `seccionMfa()`, `sincronizarBanco()`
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
    - `marcoAcceso()` — función · ← usada por `pantallaCodigoMfa()`, `pantallaLogin()`, `pantallaNuevaClave()`, `pantallaRecuperar()`, `pantallaRegistro()`
    - `aviso()` — función · ← usada por `activarMfa()`, `adminAdmins()`, `adminAltas()`, `adminBanco()`, `adminResultados()`, `adminResumen()`, `adminUsuarios()`, `cargarVersiones()`, `eliminarMiCuenta()`, `listaAdmins()`, `mostrarCandidato()`, `mostrarEnlace()`, `pantallaCodigoMfa()`, `pantallaComprar()`, `pantallaHistorial()`, `pantallaLogin()`, `pantallaNuevaClave()`, `pantallaPerfil()`, `pantallaRecuperar()`, `pantallaRegistro()`, `seccionMfa()`
    - `botonCargando()` — función · ← usada por `activarMfa()`, `adminBanco()`, `darAcceso()`, `eliminarMiCuenta()`, `formularioInvitar()`, `mostrarCandidato()`, `pantallaCodigoMfa()`, `pantallaLogin()`, `pantallaNuevaClave()`, `pantallaPerfil()`, `pantallaRecuperar()`, `pantallaRegistro()`, `seccionMfa()`
    - `pausaTrasError()` — función · ← usada por `activarMfa()`, `pantallaCodigoMfa()`
    - `pantallaLogin()` — función · ← usada por `cerrarSesion()`, `entrarConSesion()`, `expulsar()`, `init()`, `pantallaNuevaClave()`, `pantallaRecuperar()`, `pantallaRegistro()`
    - `pantallaRegistro()` — función · ← nadie la usa (¿sobra? revisa llamadas dinámicas)
    - `pantallaRecuperar()` — función · ← usada por `pantallaLogin()`
    - `pantallaNuevaClave()` — función · ← usada por `init()`, `irANuevaClave()`
  - 📁 la cuenta sigue existiendo y activa
    - `comprobarCuentaViva()` — función · 🗄️ RPC `mi_sesion_vigente`, tabla `perfiles` · ← usada por inicio (app.js)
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
    - `vaciarCola()` — función · 🗄️ tabla `resultados` · ← usada por `encolarResultado()`, `entrarConSesion()`, `init()`, inicio (app.js)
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
    - `pantallaTest()` — función · ⚠️ 58 líneas · ← usada por `empezarTest()`, `ir()`, `pantallaInicio()`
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
    - `pantallaPerfil()` — función · ⚠️ 59 líneas · 🗄️ tabla `perfiles` · ← usada por `pantallaAdmin()`, `pintarBarraInferior()`, `pintarCabecera()`
    - `eliminarMiCuenta()` — función · ← usada por `pantallaPerfil()`
    - `cerrar()` — función · ← usada por `eliminarMiCuenta()`
    - `mostrarEnlace()` — función · ← usada por `pedirEnlace()`
    - `pedirEnlace()` — función · ← usada por `filaUsuario()`, `formularioInvitar()`
  - 📁 administración
    - `llamarFuncion()` — función · ← usada por `eliminarMiCuenta()`, `llamarAdmin()`
    - `llamarAdmin()` — función · ← usada por `accion()`, `adminAltas()`, `formularioInvitar()`, `pedirEnlace()`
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
    - `filaUsuario()` — función · ⚠️ 84 líneas · 🗄️ RPC `cerrar_dispositivos_de`, tabla `compras` · ← usada por `adminUsuarios()`
    - `accion()` — función · ← usada por `filaUsuario()`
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
    - `irANuevaClave()` — función · ← usada por `init()`
  - 📁 actualizaciones y conexión (spec 009)
    - `firmaPublicada()` — función · ← usada por `comprobarVersion()`
    - `buildApk()` — función · ← usada por `comprobarVersion()`
    - `comprobarVersion()` — función · ← usada por `init()`, inicio (app.js)
    - `avisoVersion()` — función · ← usada por `comprobarVersion()`
    - `pintarConexion()` — función · ← usada por `init()`, inicio (app.js)
    - `init()` — función · ← usada por inicio (app.js)
- **condiciones.html** (87 líneas)
- **docs/seguridad/parches/01_endurecer_base_de_datos.sql** (44 líneas)
    - SQL function `privado.limitar_resultados`
    - SQL trigger `limitar_resultados`
- **docs/seguridad/parches/02_mfa_administradores.sql** (19 líneas)
    - SQL function `privado.es_admin`
- **index.html** (48 líneas)
- **privacidad.html** (132 líneas)
- **sin-conexion.html** (23 líneas)
- **supabase/functions/admin-usuarios/index.ts** (182 líneas)
    - `respuesta()` — función · ← usada por `errorInterno()`, `soloPrincipal()`, inicio (supabase/functions/admin-usuarios/index.ts)
    - `errorInterno()` — función · ← usada por inicio (supabase/functions/admin-usuarios/index.ts)
    - `soloPrincipal()` — función · ← usada por inicio (supabase/functions/admin-usuarios/index.ts)
    - `gestiono()` — función · 🗄️ tabla `perfiles` · ← usada por inicio (supabase/functions/admin-usuarios/index.ts)
    - `invitadosEnPrueba()` — función · 🗄️ tabla `compras`, tabla `perfiles` · ← usada por inicio (supabase/functions/admin-usuarios/index.ts)
    - `marcarAlta()` — función · 🗄️ tabla `perfiles` · ← usada por inicio (supabase/functions/admin-usuarios/index.ts)
    - 🗄️ fuera de funciones: tabla `perfiles`
- **supabase/functions/mi-cuenta/index.ts** (69 líneas)
    - `respuesta()` — función · ← usada por `errorInterno()`, inicio (supabase/functions/mi-cuenta/index.ts)
    - `errorInterno()` — función · ← usada por inicio (supabase/functions/mi-cuenta/index.ts)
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
- **supabase/tests/seguridad_rls.sql** (244 líneas)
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
    app_js_render_109["render()"]
    app_js_toast_116["toast()"]
    app_js_confirmar_125["confirmar()"]
    app_js_cerrar_127["cerrar()"]
    app_js_cargarTurnstile_143["cargarTurnstile()"]
    app_js_fallo_147["fallo()"]
    app_js_pedirCaptcha_160["pedirCaptcha()"]
    app_js_cerrar_168["cerrar()"]
    app_js_clave_193["clave()"]
    app_js_lsGet_194["lsGet()"]
    app_js_lsSet_197["lsSet()"]
    app_js_lsDel_198["lsDel()"]
    app_js_LS_prefs_200["LS.prefs()"]
    app_js_LS_stats_200["LS.stats()"]
    app_js_LS_session_201["LS.session()"]
    app_js_LS_cola_201["LS.cola()"]
    app_js_LS_perfil_201["LS.perfil()"]
    app_js_shuffle_204["shuffle()"]
    app_js_fmt_212["fmt()"]
    app_js_letra_213["letra()"]
    app_js_uuid_214["uuid()"]
    app_js_fechaES_218["fechaES()"]
    app_js_correoValido_224["correoValido()"]
    app_js_idb_228["idb()"]
    app_js_idbGet_236["idbGet()"]
    app_js_idbSet_245["idbSet()"]
    app_js_usarBanco_259["usarBanco()"]
    app_js_sincronizarBanco_269["sincronizarBanco()"]
    app_js_compararBancos_314["compararBancos()"]
    app_js_resumenCambios_327["resumenCambios()"]
    app_js_aplicarBanco_335["aplicarBanco()"]
    app_js_parseTxt_345["parseTxt()"]
    app_js_textoCanonico_378["textoCanonico()"]
    app_js_hashTexto_382["hashTexto()"]
    app_js_leerZip_390["leerZip()"]
    app_js_traducirError_422["traducirError()"]
    app_js_claveSegura_443["claveSegura()"]
    app_js_cargarPerfil_449["cargarPerfil()"]
    app_js_entrarConSesion_463["entrarConSesion()"]
    app_js_salirDeSupabase_502["salirDeSupabase()"]
    app_js_cerrarSesion_508["cerrarSesion()"]
    app_js_nivelVerificacion_521["nivelVerificacion()"]
    app_js_factoresTotp_525["factoresTotp()"]
    app_js_pantallaCodigoMfa_532["pantallaCodigoMfa()"]
    app_js_seccionMfa_569["seccionMfa()"]
    app_js_activarMfa_606["activarMfa()"]
    app_js_campo_671["campo()"]
    app_js_marcoAcceso_684["marcoAcceso()"]
    app_js_aviso_705["aviso()"]
    app_js_botonCargando_707["botonCargando()"]
    app_js_pausaTrasError_715["pausaTrasError()"]
    app_js_pantallaLogin_720["pantallaLogin()"]
    app_js_pantallaRegistro_770["pantallaRegistro()"]
    app_js_pantallaRecuperar_819["pantallaRecuperar()"]
    app_js_pantallaNuevaClave_850["pantallaNuevaClave()"]
    app_js_comprobarCuentaViva_886["comprobarCuentaViva()"]
    app_js_expulsar_922["expulsar()"]
    app_js_iniciales_935["iniciales()"]
    app_js_pintarCabecera_940["pintarCabecera()"]
    app_js_pintarBarraInferior_965["pintarBarraInferior()"]
    app_js_item_969["item()"]
    app_js_cerrarMenus_978["cerrarMenus()"]
    app_js_irA_982["irA()"]
    app_js_prefs_992["prefs()"]
    app_js_guardarPref_993["guardarPref()"]
    app_js_objetivosDe_994["objetivosDe()"]
    app_js_preguntasDe_995["preguntasDe()"]
    app_js_registrarStats_997["registrarStats()"]
    app_js_falladasDe_1010["falladasDe()"]
    app_js_encolarResultado_1019["encolarResultado()"]
    app_js_vaciarCola_1026["vaciarCola()"]
    app_js_avisoOrigen_1044["avisoOrigen()"]
    app_js_tarjetaAcceso_1052["tarjetaAcceso()"]
    app_js_pantallaComprar_1072["pantallaComprar()"]
    app_js_actualizar_1077["actualizar()"]
    app_js_textoAcceso_1112["textoAcceso()"]
    app_js_pantallaInicio_1118["pantallaInicio()"]
    app_js_modo_1158["modo()"]
    app_js_tarjetaInstalar_1183["tarjetaInstalar()"]
    app_js_pantallaTemas_1206["pantallaTemas()"]
    app_js_pantallaConfig_1238["pantallaConfig()"]
    app_js_num_1255["num()"]
    app_js_val_1284["val()"]
    app_js_empezarTest_1304["empezarTest()"]
    app_js_guardarSesion_1313["guardarSesion()"]
    app_js_pararTimer_1314["pararTimer()"]
    app_js_arrancarTimer_1315["arrancarTimer()"]
    app_js_tick_1319["tick()"]
    app_js_pantallaTest_1331["pantallaTest()"]
    app_js_ir_1345["ir()"]
    app_js_confirmarTerminar_1390["confirmarTerminar()"]
    app_js_calcular_1396["calcular()"]
    app_js_terminarTest_1409["terminarTest()"]
    app_js_pantallaResultado_1428["pantallaResultado()"]
    app_js_stat_1431["stat()"]
    app_js_pantallaRevision_1451["pantallaRevision()"]
    app_js_tablaResultados_1482["tablaResultados()"]
    app_js_pantallaHistorial_1497["pantallaHistorial()"]
    app_js_pantallaPerfil_1522["pantallaPerfil()"]
    app_js_eliminarMiCuenta_1583["eliminarMiCuenta()"]
    app_js_cerrar_1588["cerrar()"]
    app_js_mostrarEnlace_1622["mostrarEnlace()"]
    app_js_pedirEnlace_1644["pedirEnlace()"]
    app_js_llamarFuncion_1656["llamarFuncion()"]
    app_js_llamarAdmin_1666["llamarAdmin()"]
    app_js_accesosVigentes_1669["accesosVigentes()"]
    app_js_pestanasAdmin_1683["pestanasAdmin()"]
    app_js_pantallaAdmin_1700["pantallaAdmin()"]
    app_js_adminResumen_1737["adminResumen()"]
    app_js_stat_1742["stat()"]
    app_js_adminUsuarios_1762["adminUsuarios()"]
    app_js_recargar_1764["recargar()"]
    app_js_filaPlegable_1820["filaPlegable()"]
    app_js_listaAdmins_1845["listaAdmins()"]
    app_js_plural_1850["plural()"]
    app_js_accion_1851["accion()"]
    app_js_dato_1858["dato()"]
    app_js_formularioInvitar_1888["formularioInvitar()"]
    app_js_leer_1893["leer()"]
    app_js_limpiar_1894["limpiar()"]
    app_js_campoInv_1904["campoInv()"]
    app_js_dispositivosDe_1931["dispositivosDe()"]
    app_js_nombresDeAdmins_1940["nombresDeAdmins()"]
    app_js_pintarTopeInvitados_1946["pintarTopeInvitados()"]
    app_js_filaUsuario_1955["filaUsuario()"]
    app_js_accion_1965["accion()"]
    app_js_menuAcciones_2041["menuAcciones()"]
    app_js_adminAltas_2062["adminAltas()"]
    app_js_recargar_2075["recargar()"]
    app_js_adminAdmins_2128["adminAdmins()"]
    app_js_num_2132["num()"]
    app_js_adminResultados_2148["adminResultados()"]
    app_js_adminBanco_2159["adminBanco()"]
    app_js_mostrarCandidato_2173["mostrarCandidato()"]
    app_js_fila_2177["fila()"]
    app_js_cargarVersiones_2209["cargarVersiones()"]
    app_js_darAcceso_2272["darAcceso()"]
    app_js_cerrar_2279["cerrar()"]
    app_js_pedirNota_2308["pedirNota()"]
    app_js_cerrar_2311["cerrar()"]
    app_js_pedirTexto_2325["pedirTexto()"]
    app_js_cerrar_2328["cerrar()"]
    app_js_resumirNavegador_2342["resumirNavegador()"]
    app_js_errorFatal_2360["errorFatal()"]
    app_js_irANuevaClave_2366["irANuevaClave()"]
    app_js_firmaPublicada_2379["firmaPublicada()"]
    app_js_buildApk_2385["buildApk()"]
    app_js_comprobarVersion_2392["comprobarVersion()"]
    app_js_avisoVersion_2411["avisoVersion()"]
    app_js_pintarConexion_2436["pintarConexion()"]
    app_js_init_2450["init()"]
  end
  subgraph supabase_functions_admin_usuarios_index_ts["supabase/functions/admin-usuarios/index.ts"]
    supabase_functions_admin_usuarios_index_ts_respuesta_14["respuesta()"]
    supabase_functions_admin_usuarios_index_ts_errorInterno_19["errorInterno()"]
    supabase_functions_admin_usuarios_index_ts_soloPrincipal_51["soloPrincipal()"]
  end
  subgraph supabase_functions_mi_cuenta_index_ts["supabase/functions/mi-cuenta/index.ts"]
    supabase_functions_mi_cuenta_index_ts_respuesta_10["respuesta()"]
    supabase_functions_mi_cuenta_index_ts_errorInterno_13["errorInterno()"]
  end
  app_js_LS_cola_201 --> app_js_clave_193
  app_js_LS_perfil_201 --> app_js_clave_193
  app_js_LS_prefs_200 --> app_js_clave_193
  app_js_LS_session_201 --> app_js_clave_193
  app_js_LS_stats_200 --> app_js_clave_193
  app_js_accion_1851 --> app_js_confirmar_125
  app_js_accion_1851 --> app_js_llamarAdmin_1666
  app_js_accion_1851 --> app_js_toast_116
  app_js_accion_1851 --> app_js_traducirError_422
  app_js_accion_1965 --> app_js_confirmar_125
  app_js_accion_1965 --> app_js_llamarAdmin_1666
  app_js_accion_1965 --> app_js_toast_116
  app_js_accion_1965 --> app_js_traducirError_422
  app_js_activarMfa_606 --> app_js_aviso_705
  app_js_activarMfa_606 --> app_js_botonCargando_707
  app_js_activarMfa_606 --> app_js_campo_671
  app_js_activarMfa_606 --> app_js_h_66
  app_js_activarMfa_606 --> app_js_pausaTrasError_715
  app_js_activarMfa_606 --> app_js_seccionMfa_569
  app_js_activarMfa_606 --> app_js_toast_116
  app_js_activarMfa_606 --> app_js_traducirError_422
  app_js_adminAdmins_2128 --> app_js_aviso_705
  app_js_adminAdmins_2128 --> app_js_h_66
  app_js_adminAdmins_2128 --> app_js_num_2132
  app_js_adminAdmins_2128 --> app_js_traducirError_422
  app_js_adminAltas_2062 --> app_js_accesosVigentes_1669
  app_js_adminAltas_2062 --> app_js_aviso_705
  app_js_adminAltas_2062 --> app_js_confirmar_125
  app_js_adminAltas_2062 --> app_js_fechaES_218
  app_js_adminAltas_2062 --> app_js_h_66
  app_js_adminAltas_2062 --> app_js_llamarAdmin_1666
  app_js_adminAltas_2062 --> app_js_pedirNota_2308
  app_js_adminAltas_2062 --> app_js_recargar_2075
  app_js_adminAltas_2062 --> app_js_toast_116
  app_js_adminAltas_2062 --> app_js_traducirError_422
  app_js_adminBanco_2159 --> app_js_aviso_705
  app_js_adminBanco_2159 --> app_js_botonCargando_707
  app_js_adminBanco_2159 --> app_js_cargarVersiones_2209
  app_js_adminBanco_2159 --> app_js_fechaES_218
  app_js_adminBanco_2159 --> app_js_h_66
  app_js_adminBanco_2159 --> app_js_leerZip_390
  app_js_adminBanco_2159 --> app_js_mostrarCandidato_2173
  app_js_adminBanco_2159 --> app_js_sincronizarBanco_269
  app_js_adminBanco_2159 --> app_js_toast_116
  app_js_adminResultados_2148 --> app_js_aviso_705
  app_js_adminResultados_2148 --> app_js_h_66
  app_js_adminResultados_2148 --> app_js_tablaResultados_1482
  app_js_adminResultados_2148 --> app_js_traducirError_422
  app_js_adminResumen_1737 --> app_js_aviso_705
  app_js_adminResumen_1737 --> app_js_esPrincipal_39
  app_js_adminResumen_1737 --> app_js_fmt_212
  app_js_adminResumen_1737 --> app_js_h_66
  app_js_adminResumen_1737 --> app_js_stat_1742
  app_js_adminResumen_1737 --> app_js_traducirError_422
  app_js_adminUsuarios_1762 --> app_js_accesosVigentes_1669
  app_js_adminUsuarios_1762 --> app_js_aviso_705
  app_js_adminUsuarios_1762 --> app_js_dispositivosDe_1931
  app_js_adminUsuarios_1762 --> app_js_esPrincipal_39
  app_js_adminUsuarios_1762 --> app_js_filaUsuario_1955
  app_js_adminUsuarios_1762 --> app_js_formularioInvitar_1888
  app_js_adminUsuarios_1762 --> app_js_h_66
  app_js_adminUsuarios_1762 --> app_js_listaAdmins_1845
  app_js_adminUsuarios_1762 --> app_js_nombresDeAdmins_1940
  app_js_adminUsuarios_1762 --> app_js_pintarTopeInvitados_1946
  app_js_adminUsuarios_1762 --> app_js_recargar_1764
  app_js_adminUsuarios_1762 --> app_js_traducirError_422
  app_js_aplicarBanco_335 --> app_js_compararBancos_314
  app_js_aplicarBanco_335 --> app_js_idbSet_245
  app_js_aplicarBanco_335 --> app_js_lsSet_197
  app_js_aplicarBanco_335 --> app_js_usarBanco_259
  app_js_arrancarTimer_1315 --> app_js_tick_1319
  app_js_avisoOrigen_1044 --> app_js_fechaES_218
  app_js_avisoOrigen_1044 --> app_js_h_66
  app_js_avisoVersion_2411 --> app_js_h_66
  app_js_aviso_705 --> app_js_h_66
  app_js_campoInv_1904 --> app_js_h_66
  app_js_campo_671 --> app_js_h_66
  app_js_campo_671 --> app_js_icono_102
  app_js_cargarPerfil_449 --> app_js_LS_perfil_201
  app_js_cargarPerfil_449 --> app_js_lsGet_194
  app_js_cargarPerfil_449 --> app_js_lsSet_197
  app_js_cargarTurnstile_143 --> app_js_fallo_147
  app_js_cargarVersiones_2209 --> app_js_adminBanco_2159
  app_js_cargarVersiones_2209 --> app_js_aviso_705
  app_js_cargarVersiones_2209 --> app_js_confirmar_125
  app_js_cargarVersiones_2209 --> app_js_fechaES_218
  app_js_cargarVersiones_2209 --> app_js_h_66
  app_js_cargarVersiones_2209 --> app_js_sincronizarBanco_269
  app_js_cargarVersiones_2209 --> app_js_toast_116
  app_js_cargarVersiones_2209 --> app_js_traducirError_422
  app_js_cerrarSesion_508 --> app_js_esAdmin_38
  app_js_cerrarSesion_508 --> app_js_pantallaLogin_720
  app_js_cerrarSesion_508 --> app_js_pararTimer_1314
  app_js_cerrarSesion_508 --> app_js_salirDeSupabase_502
  app_js_comprobarCuentaViva_886 --> app_js_expulsar_922
  app_js_comprobarCuentaViva_886 --> app_js_pantallaInicio_1118
  app_js_comprobarCuentaViva_886 --> app_js_sincronizarBanco_269
  app_js_comprobarVersion_2392 --> app_js_avisoVersion_2411
  app_js_comprobarVersion_2392 --> app_js_buildApk_2385
  app_js_comprobarVersion_2392 --> app_js_firmaPublicada_2379
  app_js_confirmarTerminar_1390 --> app_js_confirmar_125
  app_js_confirmarTerminar_1390 --> app_js_terminarTest_1409
  app_js_confirmar_125 --> app_js_cerrar_127
  app_js_confirmar_125 --> app_js_h_66
  app_js_darAcceso_2272 --> app_js_botonCargando_707
  app_js_darAcceso_2272 --> app_js_cerrar_2279
  app_js_darAcceso_2272 --> app_js_fechaES_218
  app_js_darAcceso_2272 --> app_js_h_66
  app_js_darAcceso_2272 --> app_js_toast_116
  app_js_darAcceso_2272 --> app_js_traducirError_422
  app_js_dato_1858 --> app_js_h_66
  app_js_eliminarMiCuenta_1583 --> app_js_aviso_705
  app_js_eliminarMiCuenta_1583 --> app_js_botonCargando_707
  app_js_eliminarMiCuenta_1583 --> app_js_cerrar_1588
  app_js_eliminarMiCuenta_1583 --> app_js_expulsar_922
  app_js_eliminarMiCuenta_1583 --> app_js_h_66
  app_js_eliminarMiCuenta_1583 --> app_js_llamarFuncion_1656
  app_js_eliminarMiCuenta_1583 --> app_js_lsDel_198
  app_js_eliminarMiCuenta_1583 --> app_js_pedirCaptcha_160
  app_js_eliminarMiCuenta_1583 --> app_js_traducirError_422
  app_js_empezarTest_1304 --> app_js_guardarSesion_1313
  app_js_empezarTest_1304 --> app_js_pantallaTest_1331
  app_js_empezarTest_1304 --> app_js_uuid_214
  app_js_encolarResultado_1019 --> app_js_LS_cola_201
  app_js_encolarResultado_1019 --> app_js_lsGet_194
  app_js_encolarResultado_1019 --> app_js_lsSet_197
  app_js_encolarResultado_1019 --> app_js_vaciarCola_1026
  app_js_entrarConSesion_463 --> app_js_LS_session_201
  app_js_entrarConSesion_463 --> app_js_cargarPerfil_449
  app_js_entrarConSesion_463 --> app_js_errorFatal_2360
  app_js_entrarConSesion_463 --> app_js_h_66
  app_js_entrarConSesion_463 --> app_js_lsDel_198
  app_js_entrarConSesion_463 --> app_js_lsGet_194
  app_js_entrarConSesion_463 --> app_js_nivelVerificacion_521
  app_js_entrarConSesion_463 --> app_js_pantallaCodigoMfa_532
  app_js_entrarConSesion_463 --> app_js_pantallaInicio_1118
  app_js_entrarConSesion_463 --> app_js_pantallaLogin_720
  app_js_entrarConSesion_463 --> app_js_render_109
  app_js_entrarConSesion_463 --> app_js_salirDeSupabase_502
  app_js_entrarConSesion_463 --> app_js_sincronizarBanco_269
  app_js_entrarConSesion_463 --> app_js_traducirError_422
  app_js_entrarConSesion_463 --> app_js_vaciarCola_1026
  app_js_errorFatal_2360 --> app_js_h_66
  app_js_errorFatal_2360 --> app_js_render_109
  app_js_esPrincipal_39 --> app_js_esAdmin_38
  app_js_expulsar_922 --> app_js_pantallaLogin_720
  app_js_expulsar_922 --> app_js_pararTimer_1314
  app_js_expulsar_922 --> app_js_salirDeSupabase_502
  app_js_falladasDe_1010 --> app_js_LS_stats_200
  app_js_falladasDe_1010 --> app_js_lsGet_194
```
_(Diagrama recortado: 510 relaciones; la lista de arriba está completa.)_
<!-- AUTO:FIN -->
