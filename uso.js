/*
 * USO: cuenta qué se usa de la app y manda el resumen al salir. Solo después de aceptar los términos.
 *
 * Es anónimo de verdad: no hay código de persona ni de teléfono. Para saber cuántos teléfonos distintos hay sin reconocer a nadie,
 * es el teléfono el que dice "hace 3 días que no usaba esto": con eso el servidor cuenta sin repetir (ver servidor/uso.js).
 * NUNCA mandes montos, nombres, notas ni nada que la persona escriba. Los nombres de aquí son fijos y el servidor rechaza los demás:
 * si agregas uno, ponlo también en SIRVEN (servidor/uso.js) y con su nombre en servidor/numeros.html.
 * Si algo falla aquí, la app sigue igual: todo va dentro de "sin".
 */
const Uso = {
  SERVIDOR: "https://rinde-uso.bysleyer.workers.dev/", SITIO: "bysleyer.github.io", // desde otra dirección (pruebas) no se manda nada
  PRIMERA: 9999, DIAS: 8, // PRIMERA: nunca lo había usado. DIAS: lo que no se pudo mandar en este tiempo se borra
  PANTALLAS: { inicio: "hoy", futuro: "futuro", calendario: "calendario", pagosfijos: "fijos", planeados: "metas", meta: "metas", cuando: "metas", consejero: "consejero", cubrir: "cubrir", prestamo: "prestamo", datosfijos: "cobro",
    alcanza: "ysi", escenarios: "ysi", ysg: "ysi", mover: "mover", respaldo: "respaldo", plan: "plan", deudas: "debo", movimientos: "movs", resumen: "resumen", mes: "resumen", avisosfono: "notis" },
  VENTANAS: { gasto: "gasto", ingreso: "ingreso", pagoDeuda: "pagodeuda", colchon: "emergencia", planeado: "meta", pagoFijo: "fijo", planDeuda: "plandeuda" },
  // Guardar una de estas claves es guardar algo de la persona (y no un ajuste de la app)
  SUYAS: ["movimientos", "planeados", "planesDeuda", "deudasPropias", "pagosPropios", "recibos", "plan", "cuentas", "datos", "cambiosDatos", "jornadas", "acuerdos", "pagosMovidos", "diasLibres", "dineroInicial"],
  _guardo: 0, _pant: "", _abierta: null,

  sin(f) { try { return f(); } catch (e) { return undefined; } },
  num(d) { const [a, m, x] = d.split("-").map(Number); return Date.UTC(a, m - 1, x) / 864e5; },
  leer() { const u = Almacen.leerMapa("uso"); return { visto: {}, pend: {}, ...u }; },
  poner(u) { return Almacen.guardarUso(u); },

  // Se cuenta desde que se usa de verdad: no mientras alguien mira cómo instalarla en Safari (al abrir el ícono contaría dos veces)
  vale() {
    if (!Terminos.acepto()) return false; if (!Entrada.movil()) return true;
    const b = Datos.actual ? null : Almacen.leer("entrada");
    return Datos.actual ? Datos.origen === "propios" : !!b && b.paso > 0;
  },
  suyos() { return !!Datos.actual && Datos.origen === "propios"; }, // con datos inventados no se cuenta qué hace

  aqui() {
    const n = navigator.userAgent, b = Datos.base && Datos.base.moneda;
    return { tel: /iPhone|iPod/.test(n) ? "iphone" : /Android/.test(n) ? "android" : "otro", ver: VERSION_APP.numero, col: document.documentElement.classList.contains("claro") ? "claro" : "oscuro", ...(b === "DOP" || b === "USD" ? { mon: b } : {}) };
  },
  dia(u, h = hoy()) { return u.pend[h] || (u.pend[h] = { k: {} }); },
  hueco(u, k, h) { const a = u.visto[k]; if (a === h) return null; u.visto[k] = h; return a ? Math.min(400, Math.max(1, this.num(h) - this.num(a))) : this.PRIMERA; },

  suma(k) { return this.sin(() => {
    if (!this.vale()) return; const u = this.leer(), h = hoy(), d = this.dia(u, h), x = d.k[k] || (d.k[k] = [0, null]), g = this.hueco(u, k, h);
    x[0]++; if (g !== null) x[1] = g; this.poner(u);
  }); },
  una(k) { return this.sin(() => { if (this.vale() && Terminos.leer().nuevo && !this.leer().visto[k]) this.suma(k); }); }, // una sola vez en la vida de este teléfono
  falla(que) { return this.sin(() => {
    if (!this.vale()) return; const u = this.leer(), d = this.dia(u), a = this.aqui(), k = `e:${a.ver}:${a.tel}:${que}`;
    if (!d.k[k] && Object.keys(d.k).filter(x => x.startsWith("e:")).length >= 8) return; (d.k[k] || (d.k[k] = [0, null]))[0]++; this.poner(u);
  }); },
  // De un error solo se toma el archivo, la línea y el tipo. El mensaje no: podría llevar algo de la persona
  error(e) { const m = /([a-z-]{1,24})\.js[^:\s]*:(\d{1,5})/.exec((e && e.stack) || ""); if (m) this.falla(`${m[1]}.js-${m[2]}-${/^[A-Za-z]{1,30}$/.test(e.name) ? e.name : "Error"}`); },

  // Una vez al día: que se abrió, hace cuánto no se abría y cómo es el teléfono
  abre() { this.sin(() => {
    if (!this.vale()) return; const u = this.leer(), h = hoy(), a = this.aqui(), igual = x => x && ["tel", "ver", "col", "mon"].every(k => x[k] === a[k]);
    if (!u.alta) u.alta = h;
    const g = this.hueco(u, "dia", h), d = this.dia(u, h);
    if (g !== null || !igual(u.ante)) { d.p = d.p ? { ...d.p, t: a } : { h: g, t: a, ...(u.ante ? { a: u.ante, ad: u.anteDia } : {}) }; u.ante = a; u.anteDia = h; }
    this.poner(u);
    if (Terminos.leer().nuevo) { this.una("alta"); if (!Datos.actual || this.suyos()) this.una("b0"); const e = this.num(h) - this.num(u.alta); [1, 7, 30, 90].forEach(n => { if (e >= n) this.una("q" + n); }); }
    this.pantalla();
  }); },
  pantalla() { this.sin(() => {
    if (!this.suyos() || Terminos.toca()) return; const k = this.PANTALLAS[Nav.visible().replace("pantalla-", "")];
    if (k === this._pant) return; this._pant = k; if (k && this.vale()) this.suma("p:" + k);
  }); },

  // ---------- Ventanas: se abrió y se cerró sin guardar ----------
  abrio(k) { this.sin(() => { if (!k || !this.suyos()) return; if (this._abierta) this.cerro(); this._abierta = { k, g: this._guardo }; this.suma("a:" + k); }); },
  cerro() { const a = this._abierta; if (!a) return; this._abierta = null; setTimeout(() => { if (this._guardo === a.g) this.suma("s:" + a.k); }, 1200); }, // casi todas cierran primero y guardan después

  // ---------- Mandar ----------
  // El "lote" es un número al azar de un solo uso: sirve para no sumar dos veces el mismo resumen si hubo que repetirlo. No se guarda ni se repite.
  async enviar() {
    if (this._va || (location.hostname !== this.SITIO && !this._prueba) || navigator.onLine === false || !this.sin(() => this.vale())) return;
    this._va = true; let otra = false;
    try {
      let u = this.leer();
      if (!u.env) {
        const min = this.num(hoy()) - this.DIAS, l = Object.entries(u.pend).filter(([d, x]) => this.num(d) > min && (x.p || Object.keys(x.k).length)); u.pend = {};
        if (!l.length) return; u.env = { lote: [...crypto.getRandomValues(new Uint8Array(12))].map(x => x.toString(16).padStart(2, "0")).join(""), dias: Object.fromEntries(l) };
        if (!this.poner(u)) return;
      }
      const r = await fetch(this.SERVIDOR, { method: "POST", keepalive: true, credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(u.env) });
      if (r.ok || (r.status >= 400 && r.status < 500 && r.status !== 429)) { const y = this.leer(); if (y.env && y.env.lote === u.env.lote) { delete y.env; otra = this.poner(y) && Object.keys(y.pend).length > 0; } }
    } catch (e) { /* sin internet o cortado: se manda la próxima vez */ } finally { this._va = false; }
    if (otra) return this.enviar(); // había quedado uno sin confirmar: ahora va lo nuevo
  },

  iniciar() {
    const tras = (o, n, f) => { const v = o[n]; if (typeof v !== "function") return; o[n] = function (...a) { const r = v.apply(this, a); Uso.sin(() => f.call(this, r, ...a)); return r; }; };
    const antes = (o, n, f) => { const v = o[n]; if (typeof v !== "function") return; o[n] = function (...a) { Uso.sin(() => f.call(this, ...a)); return v.apply(this, a); }; };
    const f = k => { if (this.suyos()) this.suma("f:" + k); };
    // Pantallas
    const o = new MutationObserver(() => this.pantalla()); document.querySelectorAll("main.contenedor").forEach(m => o.observe(m, { attributes: true, attributeFilter: ["hidden"] }));
    // Funciones: se cuentan al guardarse
    tras(Almacen, "guardar", (r, k) => { if (r && this.SUYAS.includes(k)) this._guardo++; });
    tras(Almacen, "agregarMovimiento", (r, m) => { if (!r) return; const c = m.cuenta && Cuentas.de(m.cuenta); f({ gasto: c && c.tipo === "credito" ? "credito" : "gasto", ingreso: "ingreso", pagoDeuda: "pagodeuda", traspaso: "traspaso", pagoTarjeta: "pagotarjeta" }[m.tipo] || "otro"); });
    antes(Cuentas, "guardar", c => { if (!c.borrado && !(c.principal && ["Mi dinero", "Lo demás"].includes(c.nombre)) && !(c.id && Cuentas.de(c.id))) f(c.tipo === "credito" ? "tarjeta" : "cuenta"); });
    antes(Aportes, "poner", a => { if (!(a.id && Aportes.leer(a.id))) f("aporte"); });
    antes(Almacen, "guardarPlaneado", g => { if (!g.id) f(g.repite ? "repite" : "meta"); });
    antes(Almacen, "guardarPagoPropio", g => { if (!g.id) f("fijo"); });
    antes(Almacen, "guardarDeudaPropia", g => { if (!g.id) f("deuda"); });
    tras(Respaldo, "guardado", () => f("respaldo"));
    // Ventanas
    antes(Nav, "abrirHoja", (c, t) => { if (c === "registrar") this.abrio(this.VENTANAS[t || "gasto"]); });
    const form = window.abrirFormulario; window.abrirFormulario = function (t, ...r) { const x = form.call(this, t, ...r); Uso.abrio(Uso.VENTANAS[t]); return x; };
    tras(Cuentas, "ver", (r, v, id) => { const k = v === "nueva" ? (id === "credito" ? "tarjeta" : "cuenta") : v === "aporte" ? "aporte" : null; k ? this.abrio(k) : this._abierta && this.cerro(); if (["inicio", "cuenta", "tarjeta"].includes(v)) this.suyos() && this.suma("p:cuentas"); });
    const c = new MutationObserver(() => { if ($("hoja").hidden && $("ventana").hidden) this.cerro(); }); [$("hoja"), $("ventana")].forEach(x => c.observe(x, { attributes: true, attributeFilter: ["hidden"] }));
    // Bienvenida: hasta dónde llegó
    tras(Entrada, "pinta", () => { if (Entrada.solo || Entrada._tras || !Entrada.S.paso) return; this.abre(); [["b1", 2], ["b2", 5], ["b3", 6], ["b4", 7]].forEach(([k, n]) => { if (Entrada.S.paso >= n) this.una(k); }); });
    tras(Entrada, "guardar", (r, S) => { if (r && !(S || Entrada.S).ejemplo) this.una("b5"); });
    tras(Almacen, "reemplazarTodo", r => { if (r && !Datos.actual) this.una("br"); });
    // Fallas
    addEventListener("error", e => this.error(e.error)); addEventListener("unhandledrejection", e => this.error(e.reason));
    const ce = console.error; console.error = function (...a) { a.forEach(x => { if (x instanceof Error) Uso.error(x); }); return ce.apply(console, a); };
    const act = AvisosFono.activar; AvisosFono.activar = async function (...a) { const r = await act.apply(this, a); Uso.sin(() => { if (this._err) Uso.falla("notis-" + (this._paso === "servidor" ? "servidor" : "telefono")); else if (this.aqui().on) f("notis"); }); return r; };

    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") this.enviar(); else { this._pant = ""; this.abre(); } });
    this.abre(); setTimeout(() => this.enviar(), 4000); // lo que quedó de la vez pasada
  }
};
try { Uso.iniciar(); } catch (e) { /* el conteo nunca debe romper la app */ }
