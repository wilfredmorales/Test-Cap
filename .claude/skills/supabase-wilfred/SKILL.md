---
name: supabase-wilfred
description: Usar en cualquier tarea de Supabase de Wilfred (Finanzas_Wilfred, Test-CAP, bot Test-CAP): tablas, columnas, RLS, funciones, vistas, migraciones, consultas lentas o errores de permisos. Vale en móvil (MCP) y en Codespaces/VS Code (CLI).
---

# Supabase (Wilfred)

Adaptado de las skills oficiales `supabase` y `supabase-postgres-best-practices` (supabase/agent-skills, licencia MIT).

## 0. Detectar el entorno primero

- **Modo móvil:** no hay terminal (app de Claude). Todo por herramientas MCP de Supabase. Ver sección 2A.
- **Modo terminal:** hay shell (GitHub Codespaces, VS Code, Claude Code). Comprobar con `supabase --version`. Ver sección 2B.
- En modo terminal, si existen las skills oficiales (`npx skills add https://github.com/supabase/agent-skills`), seguirlas también: están más al día que esta.

## 1. Principios (ambos modos)

1. **No fiarse de la memoria.** Supabase cambia a menudo. Antes de algo no trivial, consultar docs: `search_docs` (MCP) o la página de docs con `.md` al final. Para cambios de API, `https://supabase.com/changelog.md`.
2. **Verificar siempre.** Tras cada cambio, consulta de prueba. Un arreglo sin verificar no está terminado.
3. **No entrar en bucle.** Si algo falla 2-3 veces: parar, leer el error, revisar logs y docs, cambiar de enfoque.
4. **OK de Wilfred antes de tocar el proyecto remoto** (esquema, políticas, datos). Mostrar SQL y riesgo primero.
5. **Al terminar, pasar los advisors** de seguridad y rendimiento y arreglar lo que salga.

## 2A. Modo móvil (solo MCP)

- No hay entorno local: cada cambio va directo al proyecto real.
- Mirar antes con `list_tables`.
- Pruebas y consultas: `execute_sql`.
- Cambios de esquema aprobados: `apply_migration` (deja historial). Pensar el SQL completo antes: cada llamada crea una entrada.
- Logs: `get_logs` / `query_logs`. Advisors: `get_advisors`.

## 2B. Modo terminal (Codespaces / VS Code)

- Comandos: descubrir con `supabase --help`, `supabase <grupo> --help`. Nunca adivinar flags.
- **Credenciales:** usar un token personal con permisos limitados al proyecto (`SUPABASE_ACCESS_TOKEN` en secretos de Codespaces), no el login completo. Nunca escribir tokens ni contraseñas en el repo.
- **Saber qué flujo usa el repo:**
  - Si existe `supabase/schemas/` (o `schema_paths` en `config.toml`): esquema declarativo. Editar esos archivos y generar la migración; no escribirla a mano.
  - Si no: migraciones imperativas.
- **Migraciones imperativas, con base local** (`supabase start`, necesita Docker; en Codespaces suele estar):
  1. Probar cambios con `supabase db query` (CLI v2.79+) o `execute_sql` contra la base local. **No usar `apply_migration` en local**: graba historial en cada intento y rompe `db diff`/`db pull`.
  2. Pasar `supabase db advisors` (v2.81.3+) o `get_advisors`.
  3. Generar la migración: `supabase db pull <nombre> --local --yes`. Archivos nuevos a mano: `supabase migration new <nombre>`.
  4. Comprobar: `supabase migration list --local`.
  5. Subir a remoto (`supabase db push`) **solo con OK de Wilfred**.
- **Sin base local:** tratar igual que modo móvil (2A).
- Dependencias: fijar versiones de `supabase-js` / `@supabase/ssr` y commitear el lockfile.

## 3. Checklist de seguridad (siempre que toque auth, RLS, vistas, funciones o datos de usuario)

- **RLS activado en todas las tablas de `public`.** Las tablas de esquemas expuestos son accesibles por la API.
- **Tabla nueva sin acceso por API:** puede faltar `GRANT` a `anon`/`authenticated` (distinto de RLS). Si se da acceso público, activar RLS también.
- **`TO authenticated` solo no basta** (fallo IDOR): combinar con propietario.
  ```sql
  create policy "leer propios" on tabla for select
  to authenticated
  using ((select auth.uid()) = user_id);
  ```
- **UPDATE necesita `USING` y `WITH CHECK`** (si no, se puede cambiar el `user_id` de una fila) y una política SELECT (sin ella devuelve 0 filas sin error).
- **No usar `auth.role()`** (obsoleto, falla con usuarios anónimos). Usar `TO authenticated` / `TO anon`.
- **Nunca `user_metadata` para autorizar** (lo edita el usuario). Usar `app_metadata`.
- **Vistas saltan RLS:** crear con `with (security_invoker = true)`.
- **`SECURITY DEFINER` salta RLS.** Nunca para "arreglar" un error de permisos. Si hace falta: esquema privado, `set search_path = ''`, comprobar `auth.uid()` dentro y `revoke execute ... from PUBLIC, anon, authenticated`.
- **Claves:** `service_role`/secret nunca en el cliente (HTML, JS, variables `NEXT_PUBLIC_` o `PUBLIC_` de Astro). En el cliente solo publishable/anon.
- **Storage upsert** necesita INSERT + SELECT + UPDATE.
- **Borrar un usuario no invalida sus tokens.** Cerrar sesiones antes.

## 4. Esquema y rendimiento

- **Tipos:** ids `bigint generated always as identity`; texto `text`; fechas `timestamptz`; **dinero `numeric(10,2)`, nunca float** (crítico en viajes_ingresos y gastos_pagos); booleanos `boolean`; estados con `text` + `check`.
- **Índices en columnas usadas en RLS** y **en toda foreign key** (Postgres no los crea solo).
- **RLS rápido:** `(select auth.uid()) = user_id`, no `auth.uid() = user_id` (se evalúa por fila).
- **Paginación por cursor** (`where id > ultimo_id order by id limit 20`), no `OFFSET` en listas largas.
- **Inserciones en lote** en una sentencia. Evitar N+1 desde la app.
- **Upsert:** `insert ... on conflict ... do update`.
- Identificadores en minúsculas con guion bajo.
- **Consultas lentas:** `explain analyze`; buscar Seq Scan en tablas grandes.

Foreign keys sin índice:
```sql
select conrelid::regclass as tabla, a.attname as columna
from pg_constraint c
join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any(c.conkey)
where c.contype = 'f'
  and not exists (select 1 from pg_index i
    where i.indrelid = c.conrelid and a.attnum = any(i.indkey));
```

## 5. Depuración

Ante un error (HTTP, Postgres, RLS que bloquea, resultado vacío): leer la guía Monitoring and Debugging de docs y los logs **antes** de proponer arreglo. Resultado vacío sin error suele ser RLS o falta de política SELECT.

## 6. Entrega

Respuesta corta: qué se encontró, SQL o comando propuesto, riesgo. No aplicar cambios al proyecto remoto sin OK explícito de Wilfred.
