/*
 * PÁGINA PRIVADA CON LOS NÚMEROS DE RINDE (Cloudflare Workers, programa "rinde-numeros").
 * La entrada la cuida Cloudflare Access. Este programa lo comprueba otra vez y solo deja pasar el correo de DUENO,
 * que está en la configuración del programa en Cloudflare, nunca aquí. Si falta cualquiera de las dos cosas, no enseña nada.
 */
import PAGINA from "./numeros.html";
const SEG = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer", "X-Frame-Options": "DENY" };
export async function pasa(env, ctx) {
  if (!env.DUENO || !ctx.access) return false;
  try { const i = await ctx.access.getIdentity(); return !!i && typeof i.email === "string" && i.email.trim().toLowerCase() === env.DUENO.trim().toLowerCase(); } catch { return false; }
}
export default {
  async fetch(req, env, ctx) {
    if (!(await pasa(env, ctx))) return new Response("Esta página es privada.", { status: 403, headers: { ...SEG, "Content-Type": "text/plain; charset=utf-8" } });
    const u = new URL(req.url); if (req.method !== "GET") return new Response("", { status: 405, headers: SEG });
    if (u.pathname === "/datos") {
      const d = [7, 30, 90].includes(Number(u.searchParams.get("dias"))) ? Number(u.searchParams.get("dias")) : 7;
      return Response.json(await env.CUENTA.get(env.CUENTA.idFromName("rinde")).mira(d, u.searchParams.get("hoy") || ""), { headers: SEG });
    }
    if (u.pathname !== "/") return new Response("No existe.", { status: 404, headers: SEG });
    return new Response(PAGINA, { headers: { ...SEG, "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" } });
  }
};
