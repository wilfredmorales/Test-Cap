# Spec 009 · Actualizaciones con aviso y app solo con internet

Estado: **aprobada por el titular (16-12-2026) e implementada**.

## 1. Objetivo
- Todos (principal, secundarios y usuarios), en web y APK, reciben las versiones nuevas sin descargar nada.
- Aviso "Hay una versión nueva · Actualizar" para quien tenga la app abierta.
- Versión mínima obligatoria (web) y APK mínimo obligatorio (cambios nativos).
- La app funciona **solo con internet**: sin conexión, una capa lo indica y bloquea.
- **No es**: tienda de apps ni actualizaciones nativas automáticas (eso exige Google Play).

## 2. Datos afectados
Ninguna tabla. Archivos: `version.json` (manual), `capacitor.config.json`, `sw.js`, `sin-conexion.html`, `app.js`
(`comprobarVersion()`, `avisoVersion()`, `pintarConexion()`, `buildApk()`, `hayVersionNueva()`, `init()`), `styles.css`, `package.json`, `scripts/version.mjs`.

## 3. Cómo funciona
- APK: `server.url` = la web de GitHub Pages, así el APK siempre carga la última versión publicada. Sin red: `sin-conexion.html`.
- Versión nueva: `ultima` (version.json) > `APP_VERSION` en marcha, y el `app.js` publicado ya trae un número mayor → aviso.
  "Actualizar" baja los archivos saltándose la copia guardada (10 min). Al abrir, al volver a la app y cada 5 min.
  No se usa la huella (ETag): GitHub Pages da huellas distintas para el mismo archivo y el aviso salía sin cambios (28-12-2026).
- Al cambiar la app hay que subir juntos `APP_VERSION` y `ultima`: `scripts/version.mjs` (workflow "Versión de la app") falla si se olvida.
- Obligatoria web: `APP_VERSION` (app.js) < `minima` (version.json) → aviso que no se cierra.
- APK mínimo: versionCode instalado (plugin `@capacitor/app`) < `apk_minimo` → aviso con "Descargar".
- Red: no basta `navigator.onLine` (en el APK sin permiso de red dice siempre que sí). `comprobarRed()` pide `version.json`
  a la web al abrir, al volver a la app y cada 15 s con la app a la vista. En el segundo intento vale también que responda Supabase (spec 010). Dos fallos seguidos → capa que bloquea todo, también los test.
  El APK declara `ACCESS_NETWORK_STATE` para enterarse al momento.
- `sw.js` pasa a borrar cachés y darse de baja (adiós modo sin conexión).

## 4. Permisos
Sin cambios. CSP sin cambios (todo es del mismo origen).

## 5. Casos límite
- APK anteriores (≤ 161) llevan los archivos dentro: hay que instalar a mano el primero con esta spec.
- El APK cambia de origen (`apk.wilfredmorales.github.io` → `wilfredmorales.github.io`): **hay que volver a iniciar sesión una vez**.
- Aviso "Actualizar" durante un test: "Más tarde" lo deja seguir; la obligatoria avisa de que se pierde el test en curso.

- Corte durante un test: la capa lo tapa y el test sigue donde estaba al volver la red. El tiempo **no se para**.
- Microcorte (falla una sola petición): no se bloquea.

## 6. Criterios de aceptación
1. Publicar un cambio → quien tiene la app abierta ve el aviso en ≤ 5 min o al volver a ella. (Probado en navegador local.)
2. Modo avión → capa "Sin conexión"; al volver la red, se quita sola. (Falló en el móvil el 22-12-2026: los test seguían. Corregido y
   **superado en el móvil** ese mismo día: sale durante un test, sale al abrir en modo avión y se quita solo.)
3. APK nuevo: abre la web publicada; con un cambio publicado después, lo muestra sin reinstalar. (Visto en el móvil el 22-12-2026 con el
   PR 39; el titular no ha confirmado si reinstaló el APK entre medias.)
4. `apk_minimo` mayor que el instalado → aviso "Descargar" que no se cierra. (Pendiente en móvil.)

## 7. Fuera de alcance
Google Play y sus actualizaciones dentro de la app.
