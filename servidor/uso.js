/*
 * CONTEO DE USO DE RINDE (Cloudflare Workers, programa "rinde-uso", plan gratis). Recibe los resúmenes de uso.js y solo guarda SUMAS.
 * No hay código de persona ni de teléfono, no se guarda la dirección de internet ni la hora, y no hay forma de volver de una suma a alguien.
 *
 * Cómo se cuentan teléfonos distintos sin reconocerlos: cada teléfono dice cuántos días hacía que no usaba esa cosa (h).
 * En un tiempo que empieza el día S, un uso del día D es el primero de ese teléfono si h > D - S. Sumando solo esos, nadie se repite.
 *
 * La página que enseña los números va en otro programa (servidor/numeros.js), porque esa necesita entrada privada y esta no.
 */
import { DurableObject } from "cloudflare:workers";

const PRIMERA = 9999, TOPE_LOTES = 1500, TOPE_FILAS = 40000; // al día: que nadie gaste el plan gratis, que también usa el servidor de avisos
const SIRVEN = {
  p: "hoy futuro calendario fijos metas consejero cubrir prestamo cobro ysi mover respaldo plan debo movs resumen notis cuentas",
  f: "gasto credito ingreso pagodeuda traspaso pagotarjeta otro cuenta tarjeta aporte meta repite fijo deuda respaldo notis",
  a: "gasto ingreso pagodeuda emergencia meta fijo plandeuda cuenta tarjeta aporte", s: "gasto ingreso pagodeuda emergencia meta fijo plandeuda cuenta tarjeta aporte"
};
const BUENAS = new Set(Object.entries(SIRVEN).flatMap(([t, l]) => l.split(" ").map(x => `${t}:${x}`)).concat("alta b0 b1 b2 b3 b4 b5 br q1 q7 q30 q90".split(" ")));
const ERROR = /^e:\d{1,4}:(iphone|android|otro):([a-z-]{1,24}\.js-\d{1,5}-[A-Za-z]{1,30}|notis-(servidor|telefono))$/;
const num = d => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d); return m ? Date.UTC(+m[1], m[2] - 1, +m[3]) / 864e5 : NaN; }, hoy = () => Math.floor(Date.now() / 864e5);
const entero = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
const grupo = t => {
  if (!t || typeof t !== "object") return null;
  if (!["iphone", "android", "otro"].includes(t.tel) || !["claro", "oscuro"].includes(t.col) || !entero(t.ver, 1, 9999) || (t.mon !== undefined && !["DOP", "USD"].includes(t.mon))) return null;
  return [`tel:${t.tel}`, `col:${t.col}`, `ver:${t.ver}`, ...(t.mon ? [`mon:${t.mon}`] : [])];
};
// Revisa el resumen completo antes de sumar nada: si algo no es de lo esperado, no entra
export function revisa(x) {
  if (!x || !/^[0-9a-f]{24}$/.test(x.lote) || !x.dias || typeof x.dias !== "object") return null;
  const ds = Object.entries(x.dias), ya = hoy(); if (!ds.length || ds.length > 9) return null;
  const s = { lote: x.lote, t: [], v: [], u: [] };
  for (const [d, y] of ds) {
    const n = num(d); if (!entero(n, ya - 10, ya + 1) || !y || typeof y.k !== "object" || !y.k) return null;
    if (y.p) {
      const g = grupo(y.p.t); if (!g) return null;
      if (y.p.h !== null) { if (!entero(y.p.h, 1, 400) && y.p.h !== PRIMERA) return null; s.t.push([n, "dia", y.p.h]); }
      g.forEach(k => s.u.push([n, k, 1]));
      if (y.p.a) { const a = grupo(y.p.a), m = num(y.p.ad); if (!a || !entero(m, ya - 5000, ya + 1)) return null; a.forEach(k => s.u.push([m, k, -1])); }
    }
    for (const [k, w] of Object.entries(y.k)) {
      if (!Array.isArray(w) || !entero(w[0], 1, 2000) || !(BUENAS.has(k) || ERROR.test(k))) return null;
      s.v.push([n, k, w[0]]);
      if (w[1] !== null) { if (!entero(w[1], 1, 400) && w[1] !== PRIMERA) return null; s.t.push([n, k, w[1]]); }
    }
  }
  return s.t.length + s.v.length + s.u.length <= 400 ? s : null;
}

export class Cuenta extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql;
    // t: teléfonos (día, qué, hacía cuántos días que no) · v: veces · u: la última vez que se vio cada tipo de teléfono · lotes: para no sumar dos veces
    for (const q of ["t (dia INT, k TEXT, h INT, n INT, PRIMARY KEY (dia, k, h))", "v (dia INT, k TEXT, n INT, PRIMARY KEY (dia, k))", "u (dia INT, k TEXT, n INT, PRIMARY KEY (dia, k))", "lotes (id TEXT PRIMARY KEY, dia INT)", "tope (dia INT PRIMARY KEY, l INT, f INT)"]) this.sql.exec(`CREATE TABLE IF NOT EXISTS ${q} WITHOUT ROWID`);
    this.sql.exec("DELETE FROM lotes WHERE dia < ?", hoy() - 15); this.sql.exec("DELETE FROM tope WHERE dia < ?", hoy() - 15);
  }
  filas(q, ...a) { return this.sql.exec(q, ...a).toArray(); }
  suma(s) {
    return this.ctx.storage.transactionSync(() => {
      if (this.filas("SELECT 1 FROM lotes WHERE id = ?", s.lote).length) return "ya";
      const d = hoy(), n = s.t.length + s.v.length + s.u.length + 2, [x] = this.filas("SELECT l, f FROM tope WHERE dia = ?", d); if (x && (x.l >= TOPE_LOTES || x.f + n > TOPE_FILAS)) return "lleno";
      this.sql.exec("INSERT INTO tope VALUES (?, 1, ?) ON CONFLICT DO UPDATE SET l = l + 1, f = f + excluded.f", d, n);
      this.sql.exec("INSERT INTO lotes VALUES (?, ?)", s.lote, d);
      s.t.forEach(a => this.sql.exec("INSERT INTO t VALUES (?, ?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1", ...a));
      s.v.forEach(a => this.sql.exec("INSERT INTO v VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET n = n + excluded.n", ...a));
      s.u.forEach(a => this.sql.exec("INSERT INTO u VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET n = n + excluded.n", ...a));
      return "ok";
    });
  }
  // Teléfonos distintos por cosa, entre dos días
  distintos(s, e) { return Object.fromEntries(this.filas(`SELECT k, SUM(n) n FROM t WHERE dia >= ? AND dia <= ? AND (h = ${PRIMERA} OR h > dia - ?) GROUP BY k`, s, e, s).map(x => [x.k, x.n])); }
  // Todo lo que enseña la página. Un grupo de menos de 5 teléfonos sale de aquí sin número: la página no lo recibe
  mira(dias, dia) {
    const e = entero(num(dia), hoy() - 1, hoy() + 1) ? num(dia) : hoy(), s = e - dias + 1, MIN = 5, [{ d: desde }] = this.filas("SELECT MIN(dia) d FROM t WHERE k = 'dia'");
    if (desde === null) return { vacio: true };
    const a = this.distintos(s, e), v = Object.fromEntries(this.filas("SELECT k, SUM(n) n FROM v WHERE dia >= ? AND dia <= ? GROUP BY k", s, e).map(x => [x.k, x.n])), T = this.distintos(0, e), V = Object.fromEntries(this.filas("SELECT k, SUM(n) n FROM v GROUP BY k").map(x => [x.k, x.n]));
    const lista = t => Object.keys(a).filter(k => k.startsWith(t)).map(k => a[k] < MIN ? { k: k.slice(2), poco: true } : { k: k.slice(2), t: a[k], n: v[k] || 0 }).sort((x, y) => (y.t || 0) - (x.t || 0));
    const g = {}; this.filas("SELECT k, SUM(n) n FROM u WHERE dia >= ? AND dia <= ? GROUP BY k HAVING SUM(n) > 0", s, e).forEach(x => { const [c, n] = x.k.split(":"); (g[c] = g[c] || []).push([n, x.n]); });
    // si un grupo es chico, tampoco se da el número de los otros: se sacaría restando
    for (const c in g) { const chico = g[c].some(x => x[1] < MIN); g[c] = g[c].sort((x, y) => y[1] - x[1]).map(([n, q]) => chico ? { k: n, poco: q < MIN } : { k: n, t: q }); }
    const alta = n => this.filas("SELECT COALESCE(SUM(n), 0) n FROM t WHERE k = 'alta' AND dia <= ?", e - n)[0].n;
    return {
      dias, hoy: e, desde, total: a.dia || 0, antes: desde <= s - dias ? this.distintos(s - dias, s - 1).dia || 0 : null, nuevos: a.alta || 0,
      porDia: this.filas("SELECT dia, SUM(n) n FROM t WHERE k = 'dia' AND dia >= ? AND dia <= ? GROUP BY dia", s, e),
      quedan: [1, 7, 30, 90].map(n => [n, T["q" + n] || 0, alta(n)]), entrada: [0, 1, 2, 3, 4, 5].map(n => Math.max(0, (T["b" + n] || 0) - (n ? 0 : T.br || 0))),
      pantallas: lista("p:"), funciones: lista("f:"), medias: Object.keys(T).filter(k => k.startsWith("a:")).map(k => T[k] < MIN ? { k: k.slice(2), poco: true } : { k: k.slice(2), a: V[k] || 0, s: Math.min(V[k] || 0, V["s:" + k.slice(2)] || 0) }),
      fallas: this.filas("SELECT k, SUM(n) n FROM v WHERE k LIKE 'e:%' AND dia >= ? AND dia <= ? GROUP BY k ORDER BY n DESC LIMIT 20", s, e).map(x => [x.k.slice(2), x.n]), grupos: g
    };
  }
}

export default {
  async fetch(req, env) {
    const o = req.headers.get("Origin") || "", si = env.ORIGENES.split(",").includes(o);
    const di = (x, status = 200) => new Response(JSON.stringify(x), { status, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": si ? o : "null", Vary: "Origin", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
    if (!si) return di({ error: "origen" }, 403);
    if (req.method !== "POST" || new URL(req.url).pathname !== "/") return di({ error: "ruta" }, 404);
    if (env.LIMITE && !(await env.LIMITE.limit({ key: req.headers.get("CF-Connecting-IP") || "x" })).success) return di({ error: "despacio" }, 429);
    const t = await req.text(); if (t.length > 30000) return di({ error: "grande" }, 413);
    let j; try { j = JSON.parse(t); } catch { return di({ error: "texto" }, 400); }
    const s = revisa(j); if (!s) return di({ error: "datos" }, 400);
    const r = await env.CUENTA.get(env.CUENTA.idFromName("rinde")).suma(s);
    return r === "lleno" ? di({ error: "lleno" }, 429) : di({ ok: true });
  }
};
