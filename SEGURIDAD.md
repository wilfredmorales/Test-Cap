# SEGURIDAD – Test-Cap

Estado de seguridad de la app. Lo lee y actualiza la skill `laboratorio-movil` en cada auditoría.

**Última auditoría:** 29-11-2026
**Veredicto:** se puede publicar. No hay nada Crítico ni Alto.

## Alcance
- Supabase: proyecto **Test-CAP**
- APK: `dist/test-cap.apk` (Capacitor; la web está en `assets/public`)
- Web en Netlify protegida con login (responde 401)

## Resultado

| Gravedad | Hallazgo | Estado |
|---|---|---|
| OK | El APK solo contiene la clave pública de Supabase; no hay `service_role` ni otros secretos | Correcto |
| OK | CSP estricta en `index.html` y captcha Turnstile | Correcto |
| OK | Con la clave anon y sin sesión, las tablas `perfiles`, `compras`, `resultados`, `banco_completo` y `banco_versiones` devuelven acceso denegado (42501) | Correcto |
| OK | Las RPC devuelven acceso denegado a anon | Correcto |
| OK (falso positivo) | Supabase avisa de que `cerrar_dispositivos_de`, `dispositivos_de`, `mi_sesion_vigente`, `resumen_admins` y `revisar_alta` son SECURITY DEFINER, pero todas comprueban el rol dentro (`es_admin`, `es_principal`, `administra`) | No tocar |
| Baja | Hay un `innerHTML` en `app.js`, pero solo pinta SVG propios, nunca datos del usuario | Vigilar: no usarlo nunca con datos del usuario |
| Corregido 15-12 | Cerrar sesión sin conexión dejaba la sesión guardada en el móvil (supabase-js devuelve error sin borrarla); al recargar, el usuario seguía dentro | `salirDeSupabase()` borra la copia local si el servidor no responde |
| Corregido 15-12 | Un admin que cerraba sesión dejaba vivas sus otras sesiones (los admin no tienen límite de dispositivos) | El admin cierra con `scope: 'global'`. Sin conexión solo se borra la local |
| Baja | La protección contra contraseñas filtradas de Supabase Auth está apagada | Activarla al pasar al plan Pro |

## Pendiente
- [x] Claves antiguas `anon`/`service_role` desactivadas en Supabase (22-12-2026). La app, `admin-usuarios` y `mi-cuenta` usan las nuevas; las funciones `trading-*` no usaban ninguna. Los APK anteriores a la compilación 162 dejan de funcionar
- [ ] Activar la protección contra contraseñas filtradas (plan Pro)
- [ ] Auditar la web de Netlify por dentro si deja de tener login
- [x] Probado en el móvil (22-12-2026): cerrar sesión como admin revoca todas sus sesiones y vuelve a pedir login. Sin conexión ya no se puede pulsar: el aviso "Sin conexión" tapa toda la app

## Historial
- Auditoría completa del 25-11-2026: `docs/seguridad/auditoria-2026-11-25.md`
- Pruebas manuales: `docs/seguridad/pruebas-manuales.md`

## Vigilancia
- Auditoría semanal: los lunes a las 7:43
- Vigilancia diaria: a las 21:13
- Informes y alertas: testcap.app.sup@gmail.com
