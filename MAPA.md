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
| Panel de administración (pestañas) | `app.js` | administración → `pantallaAdmin()` y `adminResumen/Usuarios/Altas/Admins/Resultados/Banco()` |
| Acciones de administrador en el servidor | `supabase/functions/admin-usuarios/index.ts` | — |
| Publicar una versión del banco | `supabase/functions/publicar-banco` + `app.js` → `adminBanco()` | — |
| Permisos de la base de datos (RLS, RPC) | `supabase/migrations/` (nueva migración + su `_down`) | probar con `supabase/tests/seguridad_rls.sql` |
| Estilos y colores | `styles.css` | — |
| Seguridad de la página (CSP), carga de scripts | `index.html` | — |
| Funcionamiento sin conexión / caché | `sw.js` | — |
| Compilar el APK | `.github/workflows/apk-android.yml`, `capacitor.config.json` | — |

## Inventario (automático, no editar a mano)
<!-- AUTO:INICIO -->
- **app.js** (2216 líneas) ⚠️ grande, valorar dividir
  - 📁 configuración
    - `esAdmin()` — función · ← usada por `esPrincipal()`, `nombreRol()`, `pantallaAdmin()`, `pantallaPerfil()`, `pintarCabecera()`, `seccionMfa()`
    - `esPrincipal()` — función · ← usada por `adminResumen()`, `adminUsuarios()`, `nombreRol()`, `pantallaAdmin()`, `seccionMfa()`
    - `nombreRol()` — función · ← usada por `pantallaPerfil()`, `pintarCabecera()`
    - `redirectApp()` — función · ← usada por `adminUsuarios()`, `pantallaLogin()`, `pantallaRecuperar()`, `pantallaRegistro()`, `pedirEnlace()`
  - 📁 utilidades
    - `$app()` — función · ← usada por `render()`
    - `h()` — función · ← usada por `activarMfa()`, `adminAdmins()`, `adminAltas()`, `adminBanco()`, `adminResultados()`, `adminResumen()`, `adminUsuarios()`, `aviso()`, `avisoOrigen()`, `campo()`, `cargarVersiones()`, `confirmar()`, `darAcceso()`, `eliminarMiCuenta()`, `entrarConSesion()`, `errorFatal()`, `fila()`, `icono()`, `marcoAcceso()`, `modo()`, `mostrarCandidato()`, `mostrarEnlace()`, `num()`, `pantallaAdmin()`, `pantallaCodigoMfa()`, `pantallaComprar()`, `pantallaConfig()`, `pantallaHistorial()`, `pantallaInicio()`, `pantallaLogin()`, `pantallaNuevaClave()`, `pantallaPerfil()`, `pantallaRecuperar()`, `pantallaRegistro()`, `pantallaResultado()`, `pantallaRevision()`, `pantallaTemas()`, `pantallaTest()`, `pedirCaptcha()`, `pedirNota()`, `pedirTexto()`, `pintarCabecera()`, `seccionMfa()`, `stat()`, `tablaResultados()`, `tarjetaAcceso()`, `tarjetaInstalar()`
    - `icono()` — función · ← usada por `campo()`, `modo()`, `pantallaAdmin()`, `pantallaInicio()`, `pintarCabecera()`
    - `render()` — función · ← usada por `entrarConSesion()`, `errorFatal()`, `pantallaAdmin()`, `pantallaCodigoMfa()`, `pantallaComprar()`, `pantallaConfig()`, `pantallaHistorial()`, `pantallaInicio()`, `pantallaLogin()`, `pantallaNuevaClave()`, `pantallaPerfil()`, `pantallaRecuperar()`, `pantallaRegistro()`, `pantallaResultado()`, `pantallaRevision()`, `pantallaTemas()`, `pantallaTest()`
    - `toast()` — función · ← usada por `accion()`, `activarMfa()`, `adminAltas()`, `adminBanco()`, `adminUsuarios()`, `cargarVersiones()`, `darAcceso()`, `mostrarCandidato()`, `mostrarEnlace()`, `pantallaComprar()`, `pantallaConfig()`, `pantallaLogin()`, `pantallaNuevaClave()`, `pantallaTemas()`, `pantallaTest()`, `pedirCaptcha()`, `seccionMfa()`, `sincronizarBanco()`, `tick()`
    - `confirmar()` — función · ← usada por `accion()`, `adminAltas()`, `adminUsuarios()`, `cargarVersiones()`, `confirmarTerminar()`, `irA()`, `mostrarCandidato()`, `seccionMfa()`
    - `cerrar()` — función · ← usada por `confirmar()`
  - 📁 captcha
    - `cargarTurnstile()` — función · ← usada por `pedirCaptcha()`
    - `fallo()` — función · ← usada por `cargarTurnstile()`
    - `pedirCaptcha()` — función · ← usada por `adminUsuarios()`, `eliminarMiCuenta()`, `pantallaLogin()`, `pantallaRecuperar()`, `pantallaRegistro()`
    - `cerrar()` — función · ← usada por `pedirCaptcha()`
    - `clave()` — función · ← usada por `LS.cola()`, `LS.perfil()`, `LS.prefs()`, `LS.session()`, `LS.stats()`, `sincronizarBanco()`
    - `lsGet()` — función · ← usada por `cargarPerfil()`, `encolarResultado()`, `entrarConSesion()`, `falladasDe()`, `init()`, `pantallaHistorial()`, `pantallaInicio()`, `prefs()`, `registrarStats()`, `sincronizarBanco()`, `vaciarCola()`
    - `lsSet()` — función · ← usada por `aplicarBanco()`, `cargarPerfil()`, `encolarResultado()`, `guardarPref()`, `guardarSesion()`, `init()`, `pantallaPerfil()`, `registrarStats()`, `sincronizarBanco()`, `vaciarCola()`
    - `lsDel()` — función · ← usada por `eliminarMiCuenta()`, `entrarConSesion()`, `pantallaInicio()`, `pantallaNuevaClave()`, `pantallaResultado()`, `pantallaRevision()`, `pantallaTest()`
    - `LS.prefs()` — método · ← usada por `guardarPref()`, `prefs()`
    - `LS.stats()` — método · ← usada por `falladasDe()`, `registrarStats()`
    - `LS.session()` — método · ← usada por `entrarConSesion()`, `guardarSesion()`, `pantallaInicio()`, `pantallaResultado()`, `pantallaRevision()`, `pantallaTest()`
    - `LS.cola()` — método · ← usada por `encolarResultado()`, `pantallaHistorial()`, `vaciarCola()`
    - `LS.perfil()` — método · ← usada por `cargarPerfil()`, `pantallaPerfil()`
    - `shuffle()` — función · ← usada por `pantallaConfig()`
    - `fmt()` — función · ← usada por `adminResumen()`, `mostrarCandidato()`, `pantallaHistorial()`, `pantallaResultado()`, `tablaResultados()`
    - `letra()` — función · ← usada por `pantallaRevision()`, `pantallaTest()`, `parseTxt()`
    - `uuid()` — función · ← usada por `empezarTest()`, `terminarTest()`
    - `fechaES()` — función · ← usada por `adminAltas()`, `adminBanco()`, `adminUsuarios()`, `avisoOrigen()`, `cargarVersiones()`, `darAcceso()`, `mostrarCandidato()`, `seccionMfa()`, `tablaResultados()`, `textoAcceso()`, `textoAccesoDe()`, `textoDispositivoDe()`
    - `correoValido()` — función · ← usada por `adminUsuarios()`, `pantallaLogin()`, `pantallaRecuperar()`, `pantallaRegistro()`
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
    - `traducirError()` — función · ← usada por `accion()`, `activarMfa()`, `adminAdmins()`, `adminAltas()`, `adminResultados()`, `adminResumen()`, `adminUsuarios()`, `cargarVersiones()`, `darAcceso()`, `eliminarMiCuenta()`, `entrarConSesion()`, `init()`, `mostrarCandidato()`, `pantallaCodigoMfa()`, `pantallaHistorial()`, `pantallaLogin()`, `pantallaNuevaClave()`, `pantallaPerfil()`, `pantallaRecuperar()`, `pantallaRegistro()`, `seccionMfa()`, `sincronizarBanco()`
    - `claveSegura()` — función · ← usada por `pantallaNuevaClave()`, `pantallaPerfil()`, `pantallaRegistro()`
    - `cargarPerfil()` — función · 🗄️ tabla `perfiles` · ← usada por `entrarConSesion()`
    - `entrarConSesion()` — función · ← usada por `init()`, `pantallaLogin()`, `pantallaNuevaClave()`, `pantallaRegistro()`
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
    - `aviso()` — función · ← usada por `activarMfa()`, `adminAdmins()`, `adminAltas()`, `adminBanco()`, `adminResultados()`, `adminResumen()`, `adminUsuarios()`, `cargarVersiones()`, `eliminarMiCuenta()`, `mostrarCandidato()`, `mostrarEnlace()`, `pantallaCodigoMfa()`, `pantallaComprar()`, `pantallaHistorial()`, `pantallaLogin()`, `pantallaNuevaClave()`, `pantallaPerfil()`, `pantallaRecuperar()`, `pantallaRegistro()`, `seccionMfa()`
    - `botonCargando()` — función · ← usada por `activarMfa()`, `adminBanco()`, `adminUsuarios()`, `darAcceso()`, `eliminarMiCuenta()`, `mostrarCandidato()`, `pantallaCodigoMfa()`, `pantallaLogin()`, `pantallaNuevaClave()`, `pantallaPerfil()`, `pantallaRecuperar()`, `pantallaRegistro()`, `seccionMfa()`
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
    - `cerrarMenus()` — función · ← usada por inicio (app.js)
    - `irA()` — función · ← usada por `pintarCabecera()`, `tarjetaAcceso()`, inicio (app.js)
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
    - `pantallaInicio()` — función · ⚠️ 61 líneas · ← usada por `comprobarCuentaViva()`, `entrarConSesion()`, `pantallaAdmin()`, `pantallaConfig()`, `pantallaResultado()`, `pantallaRevision()`, `pantallaTemas()`, `pantallaTest()`, `pintarCabecera()`, `tarjetaInstalar()`, inicio (app.js)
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
    - `pantallaHistorial()` — función · 🗄️ tabla `resultados` · ← usada por `pintarCabecera()`
  - 📁 mi cuenta
    - `pantallaPerfil()` — función · ⚠️ 58 líneas · 🗄️ tabla `perfiles` · ← usada por `pantallaAdmin()`, `pintarCabecera()`
    - `eliminarMiCuenta()` — función · ← usada por `pantallaPerfil()`
    - `cerrar()` — función · ← usada por `eliminarMiCuenta()`
    - `mostrarEnlace()` — función · ← usada por `pedirEnlace()`
    - `pedirEnlace()` — función · ← usada por `adminUsuarios()`
  - 📁 administración
    - `llamarAdmin()` — función · ← usada por `accion()`, `adminAltas()`, `adminUsuarios()`, `pedirEnlace()`
    - `pantallaAdmin()` — función · ← usada por `pintarCabecera()`
    - `adminResumen()` — función · 🗄️ RPC `estadisticas_admin` · ← usada por `pantallaAdmin()`
    - `stat()` — función · ← usada por `adminResumen()`
    - `adminUsuarios()` — función · ⚠️ 196 líneas · 🗄️ RPC `cerrar_dispositivos_de`, RPC `dispositivos_de`, tabla `compras`, tabla `perfiles` · ← usada por `accion()`, `pantallaAdmin()`
    - `textoDispositivoDe()` — función · ← usada por `adminUsuarios()`
    - `textoAccesoDe()` — función · ← usada por `adminUsuarios()`
    - `accion()` — función · ← usada por `adminUsuarios()`
    - `resumirNavegador()` — función · ← usada por `textoDispositivoDe()`
    - `darAcceso()` — función · 🗄️ tabla `compras` · ← usada por `adminUsuarios()`
    - `cerrar()` — función · ← usada por `darAcceso()`
    - `pedirNota()` — función · ← usada por `adminAltas()`
    - `cerrar()` — función · ← usada por `pedirNota()`
    - `adminAltas()` — función · ⚠️ 66 líneas · 🗄️ RPC `revisar_alta`, tabla `compras`, tabla `perfiles` · ← usada por `pantallaAdmin()`, `recargar()`
    - `recargar()` — función · ← usada por `adminAltas()`
    - `adminAdmins()` — función · 🗄️ RPC `resumen_admins` · ← usada por `pantallaAdmin()`
    - `num()` — función · ← usada por `adminAdmins()`
    - `adminResultados()` — función · 🗄️ tabla `resultados` · ← usada por `pantallaAdmin()`
    - `pedirTexto()` — función · ← usada por `mostrarCandidato()`
    - `cerrar()` — función · ← usada por `pedirTexto()`
    - `llamarFuncion()` — función · ← usada por `eliminarMiCuenta()`, `llamarAdmin()`
    - `adminBanco()` — función · ⚠️ 109 líneas · ← usada por `cargarVersiones()`, `mostrarCandidato()`, `pantallaAdmin()`
    - `mostrarCandidato()` — función · 🗄️ RPC `publicar_banco` · ← usada por `adminBanco()`
    - `fila()` — función · ← usada por `mostrarCandidato()`
    - `cargarVersiones()` — función · 🗄️ RPC `activar_banco`, tabla `banco_completo`, tabla `banco_versiones` · ← usada por `adminBanco()`
  - 📁 arranque
    - `errorFatal()` — función · ← usada por `entrarConSesion()`, `init()`
    - `irANuevaClave()` — función · ← usada por `init()`
    - `init()` — función · ← usada por inicio (app.js)
- **condiciones.html** (87 líneas)
- **docs/seguridad/parches/01_endurecer_base_de_datos.sql** (44 líneas)
    - SQL function `privado.limitar_resultados`
    - SQL trigger `limitar_resultados`
- **docs/seguridad/parches/02_mfa_administradores.sql** (19 líneas)
    - SQL function `privado.es_admin`
- **index.html** (48 líneas)
- **privacidad.html** (132 líneas)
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
- **sw.js** (49 líneas)

### ⚠️ Llamadas dinámicas (no se pueden resolver sin ejecutar: revisar a mano)
- app.js:1646 en pantallaAdmin() → `({ resumen: adminResumen, altas: adminAl`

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
    app_js_icono_99["icono()"]
    app_js_render_104["render()"]
    app_js_toast_110["toast()"]
    app_js_confirmar_119["confirmar()"]
    app_js_cerrar_121["cerrar()"]
    app_js_cargarTurnstile_137["cargarTurnstile()"]
    app_js_fallo_141["fallo()"]
    app_js_pedirCaptcha_154["pedirCaptcha()"]
    app_js_cerrar_162["cerrar()"]
    app_js_clave_187["clave()"]
    app_js_lsGet_188["lsGet()"]
    app_js_lsSet_191["lsSet()"]
    app_js_lsDel_192["lsDel()"]
    app_js_LS_prefs_194["LS.prefs()"]
    app_js_LS_stats_194["LS.stats()"]
    app_js_LS_session_195["LS.session()"]
    app_js_LS_cola_195["LS.cola()"]
    app_js_LS_perfil_195["LS.perfil()"]
    app_js_shuffle_198["shuffle()"]
    app_js_fmt_206["fmt()"]
    app_js_letra_207["letra()"]
    app_js_uuid_208["uuid()"]
    app_js_fechaES_212["fechaES()"]
    app_js_correoValido_218["correoValido()"]
    app_js_idb_222["idb()"]
    app_js_idbGet_230["idbGet()"]
    app_js_idbSet_239["idbSet()"]
    app_js_usarBanco_253["usarBanco()"]
    app_js_sincronizarBanco_263["sincronizarBanco()"]
    app_js_compararBancos_308["compararBancos()"]
    app_js_resumenCambios_321["resumenCambios()"]
    app_js_aplicarBanco_329["aplicarBanco()"]
    app_js_parseTxt_339["parseTxt()"]
    app_js_textoCanonico_372["textoCanonico()"]
    app_js_hashTexto_376["hashTexto()"]
    app_js_leerZip_384["leerZip()"]
    app_js_traducirError_416["traducirError()"]
    app_js_claveSegura_437["claveSegura()"]
    app_js_cargarPerfil_443["cargarPerfil()"]
    app_js_entrarConSesion_457["entrarConSesion()"]
    app_js_cerrarSesion_494["cerrarSesion()"]
    app_js_nivelVerificacion_505["nivelVerificacion()"]
    app_js_factoresTotp_509["factoresTotp()"]
    app_js_pantallaCodigoMfa_516["pantallaCodigoMfa()"]
    app_js_seccionMfa_553["seccionMfa()"]
    app_js_activarMfa_590["activarMfa()"]
    app_js_campo_655["campo()"]
    app_js_marcoAcceso_668["marcoAcceso()"]
    app_js_aviso_689["aviso()"]
    app_js_botonCargando_691["botonCargando()"]
    app_js_pausaTrasError_699["pausaTrasError()"]
    app_js_pantallaLogin_704["pantallaLogin()"]
    app_js_pantallaRegistro_754["pantallaRegistro()"]
    app_js_pantallaRecuperar_803["pantallaRecuperar()"]
    app_js_pantallaNuevaClave_834["pantallaNuevaClave()"]
    app_js_comprobarCuentaViva_870["comprobarCuentaViva()"]
    app_js_expulsar_906["expulsar()"]
    app_js_iniciales_919["iniciales()"]
    app_js_pintarCabecera_924["pintarCabecera()"]
    app_js_irA_950["irA()"]
    app_js_prefs_960["prefs()"]
    app_js_guardarPref_961["guardarPref()"]
    app_js_objetivosDe_962["objetivosDe()"]
    app_js_preguntasDe_963["preguntasDe()"]
    app_js_registrarStats_965["registrarStats()"]
    app_js_falladasDe_978["falladasDe()"]
    app_js_encolarResultado_987["encolarResultado()"]
    app_js_vaciarCola_994["vaciarCola()"]
    app_js_avisoOrigen_1012["avisoOrigen()"]
    app_js_tarjetaAcceso_1020["tarjetaAcceso()"]
    app_js_pantallaComprar_1040["pantallaComprar()"]
    app_js_actualizar_1045["actualizar()"]
    app_js_textoAcceso_1080["textoAcceso()"]
    app_js_pantallaInicio_1086["pantallaInicio()"]
    app_js_modo_1125["modo()"]
    app_js_tarjetaInstalar_1148["tarjetaInstalar()"]
    app_js_pantallaTemas_1171["pantallaTemas()"]
    app_js_pantallaConfig_1203["pantallaConfig()"]
    app_js_num_1220["num()"]
    app_js_val_1249["val()"]
    app_js_empezarTest_1269["empezarTest()"]
    app_js_guardarSesion_1278["guardarSesion()"]
    app_js_pararTimer_1279["pararTimer()"]
    app_js_arrancarTimer_1280["arrancarTimer()"]
    app_js_tick_1284["tick()"]
    app_js_pantallaTest_1296["pantallaTest()"]
    app_js_ir_1310["ir()"]
    app_js_confirmarTerminar_1355["confirmarTerminar()"]
    app_js_calcular_1361["calcular()"]
    app_js_terminarTest_1374["terminarTest()"]
    app_js_pantallaResultado_1393["pantallaResultado()"]
    app_js_stat_1396["stat()"]
    app_js_pantallaRevision_1416["pantallaRevision()"]
    app_js_tablaResultados_1447["tablaResultados()"]
    app_js_pantallaHistorial_1462["pantallaHistorial()"]
    app_js_pantallaPerfil_1486["pantallaPerfil()"]
    app_js_eliminarMiCuenta_1546["eliminarMiCuenta()"]
    app_js_cerrar_1551["cerrar()"]
    app_js_mostrarEnlace_1585["mostrarEnlace()"]
    app_js_pedirEnlace_1607["pedirEnlace()"]
    app_js_llamarAdmin_1618["llamarAdmin()"]
    app_js_pantallaAdmin_1620["pantallaAdmin()"]
    app_js_adminResumen_1651["adminResumen()"]
    app_js_stat_1656["stat()"]
    app_js_adminUsuarios_1668["adminUsuarios()"]
    app_js_textoDispositivoDe_1741["textoDispositivoDe()"]
    app_js_textoAccesoDe_1765["textoAccesoDe()"]
    app_js_accion_1772["accion()"]
    app_js_resumirNavegador_1866["resumirNavegador()"]
    app_js_darAcceso_1875["darAcceso()"]
    app_js_cerrar_1882["cerrar()"]
    app_js_pedirNota_1911["pedirNota()"]
    app_js_cerrar_1914["cerrar()"]
    app_js_adminAltas_1928["adminAltas()"]
    app_js_recargar_1945["recargar()"]
    app_js_adminAdmins_1996["adminAdmins()"]
    app_js_num_2000["num()"]
    app_js_adminResultados_2014["adminResultados()"]
    app_js_pedirTexto_2023["pedirTexto()"]
    app_js_cerrar_2026["cerrar()"]
    app_js_llamarFuncion_2039["llamarFuncion()"]
    app_js_adminBanco_2049["adminBanco()"]
    app_js_mostrarCandidato_2063["mostrarCandidato()"]
    app_js_fila_2067["fila()"]
    app_js_cargarVersiones_2099["cargarVersiones()"]
    app_js_errorFatal_2169["errorFatal()"]
    app_js_irANuevaClave_2175["irANuevaClave()"]
    app_js_init_2181["init()"]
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
  app_js_LS_cola_195 --> app_js_clave_187
  app_js_LS_perfil_195 --> app_js_clave_187
  app_js_LS_prefs_194 --> app_js_clave_187
  app_js_LS_session_195 --> app_js_clave_187
  app_js_LS_stats_194 --> app_js_clave_187
  app_js_accion_1772 --> app_js_adminUsuarios_1668
  app_js_accion_1772 --> app_js_confirmar_119
  app_js_accion_1772 --> app_js_llamarAdmin_1618
  app_js_accion_1772 --> app_js_toast_110
  app_js_accion_1772 --> app_js_traducirError_416
  app_js_activarMfa_590 --> app_js_aviso_689
  app_js_activarMfa_590 --> app_js_botonCargando_691
  app_js_activarMfa_590 --> app_js_campo_655
  app_js_activarMfa_590 --> app_js_h_66
  app_js_activarMfa_590 --> app_js_pausaTrasError_699
  app_js_activarMfa_590 --> app_js_seccionMfa_553
  app_js_activarMfa_590 --> app_js_toast_110
  app_js_activarMfa_590 --> app_js_traducirError_416
  app_js_adminAdmins_1996 --> app_js_aviso_689
  app_js_adminAdmins_1996 --> app_js_h_66
  app_js_adminAdmins_1996 --> app_js_num_2000
  app_js_adminAdmins_1996 --> app_js_traducirError_416
  app_js_adminAltas_1928 --> app_js_aviso_689
  app_js_adminAltas_1928 --> app_js_confirmar_119
  app_js_adminAltas_1928 --> app_js_fechaES_212
  app_js_adminAltas_1928 --> app_js_h_66
  app_js_adminAltas_1928 --> app_js_llamarAdmin_1618
  app_js_adminAltas_1928 --> app_js_pedirNota_1911
  app_js_adminAltas_1928 --> app_js_recargar_1945
  app_js_adminAltas_1928 --> app_js_toast_110
  app_js_adminAltas_1928 --> app_js_traducirError_416
  app_js_adminBanco_2049 --> app_js_aviso_689
  app_js_adminBanco_2049 --> app_js_botonCargando_691
  app_js_adminBanco_2049 --> app_js_cargarVersiones_2099
  app_js_adminBanco_2049 --> app_js_fechaES_212
  app_js_adminBanco_2049 --> app_js_h_66
  app_js_adminBanco_2049 --> app_js_leerZip_384
  app_js_adminBanco_2049 --> app_js_mostrarCandidato_2063
  app_js_adminBanco_2049 --> app_js_sincronizarBanco_263
  app_js_adminBanco_2049 --> app_js_toast_110
  app_js_adminResultados_2014 --> app_js_aviso_689
  app_js_adminResultados_2014 --> app_js_h_66
  app_js_adminResultados_2014 --> app_js_tablaResultados_1447
  app_js_adminResultados_2014 --> app_js_traducirError_416
  app_js_adminResumen_1651 --> app_js_aviso_689
  app_js_adminResumen_1651 --> app_js_esPrincipal_39
  app_js_adminResumen_1651 --> app_js_fmt_206
  app_js_adminResumen_1651 --> app_js_h_66
  app_js_adminResumen_1651 --> app_js_stat_1656
  app_js_adminResumen_1651 --> app_js_traducirError_416
  app_js_adminUsuarios_1668 --> app_js_accion_1772
  app_js_adminUsuarios_1668 --> app_js_aviso_689
  app_js_adminUsuarios_1668 --> app_js_botonCargando_691
  app_js_adminUsuarios_1668 --> app_js_confirmar_119
  app_js_adminUsuarios_1668 --> app_js_correoValido_218
  app_js_adminUsuarios_1668 --> app_js_darAcceso_1875
  app_js_adminUsuarios_1668 --> app_js_esPrincipal_39
  app_js_adminUsuarios_1668 --> app_js_fechaES_212
  app_js_adminUsuarios_1668 --> app_js_h_66
  app_js_adminUsuarios_1668 --> app_js_llamarAdmin_1618
  app_js_adminUsuarios_1668 --> app_js_pedirCaptcha_154
  app_js_adminUsuarios_1668 --> app_js_pedirEnlace_1607
  app_js_adminUsuarios_1668 --> app_js_redirectApp_46
  app_js_adminUsuarios_1668 --> app_js_textoAccesoDe_1765
  app_js_adminUsuarios_1668 --> app_js_textoDispositivoDe_1741
  app_js_adminUsuarios_1668 --> app_js_toast_110
  app_js_adminUsuarios_1668 --> app_js_traducirError_416
  app_js_aplicarBanco_329 --> app_js_compararBancos_308
  app_js_aplicarBanco_329 --> app_js_idbSet_239
  app_js_aplicarBanco_329 --> app_js_lsSet_191
  app_js_aplicarBanco_329 --> app_js_usarBanco_253
  app_js_arrancarTimer_1280 --> app_js_tick_1284
  app_js_avisoOrigen_1012 --> app_js_fechaES_212
  app_js_avisoOrigen_1012 --> app_js_h_66
  app_js_aviso_689 --> app_js_h_66
  app_js_campo_655 --> app_js_h_66
  app_js_campo_655 --> app_js_icono_99
  app_js_cargarPerfil_443 --> app_js_LS_perfil_195
  app_js_cargarPerfil_443 --> app_js_lsGet_188
  app_js_cargarPerfil_443 --> app_js_lsSet_191
  app_js_cargarTurnstile_137 --> app_js_fallo_141
  app_js_cargarVersiones_2099 --> app_js_adminBanco_2049
  app_js_cargarVersiones_2099 --> app_js_aviso_689
  app_js_cargarVersiones_2099 --> app_js_confirmar_119
  app_js_cargarVersiones_2099 --> app_js_fechaES_212
  app_js_cargarVersiones_2099 --> app_js_h_66
  app_js_cargarVersiones_2099 --> app_js_sincronizarBanco_263
  app_js_cargarVersiones_2099 --> app_js_toast_110
  app_js_cargarVersiones_2099 --> app_js_traducirError_416
  app_js_cerrarSesion_494 --> app_js_pantallaLogin_704
  app_js_cerrarSesion_494 --> app_js_pararTimer_1279
  app_js_comprobarCuentaViva_870 --> app_js_expulsar_906
  app_js_comprobarCuentaViva_870 --> app_js_pantallaInicio_1086
  app_js_comprobarCuentaViva_870 --> app_js_sincronizarBanco_263
  app_js_confirmarTerminar_1355 --> app_js_confirmar_119
  app_js_confirmarTerminar_1355 --> app_js_terminarTest_1374
  app_js_confirmar_119 --> app_js_cerrar_121
  app_js_confirmar_119 --> app_js_h_66
  app_js_darAcceso_1875 --> app_js_botonCargando_691
  app_js_darAcceso_1875 --> app_js_cerrar_1882
  app_js_darAcceso_1875 --> app_js_fechaES_212
  app_js_darAcceso_1875 --> app_js_h_66
  app_js_darAcceso_1875 --> app_js_toast_110
  app_js_darAcceso_1875 --> app_js_traducirError_416
  app_js_eliminarMiCuenta_1546 --> app_js_aviso_689
  app_js_eliminarMiCuenta_1546 --> app_js_botonCargando_691
  app_js_eliminarMiCuenta_1546 --> app_js_cerrar_1551
  app_js_eliminarMiCuenta_1546 --> app_js_expulsar_906
  app_js_eliminarMiCuenta_1546 --> app_js_h_66
  app_js_eliminarMiCuenta_1546 --> app_js_llamarFuncion_2039
  app_js_eliminarMiCuenta_1546 --> app_js_lsDel_192
  app_js_eliminarMiCuenta_1546 --> app_js_pedirCaptcha_154
  app_js_eliminarMiCuenta_1546 --> app_js_traducirError_416
  app_js_empezarTest_1269 --> app_js_guardarSesion_1278
  app_js_empezarTest_1269 --> app_js_pantallaTest_1296
  app_js_empezarTest_1269 --> app_js_uuid_208
  app_js_encolarResultado_987 --> app_js_LS_cola_195
  app_js_encolarResultado_987 --> app_js_lsGet_188
  app_js_encolarResultado_987 --> app_js_lsSet_191
  app_js_encolarResultado_987 --> app_js_vaciarCola_994
  app_js_entrarConSesion_457 --> app_js_LS_session_195
  app_js_entrarConSesion_457 --> app_js_cargarPerfil_443
  app_js_entrarConSesion_457 --> app_js_errorFatal_2169
  app_js_entrarConSesion_457 --> app_js_h_66
  app_js_entrarConSesion_457 --> app_js_lsDel_192
  app_js_entrarConSesion_457 --> app_js_lsGet_188
  app_js_entrarConSesion_457 --> app_js_nivelVerificacion_505
  app_js_entrarConSesion_457 --> app_js_pantallaCodigoMfa_516
  app_js_entrarConSesion_457 --> app_js_pantallaInicio_1086
  app_js_entrarConSesion_457 --> app_js_pantallaLogin_704
  app_js_entrarConSesion_457 --> app_js_render_104
  app_js_entrarConSesion_457 --> app_js_sincronizarBanco_263
  app_js_entrarConSesion_457 --> app_js_traducirError_416
  app_js_entrarConSesion_457 --> app_js_vaciarCola_994
  app_js_errorFatal_2169 --> app_js_h_66
  app_js_errorFatal_2169 --> app_js_render_104
  app_js_esPrincipal_39 --> app_js_esAdmin_38
  app_js_expulsar_906 --> app_js_pantallaLogin_704
  app_js_expulsar_906 --> app_js_pararTimer_1279
  app_js_falladasDe_978 --> app_js_LS_stats_194
  app_js_falladasDe_978 --> app_js_lsGet_188
  app_js_falladasDe_978 --> app_js_objetivosDe_962
  app_js_fila_2067 --> app_js_h_66
  app_js_guardarPref_961 --> app_js_LS_prefs_194
  app_js_guardarPref_961 --> app_js_lsSet_191
  app_js_guardarPref_961 --> app_js_prefs_960
  app_js_guardarSesion_1278 --> app_js_LS_session_195
  app_js_guardarSesion_1278 --> app_js_lsSet_191
  app_js_icono_99 --> app_js_h_66
  app_js_idbGet_230 --> app_js_idb_222
```
_(Diagrama recortado: 449 relaciones; la lista de arriba está completa.)_
<!-- AUTO:FIN -->
