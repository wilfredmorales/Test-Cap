#!/usr/bin/env python3
"""Ensaya la restauración de una copia de seguridad en una base DESECHABLE (Docker).

Uso:  BACKUP_PASSPHRASE='...' python3 scripts/ensayo-restauracion.py copia-AAAAMMDD-HHMM.tar.gz.gpg

Sigue los pasos 1 a 5 de docs/copias-seguridad.md (si cambian allí, cámbialos aquí) y comprueba que lo
restaurado es idéntico a la copia. Nunca se conecta a Supabase: no recibe ninguna dirección.

El registro de GitHub Actions es PÚBLICO: aquí solo se imprime PASA o FALLA. Ni datos, ni cuántos
usuarios hay, ni mensajes de error de la carga (Postgres incluye en ellos la fila que falla).
"""
import base64, glob, hashlib, hmac, json, os, re, shutil, subprocess, sys, tempfile, time, urllib.request

BASE, AUTH = "ensayo-restauracion-bd", "ensayo-restauracion-auth"
IMG_BASE = os.environ.get("IMG_BASE", "supabase/postgres:17.6.1.176@sha256:6dac0b07d9f629df8ec87c93f481c20bb36698aeca3e27051c69ba4b75242255")
IMG_AUTH = os.environ.get("IMG_AUTH", "supabase/gotrue:v2.200.0@sha256:d802683e59043f37d2e08be01cdbdc496f0003d971b0baff6963060180cc601e")
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SECRETO = os.urandom(24).hex()  # firma los accesos de la base desechable; muere con ella
API = "http://127.0.0.1:9999"
fallos = 0


class Parar(Exception):
    pass


def paso(nombre, ok, pista=""):
    global fallos
    print(f"{'PASA ' if ok else 'FALLA'}  {nombre}{'' if ok or not pista else ' · ' + pista}", flush=True)
    if not ok:
        fallos += 1
    return ok


def exigir(nombre, ok, pista=""):
    if not paso(nombre, ok, pista):
        raise Parar


def orden(*a, **k):
    return subprocess.run(a, capture_output=True, **k)


def psql(*a, entrada=None, usuario="postgres"):
    return orden("docker", "exec", "-i", "-e", "PGTZ=UTC", BASE, "psql", "-h", "/var/run/postgresql", "-U", usuario,
                 "-d", "postgres", "-X", "-q", "-v", "ON_ERROR_STOP=1", *a, input=entrada)


def valor(sql):
    r = psql("-At", "-c", sql)
    return r.stdout.decode().strip() if r.returncode == 0 else None


def codigos(r):
    """Solo los códigos SQLSTATE: el mensaje completo puede llevar datos de usuarios."""
    return "códigos " + (", ".join(sorted(set(re.findall(r"(?:ERROR|FATAL):\s+([0-9A-Z]{5})\b", r.stderr.decode())))) or "sin código")


def esperar(cond, segundos):
    for _ in range(segundos):
        if cond():
            return True
        time.sleep(1)
    return False


def limpiar(tmp=None):
    orden("docker", "rm", "-f", "-v", AUTH, BASE)
    if tmp:
        shutil.rmtree(tmp, ignore_errors=True)


def api(ruta, cuerpo=None, token=None):
    abrir = urllib.request.build_opener(urllib.request.ProxyHandler({})).open
    cab = {"Content-Type": "application/json"}
    if token:
        cab["Authorization"] = "Bearer " + token
    try:
        r = abrir(urllib.request.Request(API + ruta, json.dumps(cuerpo).encode() if cuerpo is not None else None, cab), timeout=20)
        return json.load(r)
    except Exception:
        return None


def token_servidor():
    b = lambda o: base64.urlsafe_b64encode(o).rstrip(b"=")
    t = b(b'{"alg":"HS256","typ":"JWT"}') + b"." + b(json.dumps(
        {"role": "service_role", "aud": "authenticated", "exp": int(time.time()) + 600}).encode())
    return (t + b"." + b(hmac.new(SECRETO.encode(), t, hashlib.sha256).digest())).decode()


def leer_copia(texto):
    """Bloques COPY (tabla, columnas, filas) y contadores (setval) de un volcado de pg_dump."""
    bloques = [(t, c, f.splitlines()) for t, c, f in
               re.findall(r"^COPY (\S+) \((.*?)\) FROM stdin;\n(.*?)^\\\.$", texto, re.S | re.M)]
    return bloques, re.findall(r"setval\('([^']+)', (\d+), (true|false)\)", texto)


def estructura(texto):
    """El volcado sin datos, comentarios ni la clave aleatoria que pg_dump pone en cada archivo."""
    texto = re.sub(r"^COPY .*?^\\\.$", "", texto, flags=re.S | re.M)
    return [l for l in texto.splitlines() if l.strip() and not l.startswith(("--", "\\restrict", "\\unrestrict"))]


def ensayar(archivo, frase, tmp):
    r = orden("gpg", "--batch", "--quiet", "--pinentry-mode", "loopback", "--passphrase-fd", "0", "-o", f"{tmp}/copia.tar.gz",
              "-d", os.path.abspath(archivo), input=frase.encode())
    exigir("1. La frase abre la copia", r.returncode == 0)
    r = orden("tar", "-xzf", f"{tmp}/copia.tar.gz", "-C", tmp)
    leido = {f: open(f"{tmp}/{f}.sql", encoding="utf-8").read() for f in ("cuentas", "datos", "trading") if os.path.exists(f"{tmp}/{f}.sql")}
    exigir("1. La copia trae cuentas y datos", r.returncode == 0 and {"cuentas", "datos"} <= set(leido))
    fecha = re.search(r"^Fecha: ([\dTZ:-]+)$", open(f"{tmp}/LEEME.txt").read(), re.M)
    print("       Fecha de la copia:", fecha.group(1) if fecha else "desconocida")

    limpiar()
    r = orden("docker", "run", "-d", "--name", BASE, "-p", "127.0.0.1:55499:5432", "-e", "POSTGRES_PASSWORD=" + SECRETO,
              "-e", "POSTGRES_HOST=/var/run/postgresql", IMG_BASE)
    sana = lambda: orden("docker", "inspect", "-f", "{{.State.Health.Status}}", BASE).stdout.strip() == b"healthy"
    exigir("2. Base desechable en marcha", r.returncode == 0 and esperar(sana, 120))
    psql("-c", f"alter role supabase_auth_admin password '{SECRETO}'", usuario="supabase_admin")
    entorno = {
        "API_HOST": "127.0.0.1", "API_PORT": "9999", "DB_DRIVER": "postgres", "SITE_URL": "http://localhost",
        "DB_DATABASE_URL": f"postgres://supabase_auth_admin:{SECRETO}@127.0.0.1:55499/postgres",
        "JWT_SECRET": SECRETO, "JWT_AUD": "authenticated", "JWT_DEFAULT_GROUP_NAME": "authenticated",
        "JWT_ADMIN_ROLES": "service_role", "MAILER_AUTOCONFIRM": "true", "EXTERNAL_EMAIL_ENABLED": "true",
    }  # sin SMTP: no puede enviar correos a nadie
    r = orden("docker", "run", "-d", "--name", AUTH, "--network", "host", "-e", "API_EXTERNAL_URL=" + API,
              *[x for k, v in entorno.items() for x in ("-e", f"GOTRUE_{k}={v}")], IMG_AUTH)
    exigir("2. Servicio de cuentas en marcha", r.returncode == 0 and esperar(lambda: api("/health"), 90))
    exigir("2. La base está vacía", valor("select count(*)::text || coalesce(to_regclass('public.perfiles')::text, '') from auth.users") == "0")

    # Los proyectos nuevos de Supabase pueden no dar permisos automáticos: se ensaya el caso peor.
    r = psql("-c", "alter default privileges for role postgres in schema public revoke select,insert,update,delete on tables from anon,authenticated,service_role",
             "-c", "alter default privileges for role postgres in schema public revoke execute on functions from anon,authenticated,service_role,public",
             "-c", "alter default privileges for role postgres in schema public revoke usage,select on sequences from anon,authenticated,service_role")
    for f in sorted(glob.glob(f"{RAIZ}/supabase/migrations/*.sql")):
        if r.returncode == 0 and not f.endswith("_down.sql"):
            ultima = os.path.basename(f)
            r = psql("--single-transaction", "-f", "-", entrada=open(f, "rb").read())
    exigir("3. Migraciones", r.returncode == 0, "se para en " + ultima)
    r = psql("-c", "grant select, insert, update, delete on all tables in schema public to service_role",
             "-c", "grant usage, select on all sequences in schema public to service_role")
    exigir("3. Permisos de las funciones de servidor", r.returncode == 0)

    r = psql("-v", "VERBOSITY=sqlstate", "--single-transaction", "-c", "SET session_replication_role = replica;",
             "-c", "DELETE FROM public.banco_versiones;", "-f", "-", entrada=(leido["cuentas"] + "\n" + leido["datos"]).encode())
    exigir("4. Carga de cuentas y datos", r.returncode == 0, codigos(r))

    if "trading" in leido:
        r = psql("-v", "VERBOSITY=sqlstate", "--single-transaction", "-f", "-", entrada=leido["trading"].encode())
        exigir("4. Carga del bot de trading", r.returncode == 0, codigos(r))
        r = orden("docker", "exec", BASE, "pg_dump", "-h", "/var/run/postgresql", "-U", "postgres", "--schema=trading", "--no-owner", "postgres")
        paso("5. Estructura del bot (tablas, funciones, permisos) idéntica a la copia",
             r.returncode == 0 and estructura(r.stdout.decode()) == estructura(leido["trading"]))
    else:
        print("       Esta copia es anterior al 23-12-2026 y no lleva el bot de trading")

    tablas = set()
    for f in leido:
        bloques, contadores = leer_copia(leido[f])
        for tabla, columnas, filas in bloques:
            tablas.add(tabla)
            r = psql("-c", f"COPY (SELECT {columnas} FROM {tabla}) TO STDOUT")
            paso(f"5. {tabla} idéntica a la copia", r.returncode == 0 and sorted(r.stdout.decode().splitlines()) == sorted(filas))
        for nombre, n, usado in contadores:
            paso(f"5. Contador {nombre}", valor(f"select last_value || ':' || is_called from {nombre}") == f"{n}:{usado}")
    actuales = set((valor("select string_agg(schemaname || '.' || tablename, ',') from pg_tables where schemaname in ('public', 'trading')") or "").split(","))
    paso("5. Están todas las tablas", actuales | {"auth.users", "auth.identities", "auth.mfa_factors"} == tablas)
    paso("5. Cada cuenta tiene su perfil", valor("select count(*) from auth.users u full join public.perfiles p on p.id = u.id where u.id is null or p.id is null") == "0")
    paso("5. Hay un administrador principal", valor("select count(*) > 0 from public.perfiles where principal") == "t")
    paso("5. Hay un banco de preguntas activo", valor("select count(*) from public.banco_completo where activo") == "1")

    if "trading" in leido:
        r = psql("-v", "VERBOSITY=sqlstate", "-c", "select trading.apagar('restauracion')",
                 "-c", "select trading._vault_guardar('trading_cron_secret', encode(extensions.gen_random_bytes(32), 'hex'))")
        paso("5. El bot queda apagado y con clave nueva para sus tareas", r.returncode == 0
             and valor("select not trading_activo and length(trading.secreto_cron()) = 64 from trading.config_riesgo where id = 1") == "t", codigos(r))

    lista = api("/admin/users?per_page=1000", token=token_servidor())
    paso("5. El servicio de cuentas lee las cuentas restauradas",
         bool(lista and lista.get("users")) and str(min(1000, int(valor("select count(*) from auth.users") or 0))) == str(len(lista["users"])))
    prueba = {"email": "ensayo@ensayo.invalid", "password": os.urandom(12).hex() + "Aa1!"}
    alta = api("/signup", {**prueba, "data": {"nombre": "Ensayo"}})
    entra = api("/token?grant_type=password", prueba)
    paso("5. Una cuenta nueva se registra, entra y recibe perfil", bool(alta and entra and entra.get("access_token"))
         and valor("select count(*) from public.perfiles where email = 'ensayo@ensayo.invalid'") == "1")

    r = psql("-v", "VERBOSITY=verbose", "-f", "-", entrada=open(f"{RAIZ}/supabase/tests/seguridad_rls.sql", "rb").read())
    m = re.search(r"RESUMEN: (\d+) PASA, (\d+) FALLA", r.stderr.decode())
    paso("5. Pruebas de seguridad" + (f" ({m.group(1)} PASA, {m.group(2)} FALLA)" if m else ""), bool(m) and m.group(2) == "0",
         "fallan " + ", ".join(re.findall(r"\[FALLA (S\w+)", r.stderr.decode())) if m else
         codigos(r) + ", líneas del bloque " + ", ".join(re.findall(r"(?:inline_code_block|function \S+) line \d+", r.stderr.decode())))


def main():
    frase = os.environ.pop("BACKUP_PASSPHRASE", "")
    if len(sys.argv) != 2 or not frase:
        sys.exit("Uso: BACKUP_PASSPHRASE='...' python3 scripts/ensayo-restauracion.py copia-….tar.gz.gpg")
    tmp = tempfile.mkdtemp(prefix="ensayo-", dir="/dev/shm" if os.path.isdir("/dev/shm") else None)  # en memoria, no en disco
    try:
        ensayar(sys.argv[1], frase, tmp)
    except Parar:
        pass
    except Exception as e:  # sin el mensaje: podría llevar datos
        paso("Error inesperado", False, f"{type(e).__name__}, línea {e.__traceback__.tb_next.tb_lineno if e.__traceback__.tb_next else '?'}")
    finally:
        limpiar(tmp)
    print("\nRESULTADO:", "la copia se restaura bien" if not fallos else f"{fallos} comprobación(es) fallida(s)")
    sys.exit(1 if fallos else 0)


if __name__ == "__main__":
    main()
