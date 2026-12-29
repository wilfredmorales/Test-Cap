# Spec 011 · Conectados por actividad real

Estado: **aprobada por el titular (29-12-2026)**. Corrige el criterio 4 de la spec 008.

## Problema
- "Conectados" miraba la renovación de la sesión (más o menos cada hora): quien llevaba más de 15 min usando la app salía desconectado.
- En Usuarios, el principal no veía cuántos usuarios directos tiene ni si estaban conectados: solo contaban los de los secundarios.
- Se notó con un usuario de iPhone, pero pasa en cualquier dispositivo.

## Cambio
- Migración 013 (con `_down`): `mi_estado()` apunta `perfiles.ultimo_acceso` (máximo una escritura cada 4 min, solo con sesión vigente
  y cuenta activa). `resumen_admins()` cuenta como conectado a quien tiene sesión abierta y actividad en los últimos 15 min.
- `app.js`: `listaAdmins()` suma los directos al total y los muestra en su botón; `filaUsuario()` dice "conectado ahora".
- Sin peticiones nuevas. El recuento mejora también con versiones anteriores de la app.

## Permisos
`mi_estado()` sigue siendo `security invoker`: cada uno solo toca su fila. `resumen_admins()`, solo el principal con dos pasos.

## Límites
- Quien cierra la app sigue saliendo conectado hasta 15 min.
- Con la app en segundo plano no se apunta actividad.

## Criterios de aceptación
SQL S79-S83 y las anteriores en verde.
