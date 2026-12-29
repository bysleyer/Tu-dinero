/*
 * TU CONSEJERO
 * - El VIGILANTE aplica al instante los topes que la persona pone en la Oficina (estratega.topes): si un gasto se pasa,
 *   pide una razón antes de guardar (no bloquea).
 * - "Habla con él": lo simple lo contesta la app (mensajes.js). Para lo demás arma un resumen y la persona lo copia a su IA (ia.js).
 * Nada sale del teléfono por su cuenta.
 */
const Consejero = {
  leer() { return null; }, // aquí no hay informes de fuera: todo se calcula en el teléfono

  // ---------- Fechas ----------
  periodo(regla, fecha) {
    const p = regla.periodo || "semana";
    if (p === "dia") return { desde: fecha, hasta: fecha, texto: "hoy" };
    if (p === "mes") { const m = fecha.slice(0, 7); return { desde: m + "-01", hasta: m + "-31", texto: "este mes" }; }
    const lunes = Plan.claveSemana(new Date(fecha + "T12:00:00"));
    return { desde: lunes, hasta: Jornadas.sumarDias(lunes, 6), texto: "esta semana" };
  }
};

/* VIGILANTE: cuenta lo que llevas en cada regla y avisa si un gasto se pasa */
const Vigilante = {
  normal(t) { return (t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); },

  reglas() { const t = (Almacen.leerMapa("estratega") || {}).topes; return Array.isArray(t) ? t : []; },

  // Las reglas de las que se puede hablar en mensajes y cierres (el transporte no se comenta)
  comentables() { return this.reglas().filter(r => !(r.categorias || []).some(c => this.normal(c) === "transporte")); },

  // ¿Este gasto entra en la regla? (por categoría y/o por palabras de la nota)
  entra(regla, m) {
    if (m.tipo !== "gasto") return false;
    if (regla.categorias && regla.categorias.length && !regla.categorias.some(c => this.normal(c) === this.normal(m.categoria))) return false;
    if (regla.palabras && regla.palabras.length) {
      // Palabra COMPLETA (con plural): "eats" no marca "treats", "de" no marca "desayuno". Las palabras vacías no cuentan.
      const n = this.normal(m.nota);
      const esc = t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return regla.palabras.some(p => {
        const q = this.normal(p).trim();
        if (!q) return false;
        const junto = q.replace(/\s+/g, "");
        return [q, junto].some(x => new RegExp("(^|[^a-z])" + esc(x) + "(s|es)?([^a-z]|$)").test(n));
      });
    }
    return true;
  },

  // Lo que llevas en la regla en su periodo (con un gasto nuevo, si se pasa)
  llevas(regla, fecha = hoy(), nuevo = null) {
    const per = Consejero.periodo(regla, fecha);
    const movs = Almacen.leerMovimientos().filter(m => m.fecha >= per.desde && m.fecha <= per.hasta && this.entra(regla, m));
    if (nuevo && this.entra(regla, nuevo)) movs.push(nuevo);
    return { veces: movs.length, monto: redondear(movs.reduce((s, m) => s + m.monto, 0)), per };
  },

  // La cuenta de una regla, escrita una sola vez: pasado / cerca / cuánto queda. `l` = lo que devuelve llevas().
  medir(regla, l) {
    const pasado = (regla.maxVeces != null && l.veces > regla.maxVeces) || (regla.maxMonto != null && l.monto > regla.maxMonto + 0.005);
    const cerca = !pasado && ((regla.maxVeces > 0 && l.veces >= regla.maxVeces) || (regla.maxMonto > 0 && l.monto >= regla.maxMonto * 0.8));
    return {
      veces: l.veces, monto: l.monto, per: l.per, pasado, cerca,
      quedanVeces: regla.maxVeces != null ? Math.max(0, regla.maxVeces - l.veces) : null,
      quedaMonto: regla.maxMonto != null ? Math.max(0, redondear(regla.maxMonto - l.monto)) : null,
      pct: regla.maxMonto ? l.monto / regla.maxMonto : regla.maxVeces ? l.veces / regla.maxVeces : (l.veces > 0 ? 1 : 0)
    };
  },

  // Cómo va una regla hoy (o en el periodo de `fecha`)
  estado(regla, fecha = hoy()) { return this.medir(regla, this.llevas(regla, fecha)); },

  // Las reglas que este gasto rompe
  revisar(mov) {
    return this.reglas().map(regla => {
      if (!this.entra(regla, mov)) return null;
      const l = this.llevas(regla, mov.fecha, mov);
      if (!this.medir(regla, l).pasado) return null;
      return { regla, l, texto: `${regla.nombre}: con este llevas ${this.partes(regla, l).join(" · ")} ${l.per.texto}.` };
    }).filter(Boolean);
  },

  // Ventana: avisa, pide la razón y (si aplica) la pregunta de "¿ya estaba incluido?" en el mismo paso.
  // Devuelve { razon, incluido } o null si toca "Volver".
  preguntar(rotas, inicial) {
    return new Promise(resolver => {
      const caja = $("vigilante");
      $("vg-texto").innerHTML = rotas.map(r => `<p>⚠ ${escapar(r.texto)}${r.regla.porque ? `<br><span class="opcional">${escapar(r.regla.porque)}</span>` : ""}</p>`).join("");
      $("vg-incluido").hidden = !inicial;
      if (inicial) {
        $("vg-incluido-texto").textContent = inicial.texto;
        caja.querySelectorAll("[name=vg-inc]").forEach(x => { x.checked = false; });
      }
      $("vg-razon").value = "";
      $("vg-error").textContent = "";
      caja.hidden = false;
      $("vg-razon").focus();
      const cerrar = valor => { caja.hidden = true; $("vg-guardar").onclick = $("vg-volver").onclick = null; resolver(valor); };
      $("vg-guardar").onclick = () => {
        const razon = $("vg-razon").value.trim();
        if (razon.length < 3) { $("vg-error").textContent = "Escribe por qué (con pocas palabras basta)."; return; }
        let incluido = false;
        if (inicial) {
          const marcado = caja.querySelector("[name=vg-inc]:checked");
          if (!marcado) { $("vg-error").textContent = "Contesta si ya estaba incluido."; return; }
          incluido = marcado.value === "si";
        }
        cerrar({ razon, incluido });
      };
      $("vg-volver").onclick = () => cerrar(null);
    });
  },

  // Línea para la cajita de "Gasté" mientras escribes
  previa(mov) {
    const rotas = this.revisar(mov);
    const lineas = rotas.map(r => `👀 ${escapar(r.texto)}`);
    // Con este no te pasas, pero llegas justo al límite: "te queda 0"
    this.reglas().forEach(regla => {
      if (!this.entra(regla, mov) || rotas.some(r => r.regla === regla)) return;
      const e = this.medir(regla, this.llevas(regla, mov.fecha, mov));
      if (e.pasado || !((regla.maxVeces > 0 && e.quedanVeces === 0) || (regla.maxMonto > 0 && e.quedaMonto === 0))) return;
      const justo = regla.maxVeces > 0 && e.quedanVeces === 0 ? `${e.veces} de ${regla.maxVeces} ${regla.maxVeces === 1 ? "vez" : "veces"}` : `${dinero(e.monto)} de ${dinero(regla.maxMonto)}`;
      lineas.push(`👀 ${escapar(regla.nombre)}: con este llegas a ${justo} ${e.per.texto}. Te queda 0.`);
    });
    return lineas.join("<br>");
  },

  partes(regla, e) {
    const p = [];
    if (regla.maxVeces != null) p.push(`${e.veces} de ${regla.maxVeces} ${regla.maxVeces === 1 ? "vez" : "veces"}`);
    if (regla.maxMonto != null) p.push(`${dinero(e.monto)} de ${dinero(regla.maxMonto)}`);
    return p;
  }
};

/* PANTALLA "Tu consejero" */
Object.assign(Consejero, {
  cuando(iso) {
    if (!iso) return "";
    return new Date(iso).toLocaleString("es", { weekday: "long", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  },

  lineaReglas() {
    const reglas = Vigilante.reglas();
    if (!reglas.length) return "";
    const trozos = reglas.map(r => {
      const e = Vigilante.estado(r);
      const v = r.maxVeces != null && r.maxVeces > 0 ? `${e.veces} de ${r.maxVeces}` : r.maxMonto != null ? `${dineroCorto(e.monto)} de ${dineroCorto(r.maxMonto)}` : `${e.veces}`;
      return `<span class="${e.pasado ? "negativo" : e.cerca ? "cerca" : ""}">${escapar(r.nombre.replace(/\s*\(.*\)\s*$/, ""))} ${v}</span>`;
    });
    return `<p class="cj-reglas-linea" aria-label="Tus reglas de esta semana">${trozos.join(" · ")}</p>`;
  },

  abrir() {
    this.origen = Nav.visible ? Nav.visible() : "pantalla-inicio";
    document.querySelectorAll("main.contenedor").forEach(x => { x.hidden = true; });
    $("pantalla-consejero").hidden = false;
    window.scrollTo(0, 0);
    this.mostrar();
  },

  cerrar() {
    $("pantalla-consejero").hidden = true;
    $("pantalla-inicio").hidden = false;
    Pantalla.actualizar();
  },

  mostrar() {
    if (!$("pantalla-consejero") || $("pantalla-consejero").hidden) return;
    // Reglas de la semana (lo que llevas)
    const reglas = Vigilante.reglas();
    $("cj-reglas").innerHTML = reglas.length ? reglas.map(r => {
      const l = Vigilante.estado(r), { pasado, cerca, pct } = l;
      const partes = [];
      if (r.maxVeces != null) partes.push(`${l.veces} de ${r.maxVeces} ${r.maxVeces === 1 ? "vez" : "veces"}`);
      if (r.maxMonto != null) partes.push(`${dinero(l.monto)} de ${dinero(r.maxMonto)}`);
      return `<li class="${pasado ? "negativo" : cerca ? "cerca" : ""}">
        <div class="cj-regla"><span>${escapar(r.nombre)}</span><span>${partes.join(" · ")} <span class="opcional">${l.per.texto}</span></span></div>
        <div class="cj-barra"><span style="transform:scaleX(${Math.min(1, pct)})"></span></div>
        <button type="button" class="enlace" data-es-quita-tope="${escapar(r.id)}">Quitar</button></li>`;
    }).join("") : `<li class="ayuda">Todavía no hay topes. Pon el primero abajo.</li>`;
    // Fuera del plan esta semana
    const lunes = Plan.claveSemana();
    const fuera = Almacen.leerMovimientos().filter(m => m.razonFueraPlan && m.fecha >= lunes);
    $("cj-fuera").innerHTML = fuera.length ? fuera.map(m => `<li><div class="cj-regla"><span>${escapar(m.nota || m.categoria)}</span><span>${dinero(m.monto)}</span></div>
      <p class="opcional">${fechaCorta(m.fecha)} · “${escapar(m.razonFueraPlan)}”</p></li>`).join("") : `<li class="ayuda">Nada fuera del plan esta semana.</li>`;
    // Mis notas
    const notas = this.notas().slice().reverse().slice(0, 10);
    $("cj-notas").innerHTML = notas.map(n => `<li><p>${escapar(n.texto)}</p><p class="opcional">${this.cuando(n.creado)}</p></li>`).join("");
  },

  // ---------- Notas para el consejero ----------
  notas() { return Almacen.leerLista("notasConsejero").filter(n => !n.borrado); },

  guardarNota() {
    const texto = $("cj-nota").value.trim();
    if (!texto) return;
    const lista = Almacen.leerLista("notasConsejero");
    const ahora = Almacen.ahora();
    lista.push({ id: Almacen.nuevoId(), texto, creado: ahora, modificado: ahora });
    Almacen.guardar("notasConsejero", lista);
    $("cj-nota").value = "";
    Pantalla.aviso("Nota guardada", 3500);
    this.mostrar();
  },

  // ---------- "Pregúntale a tu consejero" (la app arma el texto; la persona lo copia) ----------
  resumen(pregunta) {
    const L = [];
    const sem = Plan.semanaReal();
    const f = Proyeccion.faltante(sem.pr);
    L.push("Eres mi consejero de dinero. Respóndeme en español, claro y directo, con números.");
    L.push(`Uso ${signo() === "RD$" ? "pesos dominicanos (RD$)" : "dólares"}. ${Cobro.texto()} No supongas ingresos, horas extra ni pagos que no aparezcan aquí.`);
    L.push("");
    L.push(`Hoy es ${fechaCorta(hoy())}. Tengo ${dinero(Dinero.actual())}${Cuentas.hay() ? ` (${Cuentas.enTengo().map(c => `${c.nombre} ${dinero(Cuentas.saldo(c))}`).join(", ")})` : ""}.`);
    const aparte = Cuentas.dinero().filter(c => !c.enTengo && Math.abs(Cuentas.saldo(c)) > 0.005);
    if (aparte.length) L.push(`Aparte, sin contarlo en lo que tengo ni en lo que puedo gastar: ${aparte.map(c => `${c.nombre} ${dinero(Cuentas.saldo(c))}`).join(", ")}.`);
    L.push(`Puedo gastar ${dinero(sem.libre)} sin fallar en ningún pago. Guardo ${dinero(sem.guardar)} para más adelante.`);
    if (f) L.push(`Lo más cercano que no alcanza: ${Proyeccion.textoFaltante(f)}`);
    try {
      const er = Proyeccion.estadoRenta(sem.pr);
      if (er) L.push(`${er.nombre}: ${dinero(er.monto)} para el ${fechaCorta(er.fecha)}${er.falta > 0.005 ? `, faltan ${dinero(er.falta)}` : ", cubierta"}.`);
    } catch (e) { /* sin pago de casa */ }
    L.push("Deudas:");
    Datos.deudas().forEach(d => { const s = Datos.saldoReparto(d.id); if (s > 0.005) L.push(`- ${d.nombre}: ${dinero(s)}${d.nota ? ` (${d.nota})` : ""}`); });
    Cuentas.tarjetas().forEach(c => { // una compra con crédito no baja lo que tengo: se paga después
      const e = Cuentas.estado(c); if (!(e.deuda > 0.005)) return;
      L.push(`- Tarjeta de crédito ${c.nombre}: ${dinero(e.deuda)}${e.vencido ? `. Venció el ${fechaCorta(e.vencido.fecha)}: ${dinero(e.vencido.monto)} sin pagar` : e.toca ? `. Pago ${dinero(e.toca.monto)} el ${fechaCorta(e.toca.fecha)}, ya contado en lo que puedo gastar` : ""}${Cuentas.viejo(c) > 0.005 ? `. ${dinero(Cuentas.viejo(c))} es de antes y le pago ${dinero(c.pagoViejo)} al mes` : ""}${c.limite ? `. Límite ${dinero(c.limite)}` : ""}.`);
    });
    const prox = Object.keys(sem.pr.porDia).sort().slice(0, 14)
      .flatMap(fe => sem.pr.porDia[fe].lineas.filter(l => l.monto < 0 && l.tipo !== "simulado").map(l => `${fechaCorta(fe)} ${l.nombre} ${dinero(-l.monto)}`));
    if (prox.length) L.push("Próximos 14 días: " + prox.slice(0, 20).join("; ") + ".");
    const lunes = Plan.claveSemana();
    const porCat = {};
    Almacen.leerMovimientos().filter(m => m.tipo === "gasto" && m.fecha >= lunes).forEach(m => { porCat[m.categoria] = (porCat[m.categoria] || 0) + m.monto; });
    if (Object.keys(porCat).length) L.push("Gastado esta semana: " + Object.entries(porCat).map(([k, v]) => `${k} ${dinero(v)}`).join(", ") + ".");
    const reglas = Vigilante.reglas();
    if (reglas.length) L.push("Mis topes de la semana: " + reglas.map(r => { const l = Vigilante.llevas(r); return `${r.nombre} (llevo ${l.veces} veces, ${dinero(l.monto)}${r.maxVeces != null ? `; máx. ${r.maxVeces}` : ""}${r.maxMonto != null ? `; máx. ${dinero(r.maxMonto)}` : ""})`; }).join("; ") + ".");
    L.push("");
    L.push("Mi pregunta: " + pregunta);
    return L.join("\n");
  },

  // C3 · Antes de ir a una IA, la app contesta sola 4 preguntas simples (sin internet y sin IA)
  async preguntar() {
    const pregunta = $("cj-pregunta").value.trim();
    if (!pregunta) { $("cj-pregunta").focus(); return; }
    const r = typeof Mensajes !== "undefined" ? Mensajes.contestar(pregunta) : null;
    const caja = $("cj-respuesta-local");
    if (!r) { caja.hidden = true; return this.preguntarAIa(); }
    if (r.abrir) { caja.hidden = true; return r.abrir(); }
    caja.hidden = false;
    caja.innerHTML = `<p>${escapar(r.texto)}</p><button type="button" class="enlace" data-cj-igual>Preguntarle a mi IA</button>`;
  },

  preguntarAIa() {
    const pregunta = $("cj-pregunta").value.trim();
    if (!pregunta) { $("cj-pregunta").focus(); return; }
    Ia.abrir(this.resumen(pregunta));
  },

  iniciar() {
    $("volver-consejero").addEventListener("click", () => this.cerrar());
    $("cj-enviar").addEventListener("click", () => this.guardarNota());
    $("cj-preguntar").addEventListener("click", () => this.preguntar());
    document.addEventListener("click", e => { if (e.target.closest("[data-cj-igual]")) this.preguntarAIa(); });
    document.addEventListener("click", e => { if (e.target.closest("[data-abrir-consejero]")) { if (typeof Nav !== "undefined" && Nav.cerrarHoja) Nav.cerrarHoja(); this.abrir(); } });
    window.addEventListener("movimientos-cambiaron", () => this.mostrar());
    this.mostrar();
  }
});

if (Datos.actual && !(typeof Sync !== "undefined" && Sync.soloVer())) Consejero.iniciar();
