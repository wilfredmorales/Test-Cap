# Spec 013 · Incidencias: saber cuándo falla la app o un usuario tiene un problema

Estado: **aprobada por el titular (29-12-2026)**.
Fusionada el 29-12-2026. Migración 015 aplicada, permisos comprobados en Supabase (9 de 9) y aviso real recibido en Telegram.

## 1. Objetivo
- Enterarse al momento de un fallo de la app o de un usuario con problemas, sin que nadie tenga que avisar.
- Cada incidencia lleva un tique con su fecha y hora: `AAAAMMDDHHMM` (hora de España). Si coinciden dos en el mismo minuto, la segunda acaba en `-2`.
- No arregla nada sola: avisa y guarda lo necesario para arreglarlo.

## 2. Datos afectados
| Dato | Escribe | Lee |
|---|---|---|
| `public.incidencias` (nueva) | solo la función `incidencias` (service_role); el principal cambia `estado` | solo el principal, con verificación en dos pasos |
| `privado.incidencias_limite` (nueva) | `registrar_incidencia()` | nadie. Guarda una huella de la IP durante 24 h |

## 3. Archivos y funciones
- `app.js`: sección "incidencias" (`reportar()`, `enviarIncidencia()`, `fetchVigilado()`, `pedirAyuda()`), `errorFatal()`, `marcoAcceso()`, `pantallaLogin()`, `pantallaAceptarEnlace()`, `pantallaPerfil()`, `comprobarRed()`, `init()`, `pestanasAdmin()`, `adminIncidencias()`.
- `supabase/functions/incidencias`, migración 015, `supabase/tests/seguridad_rls.sql`.
- `privacidad.html`, `styles.css`, `version.json`, `.github/workflows/vigilar-app.yml`.

## 4. Esquema
Migración 015, con `_down`. Revertir: primero la app anterior, luego la función, luego la migración.

## 5. Permisos y seguridad
- La función admite peticiones sin sesión: los fallos de entrada e invitación ocurren antes de tenerla.
- Límites: 20 envíos por conexión cada 10 min; 300 al día sin sesión y 1.000 con sesión, por separado. Máximo 15 avisos de Telegram por hora de cada grupo.
- La gravedad la decide el servidor según el tipo, no quien envía.
- A Telegram van el tique, el tipo, la pantalla, la versión y las veces. Nunca correo, nombre ni texto escrito.
- La app y la función quitan correos, enlaces y claves de los mensajes técnicos.
- Se borran a los 90 días sin repetirse, y con la cuenta.

## 6. Cuándo avisa
| Tipo | Ejemplo | Aviso |
|---|---|---|
| `ayuda` | "Tengo un problema" | siempre |
| `arranque`, `preguntas`, `codigo`, `servidor`, `datos` | no abre, no cargan las preguntas, error 5xx | a la primera |
| `login`, `enlace`, `sesion` | clave incorrecta, enlace caducado | 3 veces en 10 min |
| `red` | sin cobertura | nunca; solo queda en el panel |

El mismo fallo no vuelve a avisar hasta pasada 1 h. Si Telegram falla, se reintenta en la siguiente repetición.

## 7. Casos límite
- Sin conexión: se guarda en el dispositivo (máximo 10) y se envía al volver.
- Un fallo en bucle: una sola incidencia con su contador.
- Incidencia resuelta que reaparece: tique nuevo.
- La función no responde: la app sigue igual; un fallo al avisar nunca genera otro.
- App nueva sin la migración aplicada: no se registra nada y la app funciona.

## 8. Criterios de aceptación
1. El tique cumple `AAAAMMDDHHMM` en hora de España y no se repite.
2. Un error grave avisa una vez; repetido en la misma hora, no. Uno leve avisa a la tercera.
3. Anónimo, usuario y administrador secundario no leen ni escriben incidencias (SQL S91-S97).
4. El principal ve la incidencia y la marca como resuelta; no puede cambiar otra cosa.
5. Pasados los límites, se rechaza sin guardar.
6. "Tengo un problema" funciona con y sin sesión y devuelve el tique.
7. Un aviso real llega a Telegram.
8. Con la web o Supabase caídos, la tarea de GitHub falla y manda correo.

## 9. Puesta en marcha
1. Migración 015. 2. Función `incidencias`. 3. Fusionar.

## 10. Fuera de alcance
Arreglo automático, y los fallos del APK antes de cargar la web.
