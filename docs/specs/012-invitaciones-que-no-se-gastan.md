# Spec 012 · Invitaciones que no se gastan solas

Estado: **aprobada por el titular (29-12-2026)**. Amplía las specs 004 y 008.

## 1. Objetivo
- El enlace de Supabase se gasta con solo abrirlo. WhatsApp lo abre para la vista previa: el 28-12-2026 gastó 4 de 4.
- Ahora el enlace abre una página de Test CAP y se gasta al pulsar un botón.
- El administrador ve quién no ha creado su contraseña ("Pendiente") y puede reenviarle la invitación.

## 2. Datos afectados
| Dato | Escribe | Lee |
|---|---|---|
| `perfiles.alta_completada` (nueva) | solo el disparador `al_crear_clave` de `auth.users` | la persona; quien la gestiona |

## 3. Archivos y funciones
- `app.js`: `leerEnlaceAcceso()`, `montarEnlaceAcceso()`, `pantallaAceptarEnlace()`, `pedirEnlace()`, `filaUsuario()`, `adminUsuarios()`, `traducirError()`, `init()`.
- `supabase/functions/admin-usuarios`: `enlace` (devuelve `token_hash`), `invitar`, `reenviar` (nueva), `marcarAlta()`.
- `styles.css`, `version.json`, `docs/correos/plantillas.md`, `supabase/tests/seguridad_rls.sql`.

## 4. Esquema
Migración 014, con `_down`. Para revertir, primero la app anterior y después la migración.

## 5. Permisos y seguridad
- `alta_completada` no la puede escribir nadie con sesión.
- `reenviar`: el principal, a todos; el secundario, solo a los suyos. El correo destino sale de la base de datos.
- `invitar` rechaza un correo que ya tiene cuenta. Antes, si la cuenta estaba sin confirmar, otro administrador podía
  volver a invitarla y quedársela, también si estaba desactivada o pendiente de revisión.
- Si no se puede apuntar quién invitó, `invitar` y `enlace` dan error en vez de callarlo.
- El código va detrás de `#`: no llega a GitHub Pages ni a las vistas previas. Se borra de la barra al usarlo.
- Si hay otra cuenta abierta en el dispositivo, la página avisa antes de cambiarla.
- Riesgo que sigue igual: quien tenga el enlace entra en esa cuenta. Un uso y caducidad corta.

## 6. Casos límite
- Abrió el enlace y no creó la contraseña: sigue pendiente; "Reenviar" manda el correo de cambio de contraseña.
- Sin conexión al pulsar: el enlace no se pierde, se reintenta.
- Enlace cortado, caducado o usado: aviso claro en la pantalla de acceso.
- App nueva con función antigua, o al revés: se usa el enlace antiguo.

## 7. Criterios de aceptación
1. Enlace por WhatsApp: sale la vista previa y la persona entra (prueba manual).
2. Abrir la página sin pulsar no llama a `/verify`.
3. Un segundo uso muestra un aviso claro.
4. "Pendiente" desaparece al crear la contraseña, no al aceptar la invitación.
5. Un secundario no puede reenviar ni volver a invitar a usuarios ajenos.
6. SQL S84-S90 y las anteriores en verde.

## 8. Orden de puesta en marcha
1. Migración 014. 2. Función `admin-usuarios`. 3. Fusionar (publica la app). 4. Pegar las plantillas 2 y 3 en Supabase.
En otro orden, la lista de usuarios fallaría (3 antes que 1) o los correos llevarían a una página que no existe (4 antes que 3).

## 9. Fuera de alcance
Abrir el enlace en el APK y avisos automáticos a los pendientes.
