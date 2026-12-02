# Test CAP · contexto para Claude

Léelo al empezar. Sustituye a repasar conversaciones antiguas: si algo no está aquí, pregunta o mira `docs/`.

## Qué es
App de tests del examen CAP (mercancías y viajeros). JS sin framework (`index.html`, `app.js`, `styles.css`, `sw.js`),
web en GitHub Pages desde `main` y APK Android (Capacitor 8) compilado por GitHub Actions (`dist/test-cap.apk`, `.aab`).
Supabase (proyecto `bzalfptgfqsoalqgsklr`): Auth, Postgres con RLS, funciones `admin-usuarios`, `mi-cuenta`,
`publicar-banco` (retirada, 410). Captcha: Cloudflare Turnstile.

## Estado actual (actualízalo al terminar cada tarea)
- Ver `docs/ESTADO.md`: hecho, pendiente y próximos pasos.
- Specs en `docs/specs/` (001–008). Las 006 (acceso sin cobro), 007 (1 dispositivo) y 008 (admins con equipo,
  altas solo por invitación) están implementadas.

## Reglas de trabajo
- Rama de trabajo: `claude/testcat-repo-review-540xv2`. A `main` solo por PR que fusiona el titular.
- Funcionalidad que toque datos, permisos o dinero: spec en `docs/specs/` y aprobación antes de programar.
- Migraciones en `supabase/migrations/` con su `_down`. Se aplican a producción: deben ser compatibles con la app publicada.
- Tras cambiar el esquema: `supabase/tests/seguridad_rls.sql` (debe dar "0 FALLA") y `get_advisors`.
- El APK solo se guarda en `main` (evita conflictos binarios en los PR).
- Nunca escribir correos de personas en archivos; identificar cuentas por su id.

## Para gastar menos límite
- Una sesión por tema. Al terminar: actualizar `docs/ESTADO.md`, commit, y empezar la siguiente sesión nueva.
- "Revisa los registros" / "ya está, revisa": usar el agente `revisor-registros` (modelo ligero, informe corto).
  No volcar registros completos en la conversación principal.
- Consultas de registros: pedir solo las columnas y eventos necesarios (ver el agente) y con `limit`.
- No leer capturas de pantalla salvo que haga falta; describir con texto lo comprobado por Playwright.
