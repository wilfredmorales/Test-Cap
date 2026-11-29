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
| OK | El APK solo contiene la clave anon de Supabase; no hay `service_role` ni otros secretos | Correcto |
| OK | CSP estricta en `index.html` y captcha Turnstile | Correcto |
| OK | Con la clave anon y sin sesión, las tablas `perfiles`, `compras`, `resultados`, `banco_completo` y `banco_versiones` devuelven acceso denegado (42501) | Correcto |
| OK | Las RPC devuelven acceso denegado a anon | Correcto |
| OK (falso positivo) | Supabase avisa de que `cerrar_dispositivos_de`, `dispositivos_de`, `mi_sesion_vigente`, `resumen_admins` y `revisar_alta` son SECURITY DEFINER, pero todas comprueban el rol dentro (`es_admin`, `es_principal`, `administra`) | No tocar |
| Baja | Hay un `innerHTML` en `app.js`, pero solo pinta SVG propios, nunca datos del usuario | Vigilar: no usarlo nunca con datos del usuario |
| Baja | La protección contra contraseñas filtradas de Supabase Auth está apagada | Activarla al pasar al plan Pro |

## Pendiente
- [ ] Activar la protección contra contraseñas filtradas (plan Pro)
- [ ] Auditar la web de Netlify por dentro si deja de tener login

## Historial
- Auditoría completa del 25-11-2026: `docs/seguridad/auditoria-2026-11-25.md`
- Pruebas manuales: `docs/seguridad/pruebas-manuales.md`

## Vigilancia
- Auditoría semanal: los lunes a las 7:43
- Vigilancia diaria: a las 21:13
- Informes y alertas: testcap.app.sup@gmail.com
