// Recibe los fallos de la app y las peticiones de ayuda, los guarda y avisa por Telegram (spec 013).
// Admite peticiones sin sesión (los fallos de entrada ocurren antes de tenerla): por eso lleva límites y
// a Telegram solo van datos que decide el servidor, nunca texto recibido.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const respuesta = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const TIPOS: Record<string, string> = {
  ayuda: "🙋 Un usuario pide ayuda",
  arranque: "🔴 La app no arranca",
  preguntas: "🔴 No cargan las preguntas",
  codigo: "🔴 Error en el código de la app",
  servidor: "🔴 Error del servidor",
  datos: "🔴 La app pide algo que la base de datos rechaza",
  login: "🟠 Fallos al iniciar sesión",
  enlace: "🟠 Enlaces de acceso que no funcionan",
  sesion: "🟠 App abierta sin sesión válida",
  red: "Sin conexión",
};

/** Clave del proyecto que pone Supabase: la nueva (JSON por nombre) o, si aún no existe, la antigua. */
function clave(nuevas: string, antigua: string): string {
  try {
    const k = JSON.parse(Deno.env.get(nuevas) ?? "{}").default;
    if (typeof k === "string" && k) return k;
  } catch { /* variable mal formada: se usa la antigua */ }
  return Deno.env.get(antigua)!;
}

const texto = (v: unknown, max: number) => typeof v === "string" ? v.replaceAll("\u0000", "").trim().slice(0, max) : "";
/** Quita correos, lo que va tras # o ? en los enlaces y las claves largas. */
const limpiar = (s: string) => s
  .replace(/[^\s@<>"']+@[^\s@<>"']+/g, "[correo]")
  .replace(/(https?:\/\/[^\s?#]+)[?#]\S*/g, "$1")
  .replace(/[\w-]{24,}(\.[\w-]+)*/g, "[clave]");

async function huellaIp(req: Request, sal: string) {
  const ip = req.headers.get("cf-connecting-ip") ?? (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${sal}|${ip}`));
  return [...new Uint8Array(b)].slice(0, 12).map((x) => x.toString(16).padStart(2, "0")).join("");
}

/** Devuelve si Telegram lo ha aceptado. Usa el bot "Freno Wilfred" (mismos secretos que el bot de trading). */
async function avisar(mensaje: string): Promise<boolean> {
  const token = Deno.env.get("TELEGRAM_BOT_TOKEN"), chat = Deno.env.get("TELEGRAM_CHAT_ID");
  if (!token || !chat) { console.error("Faltan los secretos de Telegram"); return false; }
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chat, text: mensaje }), signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) console.error("Telegram respondió", r.status);
    return r.ok;
  } catch { console.error("Telegram no responde"); return false; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return respuesta(405, { error: "Método no permitido" });
  try {
    const crudo = await req.text();
    if (crudo.length > 10_000) return respuesta(413, { error: "Demasiado largo" });
    let b: Record<string, unknown>;
    try { b = JSON.parse(crudo); } catch { return respuesta(400, { error: "Petición no válida" }); }
    const tipo = texto(b?.tipo, 20);
    const ayuda = tipo === "ayuda";
    const mensaje = ayuda ? texto(b.mensaje, 1000) : limpiar(texto(b?.mensaje, 1000));
    if (!Object.hasOwn(TIPOS, tipo) || !mensaje) return respuesta(400, { error: "Petición no válida" });

    const secreta = clave("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
    const servicio = createClient(Deno.env.get("SUPABASE_URL")!, secreta, { auth: { persistSession: false, autoRefreshToken: false } });
    const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const yo = jwt.split(".").length === 3 ? (await servicio.auth.getUser(jwt)).data?.user?.id ?? null : null;

    const pantalla = /^[a-z-]{1,40}$/.test(String(b.pantalla)) ? String(b.pantalla) : null;
    const v = Number(b.version);
    const version = Number.isInteger(v) && v > 20260000 && v < 21000000 ? v : null;
    const { data, error } = await servicio.rpc("registrar_incidencia", {
      p_origen: await huellaIp(req, secreta), p_tipo: tipo, p_mensaje: mensaje,
      p_detalle: limpiar(texto(b.detalle, 2000)) || null,
      p_contacto: ayuda ? texto(b.contacto, 200) || null : null,
      p_pantalla: pantalla, p_app_version: version,
      p_dispositivo: texto(req.headers.get("user-agent"), 300) || null, p_user: yo,
    });
    if (error) throw error;
    if (!data.aceptada) return respuesta(429, { error: "Demasiados avisos seguidos. Inténtalo más tarde." });

    if (data.avisar) {
      const ok = await avisar([
        `[Test-Cap] ${TIPOS[tipo]}`, `Incidencia ${data.ticket}`,
        `Pantalla: ${pantalla ?? "—"} · versión ${version ?? "—"} · ${yo ? "con sesión" : "sin sesión"}`,
        data.veces > 1 ? `Veces: ${data.veces}` : "",
        `Para arreglarlo, dile a Claude: arregla la incidencia ${data.ticket}`,
      ].filter(Boolean).join("\n"));
      // Si no ha salido, la próxima repetición lo vuelve a intentar.
      if (!ok) await servicio.from("incidencias").update({ avisada: null }).eq("ticket", data.ticket);
    }
    if (data.tope) await avisar("[Test-Cap] ⚠️ Tope diario de incidencias alcanzado: hasta mañana no se guardan más de ese grupo. Revisa el panel.");
    return respuesta(200, { ticket: data.ticket });
  } catch (e) {
    const ref = crypto.randomUUID().slice(0, 8);
    console.error(`[${ref}]`, e);
    return respuesta(500, { error: `Error interno (ref. ${ref}).` });
  }
});
