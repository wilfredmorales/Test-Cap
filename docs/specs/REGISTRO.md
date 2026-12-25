# Registro de specs

| Spec | Fusionada | Tiempo de la spec | Archivos | Bugs (30 días) | Última revisión |
|---|---|---|---|---|---|
| [009](009-actualizaciones-y-solo-internet.md) | 16-12-2026 | — | `app.js`, `version.json`, `capacitor.config.json`, `sw.js`, `sin-conexion.html`, `apk-android.yml` | Sin red, el APK no bloqueaba los test (22-12-2026) [Seguro]: `fix(spec-009)`, PR 39. Con la versión anterior aún guardada (10 min) no salía el aviso de versión nueva y "Actualizar" volvía a cargarla (22-12-2026) [Seguro]: `fix(spec-009)` | 22-12-2026 |
| [010](010-menos-peticiones-y-respaldo-de-red.md) | 25-12-2026 | — | `app.js`, `supabase/migrations/20261225170000_012_mi_estado.sql`, `supabase/tests/seguridad_rls.sql` | Ninguno. Pendiente probar en el móvil | 25-12-2026 |
