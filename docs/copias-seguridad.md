# Copias de seguridad

El plan gratuito de Supabase **no guarda copias que puedas restaurar**. Esta copia la hace GitHub:
workflow `.github/workflows/copia-seguridad.yml`, todos los domingos y cuando lo lances a mano.

## Qué guarda

Un archivo `copia-AAAAMMDD-HHMM.tar.gz.gpg`, **cifrado con AES-256**, con:

| Archivo | Contenido |
|---|---|
| `estructura.sql` | Tablas, funciones y políticas de `public` y `privado` (referencia) |
| `datos.sql` | Todas las tablas de `public`: perfiles, resultados, compras (accesos), banco de preguntas (completo y muestra) y su historial |
| `cuentas.sql` | Cuentas de acceso: correos, contraseñas **cifradas** y verificación en dos pasos |
| `LEEME.txt` | Fecha, commit del repositorio y tamaño |

Desde el 23-12-2026 guarda también el bot de trading, que vive en el mismo proyecto de Supabase:

| Archivo | Contenido |
|---|---|
| `trading.sql` | Esquema `trading` entero: tablas, funciones, permisos y datos |
| `trading_tareas.sql` | Sus tareas programadas (referencia: llevan la dirección del proyecto antiguo) |

**No guarda** las claves del bot (Vault y secretos de las funciones): se crean de nuevo al restaurar.

Se guarda 90 días en **Actions → Copia de seguridad → (ejecución) → Artifacts**.
El repositorio es público: cualquiera con cuenta de GitHub puede descargar el archivo, pero
**sin la frase no se puede abrir**. Por eso la frase es lo que hay que proteger.

El banco de preguntas **solo está en la base de datos y en esta copia**: desde la migración 009 ya no
está en el repositorio (`data/` y `fuentes/` se borraron).

## Puesta en marcha (una vez)

Dos secretos en GitHub: **repositorio → Settings → Secrets and variables → Actions → New repository secret**.

1. **`SUPABASE_DB_URL`**
   - Supabase → botón **Connect** (arriba) → pestaña de cadena de conexión → **Session pooler**.
   - Copia la que empieza por `postgresql://postgres.bzalfptgfqsoalqgsklr:[YOUR-PASSWORD]@...:5432/postgres`.
   - Cambia `[YOUR-PASSWORD]` por la contraseña de la base de datos (sin corchetes).
   - ¿No la sabes? Supabase → Project Settings → Database → **Reset database password**.
     Cambiarla **no afecta a la app** (la app no la usa). Elige una solo con letras y números:
     los símbolos (`@ : / ? #`) rompen la dirección.
   - Usa *Session pooler*, no *Direct connection*: la directa no funciona desde GitHub (IPv6).
2. **`BACKUP_PASSPHRASE`**: una frase larga (mínimo 20 caracteres), p. ej. cinco palabras al azar.
   **Apúntala fuera del móvil** (papel o gestor de contraseñas). Si la pierdes, las copias no sirven.

Después: **Actions → Copia de seguridad → Run workflow**. Debe acabar en verde y dejar un artefacto.
Si alguna semana falla, GitHub te manda un correo.

## Restaurar (si se pierde la base)

Restaura siempre en un **proyecto de Supabase nuevo y vacío**, no encima del actual: las migraciones
fallan si las tablas ya existen, y así no se pisa nada que aún se pueda salvar.

Necesitas un ordenador (o Termux) con `git`, `gpg` y `psql` 17, y el proyecto nuevo en Postgres 17.
Todos los pasos se hacen en la **misma terminal** (bash), dentro de la carpeta del repositorio.

### 1. Descifrar la copia

Descarga el artefacto y descomprime el `.zip` que da GitHub. Cambia el nombre por el de tu copia; pide la frase:

```sh
mkdir -m 700 ../copia
gpg -d ../copia-AAAAMMDD-HHMM.tar.gz.gpg | tar -xzf - -C ../copia
cat ../copia/LEEME.txt
```

### 2. Conectar con el proyecto NUEVO

La cadena se saca igual que en la puesta en marcha (Connect → Session pooler), pero **del proyecto nuevo**.
Comprueba que no contiene `bzalfptgfqsoalqgsklr`, que es el de producción.

```sh
export DESTINO_URL='postgresql://postgres.PROYECTO_NUEVO:CONTRASEÑA@...:5432/postgres'
psql "$DESTINO_URL" -c "select count(*) as cuentas, to_regclass('public.perfiles') as perfiles from auth.users"
```

Debe salir `0` cuentas y `perfiles` vacío. Si no, **para**: no es un proyecto vacío.

### 3. Crear tablas, funciones y políticas

Aplica **todas** las migraciones en orden, sin las `_down` (hoy, de la 001 a la 011). Se para en la primera que falle:

```sh
for f in $(ls supabase/migrations/*.sql | grep -v '_down\.sql$'); do
  echo "$f"
  psql "$DESTINO_URL" -q -v ON_ERROR_STOP=1 --single-transaction -f "$f" || break
done
```

Después, da permiso a las funciones de servidor. Los proyectos nuevos de Supabase pueden no darlo solos, y
sin él el panel de administración y "Eliminar mi cuenta" fallan:

```sh
psql "$DESTINO_URL" -v ON_ERROR_STOP=1 \
  -c "grant select, insert, update, delete on all tables in schema public to service_role;" \
  -c "grant usage, select on all sequences in schema public to service_role;"
```

### 4. Cargar los datos

```sh
psql "$DESTINO_URL" -v ON_ERROR_STOP=1 --single-transaction \
  -c "SET session_replication_role = replica;" \
  -c "DELETE FROM public.banco_versiones;" \
  -f ../copia/cuentas.sql -f ../copia/datos.sql
```

- `replica` apaga los disparadores: si no, cada cuenta crearía un perfil duplicado y fallaría la carga.
- El `DELETE` quita la fila inicial que mete la migración 004, que también viene en la copia y chocaría.
- Va todo en una transacción: si algo falla, no se guarda nada y se puede repetir.

#### Bot de trading (si la copia trae `trading.sql`)

```sh
psql "$DESTINO_URL" -v ON_ERROR_STOP=1 --single-transaction -f ../copia/trading.sql
psql "$DESTINO_URL" -v ON_ERROR_STOP=1 -c "select trading.apagar('restauracion')" \
  -c "select trading._vault_guardar('trading_cron_secret', encode(extensions.gen_random_bytes(32), 'hex'))"
```

Así queda **apagado** y con una clave nueva para sus tareas. Para volver a usarlo, y en este orden:

1. Despliega las funciones `trading-*` desde el repositorio del bot y pon sus secretos (Telegram, cTrader y calendario).
2. Activa las extensiones `pg_cron` y `pg_net`. En `trading_tareas.sql`, cambia `bzalfptgfqsoalqgsklr` por el proyecto
   nuevo y ejecútalo. Si no lo cambias, las tareas llamarán al proyecto antiguo.
3. Abre en el navegador la dirección de `trading-telegram` del proyecto nuevo, para que Telegram le envíe los mensajes.
4. En Telegram: `/conectar` (cuenta demo), `/clave_tv nueva` y cambia la clave y la dirección en las alertas de TradingView.
5. Revisa las posiciones abiertas en cTrader antes de encenderlo con `/start`.

### 5. Comprobar

```sh
psql "$DESTINO_URL" -c "
select (select count(*) from auth.users)                      as cuentas,
       (select count(*) from public.perfiles)                 as perfiles,
       (select count(*) from public.perfiles where principal) as principales,
       (select count(*) from public.resultados)               as resultados,
       (select count(*) from public.compras)                  as compras,
       (select version from public.banco_completo where activo) as banco_activo"
```

`cuentas` y `perfiles` deben coincidir, `principales` debe ser al menos 1 y `banco_activo` no puede estar vacío.
Pasa también las pruebas de seguridad. Acaban **siempre en `ERROR`** a propósito, para no dejar datos; lo que
importa es que diga `0 FALLA`:

```sh
psql "$DESTINO_URL" -f supabase/tests/seguridad_rls.sql
```

### 6. Conectar la app al proyecto nuevo

> Los proyectos nuevos ya no traen las claves antiguas `anon` y `service_role`. La app y las funciones usan las
> nuevas; comprueba en Settings → API Keys que existen una *publishable* y una *secret* llamadas `default`.

1. Cambia la dirección y la clave pública (`sb_publishable_…`): `SUPABASE_URL` y `SUPABASE_ANON` en `app.js`, la dirección en la
   línea `Content-Security-Policy` de `index.html` y la de `.github/workflows/mantener-activo.yml`.
2. Despliega `admin-usuarios` y `mi-cuenta` de `supabase/functions/`. No necesitan secretos propios: las
   variables `SUPABASE_…` las pone Supabase. `publicar-banco` está retirada y no hace falta.
3. Repite los ajustes de Auth: SMTP de Gmail, plantillas (`docs/correos/plantillas.md`), direcciones de
   redirección, verificación en dos pasos (TOTP) y, **lo último**, el captcha (`docs/specs/005-captcha.md`).
4. Cambia el secreto `SUPABASE_DB_URL` de GitHub por la cadena nueva; si no, la copia semanal seguirá
   apuntando al proyecto perdido.
5. Publica la web. Los APK instalados cargan la web publicada, así que no hay que reinstalarlos (salvo los
   anteriores al 162, que llevan los archivos dentro).
6. Entra con tu cuenta de administrador (contraseña de siempre y código de dos pasos).

Al terminar, borra la copia descifrada, que lleva los correos y contraseñas cifradas: `rm -r ../copia`.

### Ensayos

**Ensayo automático**: **Actions → Ensayo de restauración → Run workflow**. Abre la última copia, repite los pasos
1 a 5 en una base desechable dentro de GitHub, bot de trading incluido, y compara cada tabla con la copia. No toca Supabase y su registro solo
dice PASA o FALLA. Lo hace `scripts/ensayo-restauracion.py`: si cambias un paso de esta guía, cámbialo también ahí.

| Fecha | Dónde | Resultado |
|---|---|---|
| 22-12-2026 | Base local desechable (imagen oficial de Supabase, Postgres 17.6) con datos inventados | Pasos 1 a 5 correctos: 9 tablas idénticas al original, pruebas de seguridad 73 PASA y 0 FALLA, inicio de sesión con la contraseña de antes y con código de dos pasos |
| 22-12-2026 | Ensayo automático en GitHub con la copia real del 20-12-2026 (sin el bot de trading) | Pasos 1 a 5 correctos: todas las tablas idénticas, 73 PASA y 0 FALLA |
| 22-12-2026 | Ensayo automático en GitHub con una copia real de ese día, con el bot de trading | Igual de bien: también las 18 tablas del bot, sus funciones y sus permisos |

**Falta por probar**: un proyecto de Supabase de verdad, el paso 6 y volver a poner en marcha el bot. Repite el ensayo
cuando cambie una migración o el workflow de la copia.

## Límites

- Se pierde como mucho una semana de datos (resultados de tests y cuentas nuevas).
- Las sesiones abiertas no se copian: tras restaurar, todos vuelven a iniciar sesión.
- Si necesitas más (copia diaria, restaurar a un minuto concreto): plan Pro de Supabase.
