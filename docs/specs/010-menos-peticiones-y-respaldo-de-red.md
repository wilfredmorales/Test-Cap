# Spec 010 · Menos peticiones por usuario y respaldo de red

Estado: **aprobada por el titular (25-12-2026), implementada**. Migración 012 aplicada en producción el 25-12-2026; pruebas SQL en local: 79 PASA, 0 FALLA.

## 1. Objetivo
- Que cada app abierta gaste menos Supabase: 1 petición cada 5 min y solo con la app a la vista (antes 3 cada 2 min, también en
  segundo plano).
- Que una caída de GitHub Pages no bloquee con "Sin conexión" a quien ya tiene la app abierta.
- **No es**: una prueba de carga ni un cambio de alojamiento.

## 2. Datos afectados
Solo lectura: `perfiles.activo` (la fila propia, con RLS) y `auth.sessions` (a través de `mi_sesion_vigente()`). Sin tablas nuevas.

## 3. Archivos y funciones
- `app.js`: `comprobarCuentaViva()`, `motivoDeSalida()`, `motivoDeSalidaAnterior()`, `responde()`, `respondeAlguien()`, `comprobarRed()`.
- `supabase/migrations/…012_mi_estado.sql` (y `_down`), `supabase/tests/seguridad_rls.sql` (S73-S78).

## 4. Cambios de esquema
`public.mi_estado()` → `{"cuenta": "activa" | "desactivada" | "eliminada", "sesion": true | false}`. Se revierte con su `_down`.
La app funciona con y sin la migración: si la función no existe, usa las 3 peticiones de antes. El orden de publicación da igual.

## 5. Permisos
`security invoker`: no salta RLS. Solo `authenticated`; `anon` no puede ejecutarla. No recibe parámetros: cada uno solo ve lo suyo.

## 6. Casos límite
- Error del servidor o de red: no se expulsa a nadie.
- Token rechazado (401/403): se confirma por el camino anterior (`getUser`) antes de expulsar.
- App en segundo plano: no pregunta; lo hace al volver a la vista.
- GitHub caído: se pregunta a Supabase (`/auth/v1/health`, sin clave: la puerta de entrada responde 401 sin tocar la base de datos).
  Cualquier respuesta significa que hay red.
- GitHub y Supabase caídos a la vez: sale "Sin conexión".
- GitHub caído y app cerrada: no se puede abrir, porque sus archivos están allí. Esto no lo arregla.

## 7. Criterios de aceptación
1. App abierta y visible: 1 petición de cuenta cada 5 min; oculta: ninguna.
2. Sesión abierta en otro dispositivo, cuenta desactivada o eliminada → sale con su aviso en ≤ 5 min con la app a la vista, o al volver a ella
   (sustituye a los 2 min de las specs 007 y 008).
3. Sin la migración 012, todo lo anterior sigue funcionando.
4. GitHub sin responder y Supabase sí → no se bloquea. Ninguno responde → se bloquea y se quita solo al volver.
5. SQL S73-S78: estado correcto en cada caso y `anon` sin acceso.

## 8. Fuera de alcance
Cambiar de alojamiento, plan Pro, prueba de carga.
