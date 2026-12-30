/* ESTRATEGA: la pantalla del consejero (Ahora · Estrategia · Sobre ti), encima de consejero.js.
 * Guarda en "estratega": qué camino elegiste, tu estrategia, las decisiones y el expediente.
 * El expediente lo escribe la persona. Las cifras salen de Motor (la cuenta de la app) en el momento de verlas; nada se paga ni se cambia solo. */
const Estratega = {
  tab: "ahora", gasto: null,
  leer() { return { exp: [], decisiones: [], ...(Almacen.leerMapa("estratega") || {}) }; },
  guardar(c) { Almacen.guardar("estratega", { ...this.leer(), ...c }); },
  dia: f => Futuro.diaCorto(f), cuando: f => new Date(f.length > 10 ? f : f + "T12:00:00").toLocaleDateString("es", { day: "numeric", month: "short" }).replace(".", ""),
  signo: n => (n < -0.005 ? "−" : "") + dinero(Math.abs(n)),

  // ---------- Con qué cuenta: los primeros días sabe poco, y lo dice ----------
  debe: () => Datos.todoLoQueDebes().some(d => Datos.saldoReparto(d.id) > 0.005),
  anotado() { // completo = ya hay gastos de las 4 semanas completas que promedia Motor.sinEsperar
    const ms = Almacen.leerMovimientos(), g = ms.filter(m => m.tipo === "gasto").map(m => m.fecha).sort()[0];
    return { dias: new Set(ms.map(m => m.fecha)).size, gastos: !!g, completo: !!g && g <= Jornadas.sumarDias(Plan.claveSemana(), -22) };
  },
  cuentaCon() {
    const a = this.anotado(); if (a.completo) return "";
    const n = Almacen.leerPagosPropios().filter(x => ReglasPago.activo(x, hoy())).length, p = Almacen.leerPlaneados().some(x => !Planeados.comprado(x) && !Planeados.repetido(x));
    const f = (attr, t, s) => `<li><button type="button" ${attr}><span><b>${t}</b><small>${s}</small></span></button></li>`;
    return `<section class="tarjeta es"><h2>${a.dias ? `Llevas ${a.dias} ${a.dias === 1 ? "día" : "días"} anotando` : "Todavía no has anotado gastos"}</h2><p class="g">Con esto te aconsejo mejor:</p><ul class="es-falta">
      ${f("data-es-anota", "Tus gastos de cada día", "Con 4 semanas sé cuánto gastas de más")}
      ${f('data-es-ir="pagosfijos"', "Tus pagos fijos", n ? `Tengo ${n}. ¿Falta alguno?` : "No tengo ninguno")}
      ${this.debe() ? "" : f('data-es-ir="deudas"', "Lo que debes", "No tengo ninguna deuda. Si debes algo, anótalo")}
      ${p ? "" : f('data-es-ir="planeados"', "Lo que quieres comprar", "Con el precio y la fecha, te digo si llegas")}</ul></section>`;
  },

  // ---------- Ahora ----------
  camino(ops, e) { // el que recomienda: el que no deja otra deuda y deja más margen, sin los que ya fallaron
    const no = (e.actual && e.actual.no) || [], v = ops.filter(o => !no.includes(o.id));
    return v.slice().sort((a, b) => (a.id === "cubrir") - (b.id === "cubrir") || b.el - a.el)[0] || null;
  },
  ahora() {
    const e = this.leer(), h = Motor.hueco(), pose = Poses.actual(Plan.semanaReal())[0], cara = Poses.img(pose, "Rinde: " + Poses.TODAS[pose]);
    if (!h) return `<section class="tarjeta es"><div class="es-ya"><div><h2>${this.anotado().completo ? "No te falta para nada de lo que viene" : "Con lo que has anotado, no te falta para nada"}</h2><p class="g">Miré los próximos ${Math.round(Motor.DIAS / 30)} meses${this.anotado().completo ? " con lo que tienes anotado" : ""}.</p></div>${cara}</div><button type="button" class="es-bot" data-es-tab="estrategia">Ver tu estrategia</button></section>`;
    const { f, pr } = h, ops = Motor.decisiones(), rec = this.camino(ops, e), a = e.actual && e.actual.fecha === f.fecha && !e.actual.no.includes(e.actual.id) ? e.actual : null, op = a && ops.find(o => o.id === a.id);
    const ch = pr.lineas.find(l => l.fecha === f.fecha && l.monto > 0 && l.tipo === "cheque");
    const cab = `<div class="es-ya"><div><p class="g">El ${this.dia(f.fecha)} te faltan</p><p class="es-cifra mal">${dinero(f.falta)}</p><p>${f.rentaCubierta && f.rentaNombre ? `${escapar(f.rentaNombre)} sí se cubre. Falta para ${escapar(Proyeccion.lista(f.cortos).toLowerCase())}.` : `Para ${escapar(Proyeccion.lista(f.cortos).toLowerCase())}.`}</p></div>${cara}</div>${ch ? `<p class="g" style="margin-top:12px">Cuenta con un cobro estimado de ${dinero(ch.monto)}. Si llega con menos, el hueco crece.</p>` : ""}`;
    if (op && a.estado) return `<section class="tarjeta es">${cab}</section><section class="tarjeta es"><p class="g">Quedamos en esto</p><h2>${escapar(op.titulo)}</h2>${this.pregunta(op, a)}</section>`;
    const el = this.sel && ops.some(o => o.id === this.sel) ? this.sel : rec && rec.id, no = (e.actual && e.actual.no) || [], v = ops.filter(o => !no.includes(o.id));
    return `<section class="tarjeta es">${cab}</section><section class="tarjeta es"><h2>${no.length ? "Entonces, lo que queda" : "Hay que decidir esto"}</h2>${v.map(o => `<button type="button" class="es-op" data-es-op="${o.id}" aria-pressed="${o.id === el}"><span class="cab"><b>${escapar(o.titulo)}</b>${rec && o.id === rec.id ? '<span class="et">Yo haría esta</span>' : ""}</span><span class="g">${escapar(o.costo)}</span><span class="es-dos"><span>El ${this.dia(f.fecha)} te queda<b style="display:block;color:var(--texto)">${this.signo(o.el)}</b></span>${o.sig ? `<span>El ${this.dia(o.sig)}${o.debe ? ", ya devuelto" : " te queda"}<b style="display:block;color:var(--texto)">${this.signo(o.luego)}</b></span>` : ""}</span></button>`).join("") || '<p class="g">Con lo que hay en tu app, ningún camino cierra sin dinero nuevo. Pregúntale abajo.</p>'}${el ? `<button type="button" class="es-bot" data-es-elige="${el}">Vamos con esta</button>` : ""}</section>`;
  },
  pregunta(op, a) {
    const b = (l, x) => `<div class="es-fila">${l.map(([k, t]) => `<button type="button" data-es-resp="${k}">${t}</button>`).join("")}</div>${x || ""}`;
    if (a.estado === "si" && !op.deudaId) return `<p class="es-cifra bien" style="font-size:1.25rem!important">Hecho</p><p class="g">Anota cada cosa en la app cuando pase, para que la cuenta la vea.</p>${b([["otra", "Cambiar"]])}`;
    if (a.estado === "si") return `<p class="es-cifra bien" style="font-size:1.25rem!important">Resuelto</p><p class="g">Con eso, el ${this.dia(a.fecha)} quedas en ${this.signo(op.el)}. Guarda la respuesta por escrito y cambia la fecha en Debo: hasta entonces la app sigue contando el pago viejo.</p><button type="button" class="es-bot" data-es-debo>Cambiar la fecha en Debo</button>${b([["otra", "Cambiar"]])}`;
    if (a.estado === "que") return `<p>¿Qué te contestaron?</p>${b([["si", "Que sí"], ["no", "Que no"], ["espera", "Nada todavía"]])}`;
    if (a.estado === "por") return `<p>No pasa nada. ¿Qué pasó?</p>${b([["tiempo", "No tuve tiempo"], ["no", "No quiero hacer eso"]], '<div class="es-fila"><button type="button" data-es-resp="hablar">Es otra cosa</button></div>')}`;
    return `<p>${escapar(op.que)}</p>${a.nota ? `<p class="es-aviso" style="margin:10px 0 0!important">${escapar(a.nota)}</p>` : ""}${op.deudaId ? '<button type="button" class="es-bot" data-es-di="Escríbeme el mensaje para pedir esto, listo para copiar. Corto, respetuoso y con las fechas y los montos exactos. Pídele que lo confirme por escrito. ">Que me escriba el mensaje</button>' : ""}${b(op.deudaId ? [["que", "Ya lo pedí"], ["por", "No pude"], ["otra", "Cambiar"]] : [["si", "Hecho"], ["por", "No pude"], ["otra", "Cambiar"]])}`;
  },
  responde(k) {
    const e = this.leer(), a = { ...e.actual }, op = Motor.decisiones().find(o => o.id === a.id), t = op ? op.titulo : a.id; let ds = e.decisiones;
    if (k === "hablar") { a.estado = "va"; this.guardar({ actual: a }); this.mostrar(); $("cj-pregunta").focus(); return; }
    if (k === "otra") a.id = null;
    else if (k === "que" || k === "por") a.estado = k;
    else if (k === "si") { a.estado = "si"; ds = [{ id: Almacen.nuevoId(), fecha: hoy(), texto: t, fin: "Resuelto" }, ...ds.filter(d => d.fin || d.texto !== t)]; }
    else if (k === "no") { a.no = [...a.no, a.id]; ds = [{ id: Almacen.nuevoId(), fecha: hoy(), texto: t, fin: "No se pudo" }, ...ds.filter(d => d.fin || d.texto !== t)]; a.id = null; this.sel = null; }
    else if (k === "espera") { a.estado = "va"; a.nota = "Sin respuesta todavía. Si mañana sigue igual, llama en vez de escribir."; }
    else if (k === "tiempo") { a.estado = "va"; a.nota = "Queda para mañana. Son dos minutos: el mensaje te lo puede escribir tu IA."; }
    this.guardar({ actual: a, decisiones: ds }); this.mostrar();
  },

  // ---------- Hablar: la app contesta sola lo simple; lo demás se copia para tu IA (ia.js) ----------
  ideas() {
    const g = Almacen.leerPlaneados().find(x => !Planeados.comprado(x) && !Planeados.repetido(x)), a = this.anotado(), l = [this.debe() ? "¿Cómo salgo más rápido de deudas?" : Plan.metaColchon() - Proyeccion.colchon() > 0.005 ? "¿Cuándo completo mis emergencias?" : "¿En qué orden uso lo que me sobra?", ...(g ? [`¿Me conviene comprar ${g.nombre} ahora?`] : []), a.gastos ? "¿Qué estoy haciendo mal?" : "¿Qué tengo que pagar esta semana?", "¿Y si cobro menos?"];
    $("es-ideas").innerHTML = l.map(i => `<button type="button" data-es-di="${escapar(i)}">${escapar(i)}</button>`).join("");
  },
  contexto() { // lo que el resumen de consejero.js no lleva
    const e = this.leer(), h = Motor.hueco(), fu = Motor.sinEsperar(), L = [], corto = (t, n) => t.length > n ? t.slice(0, n) + "…" : t;
    if (h) { const ops = Motor.decisiones(); if (ops.length) L.push("Caminos ya calculados por mi app: " + ops.map(o => `${o.titulo} (${o.costo}): el ${this.cuando(h.f.fecha)} quedo en ${this.signo(o.el)}${o.sig ? ` y el ${this.cuando(o.sig)} en ${this.signo(o.luego)}` : ""}`).join("; ") + `.${e.actual && e.actual.id && ops.some(o => o.id === e.actual.id) ? " Elegí: " + ops.find(o => o.id === e.actual.id).titulo + "." : ""}`); }
    L.push(`Gastos que mi app no espera: ${dinero(fu.semana)} por semana en promedio. Las fechas de abajo NO los restan.`);
    const es = this.lista(0); if (es.length) L.push("Estrategias: " + es.map(s => `${s.nombre}: ${s.items.map(i => `${i.nombre} ${dineroCorto(i.monto)} → ${i.listo === "ya" ? "ya" : i.listo || "no llega"}`).join(", ")}`).join(" | ") + `.${e.estrategia ? " La mía: " + e.estrategia.id + "." : ""}`);
    const x = e.exp.filter(z => !z.fuera); if (x.length) L.push("Lo que ya sabes de mí: " + corto(x.map(z => `${z.tema ? z.tema + ": " : ""}${z.texto}${z.duda ? " (sin confirmar)" : ""}`).join(" "), 900));
    const nt = Consejero.notas().slice(-5); if (nt.length) L.push("Mis notas: " + corto(nt.map(z => z.texto).join(" "), 500));
    const no = e.decisiones.filter(d => d.fin === "No se pudo").slice(0, 4); if (no.length) L.push("Ya no funcionó: " + no.map(d => d.texto).join("; ") + ".");
    L.push("Contéstame como mi estratega: primero la respuesta, luego el porqué con números y fechas, y al final una sola cosa que hacer. No repitas lo que ya no funcionó. Si te falta un dato, hazme una sola pregunta.");
    return L.join("\n");
  },
  di(texto, ia) { $("cj-pregunta").value = texto; $("cj-respuesta-local").hidden = true; ia ? Consejero.preguntarAIa() : Consejero.preguntar(); },

  // ---------- Estrategia ----------
  g() { return this.gasto == null ? Math.round(Motor.sinEsperar().semana / escala()) * escala() : this.gasto; },
  base() { const e = this.leer(), ops = Motor.decisiones(), o = ops.find(x => e.actual && x.id === e.actual.id) || this.camino(ops, e); return Motor.memo("base" + (o ? o.id : ""), () => Motor.calcular(o ? o.mod : {})); },
  lista(g) {
    const pr = this.base(), limpio = n => n.replace(/\s*\(.*/, "");
    const falta = redondear(Plan.metaColchon() - Proyeccion.colchon()), C = falta > 0.005 ? [{ id: "colchon", nombre: "Emergencias", monto: falta }] : [];
    const D = Datos.todoLoQueDebes().filter(d => Datos.saldoReparto(d.id) > 0.005).sort((a, b) => (a.prioridad ?? 99) - (b.prioridad ?? 99)).map(d => ({ id: d.id, nombre: limpio(d.nombre), monto: Datos.saldoReparto(d.id), deuda: true, luz: false, plan: pr.lineas.filter(l => (l.id === "plandeuda" || l.id === "tarjeta") && l.deudaId === d.id).map(l => ({ fecha: l.fecha, monto: l.id === "tarjeta" ? l.viejo : -l.monto })).filter(p => p.monto > 0.005) }));
    const hueco = Motor.hueco(), P = Almacen.leerPlaneados().filter(x => !Planeados.comprado(x) && !Planeados.repetido(x) && !(x.elegido && x.elegido.length)).map(x => ({ id: x.id, nombre: x.nombre, monto: x.monto, limite: x.fechaLimite, gusto: true }));
    const grande = P.filter(x => x.monto >= 500 * escala()).sort((a, b) => b.monto - a.monto)[0], chicos = P.filter(x => x !== grande), G = grande ? [grande] : [], r = [];
    // Lo que se pasó al otro cobro ya está en la cuenta: aquí solo se dice cuándo queda pagado
    const S = (id, nombre, que, items) => r.push({ id, nombre, que, items: Motor.repartir(pr, items, g) });
    const hay = D.length > 0; // sin deudas no se habla de deudas: solo de emergencias y metas
    if (!hay && !C.length && !P.length) return r;
    if (hay) S("deudas", "Deudas primero", "Emergencias, luego lo que debes, y al final los gustos.", [...C, ...D, ...chicos, ...G]);
    else if (C.length) S("deudas", "Emergencias primero", P.length ? "Primero emergencias, y después tus metas." : "Lo que te sobra va a emergencias hasta completarlas.", [...C, ...chicos, ...G]);
    else S("deudas", "Tus metas", grande && chicos.length ? "Primero las chicas, y al final la más grande." : "Lo que te sobra va a lo que quieres comprar.", [...chicos, ...G]);
    if (grande) {
      const prim = D.filter(d => !d.luz), luego = D.filter(d => d.luz), cabe = m => { const i = Motor.repartir(pr, [...C, ...prim, ...chicos, { ...grande, monto: m }], g).pop(); return i.listo && i.listo <= grande.limite; };
      let tope = 0; const p50 = 50 * escala(); for (let m = p50; m < grande.monto; m += p50) if (cabe(m)) tope = m; else break;
      if (tope >= grande.monto / 3 && (hay || !cabe(grande.monto))) S("dos", hay || C.length ? `Las dos cosas, con ${grande.nombre.toLowerCase()} de ${dineroCorto(tope)}` : `${grande.nombre} de ${dineroCorto(tope)}`, !hay && !C.length ? "Más barato, para que quepa en su fecha." : (hay ? "Emergencias y a quien le debes; después," : "Emergencias; después,") + " los gustos en su fecha con lo que quede.", [...C, ...prim, ...chicos, { ...grande, monto: tope }, ...luego]);
      if (hay || C.length) S("gustos", `${grande.nombre} completo primero`, `Primero tus metas; ${hay ? "las deudas esperan" : "lo de emergencias espera"}.`, [...chicos, ...G, ...C, ...D]);
      const llega = x => { const i = Motor.repartir(pr, [...chicos, ...G], x).pop(); return !!i.listo && i.listo <= grande.limite; };
      if (r.length && r[r.length - 1].id === "gustos" && llega(0)) { const p5 = 5 * escala(); let m = 0; while (m < 100 * p5 && llega(m + p5)) m += p5; r[r.length - 1].hasta = m; }
    }
    r.forEach(s => { s.libre = s.items.filter(i => i.deuda).reduce((m, i) => (m === null || !i.listo ? null : i.listo === "ya" ? m : i.listo > m ? i.listo : m), ""); s.atiempo = s.items.filter(i => i.limite).every(i => i.listo && i.listo <= i.limite); });
    return r;
  },
  // Las fechas grandes son las del plan, sin gastos de más: la misma base que Metas. Lo que se va sin planear se prueba aparte.
  estrategia() {
    const e = this.leer(), g = this.g(), fu = Motor.sinEsperar(), L = this.lista(0), sabe = this.anotado().completo, es = escala(), max = Math.max(50 * es, Math.ceil(fu.semana / (10 * es)) * 10 * es + 50 * es), mia = e.estrategia && e.estrategia.id;
    if (!L.length) return `<section class="tarjeta es"><h2>No debes nada y tus emergencias están completas</h2><p class="g">Agrega algo que quieras comprar y te digo cuándo lo juntas.</p><button type="button" class="es-bot" data-es-ir="planeados">Ir a Metas</button></section>`;
    const el = [this.ver, mia, "dos"].find(id => id && L.some(s => s.id === id)) || L[0].id, s = L.find(x => x.id === el);
    const fecha = f => f === null ? "No llega" : f === "ya" || !f ? "Ya" : this.cuando(f) + (f.slice(0, 4) !== hoy().slice(0, 4) ? " " + f.slice(0, 4) : "");
    const meta = items => items.filter(i => i.limite && i.monto >= 50 * es).sort((a, b) => b.monto - a.monto)[0], bien = i => !!i.listo && (i.listo === "ya" || i.listo <= i.limite);
    const libre = items => items.filter(i => i.deuda).reduce((m, i) => (m === null || !i.listo ? null : i.listo !== "ya" && i.listo > m ? i.listo : m), "");
    const dos = items => { const i = meta(items); const c = items.find(x => x.id === "colchon"), k = items.some(x => x.deuda) ? ["Sin deudas", libre(items)] : c ? ["Emergencias completas", c.listo] : null; return `<span class="es-dos">${k ? `<span>${k[0]}<b style="display:block;color:var(--texto)">${fecha(k[1])}</b></span>` : ""}${i ? `<span>${escapar(i.nombre)} ${dineroCorto(i.monto)}<b style="display:block" class="${bien(i) ? "atiempo" : "tarde"}">${bien(i) ? this.cuando(i.limite) + " " + i.limite.slice(0, 4) : fecha(i.listo)}<small>${bien(i) ? "A tiempo" : `Tarde: era para el ${this.cuando(i.limite)}`}</small></b></span>` : ""}</span>`; };
    const con = x => Motor.repartir(this.base(), s.items, x), real = con(g), m = meta(s.items); let tope = null;
    const G = m && m.monto >= 500 * es ? m : null, cabe = G && redondear(Motor.repartir(this.base(), [...s.items.filter(i => i.gusto && i.id !== G.id), { ...G, monto: 1e6 }], g).pop().pagos.filter(p => p.fecha <= G.limite).reduce((t, p) => t + p.monto, 0));
    if (m && bien(m)) { tope = 0; while (tope < 500 * es && bien(meta(con(tope + es)))) tope += es; }
    const pagos = {}; s.items.forEach(i => i.pagos.forEach(p => { (pagos[p.fecha] = pagos[p.fecha] || []).push({ n: i.nombre, m: p.monto, fin: i.listo === p.fecha }); }));
    const filas = Object.keys(pagos).sort().flatMap(f => pagos[f].map((p, k) => `<li><time datetime="${f}">${k ? "" : this.cuando(f)}</time><span>${escapar(p.n)}${p.fin ? "<small>Completo</small>" : ""}</span><b>${dinero(p.m)}</b></li>`));
    return `<section class="tarjeta es"><h2>Tu estrategia</h2><p class="g">Qué pasa si todo lo que te sobra va en este orden y no gastas de más.</p>${L.map(x => `<button type="button" class="es-op" data-es-ver="${x.id}" aria-pressed="${x.id === el}"><span class="cab"><b>${escapar(x.nombre)}</b>${mia === x.id ? '<span class="et">La tuya</span>' : ""}</span><span class="g">${escapar(x.que)}</span>${dos(x.items)}</button>`).join("")}
      <button type="button" class="es-bot" data-es-estr="${el}"${mia === el ? " disabled" : ""}>${mia === el ? "Es tu estrategia" : "Quiero esta"}</button></section>
      <section class="tarjeta es"><h2>¿Y con lo que gastas de más?</h2><p class="g">Son los gastos que la app no espera: ni súper, ni transporte, ni pagos fijos, ni lo que planeaste.</p><div class="es-gasto"><label for="es-gasto" class="g">Por semana</label><output id="es-gv">${dineroCorto(g)}</output></div><input type="range" id="es-gasto" min="0" max="${max}" step="${es}" value="${g}">${dos(real)}${tope !== null ? `<p style="margin-top:12px">Para llegar a tiempo a ${escapar(m.nombre.toLowerCase())}, ${tope > 0 ? `hasta ${dineroCorto(tope)} por semana` : "nada de esto"}.</p>` : ""}${cabe !== null ? `<p style="margin-top:8px">Gastando ${dineroCorto(g)} por semana y con tus metas primero, para ${escapar(G.nombre.toLowerCase())} ${cabe >= 1 ? `te caben <b>${dineroCorto(Math.floor(cabe))}</b>` : "no te cabe nada"}.</p>` : ""}<p class="g" style="margin-top:8px">${sabe ? "Tu promedio de 4 semanas es" : "Todavía no tengo 4 semanas de tus gastos. Con lo que hay, el promedio es"} ${dinero(fu.semana)}${fu.movs.length > 6 ? `. Sin tus 3 compras más grandes serían ${dinero(redondear(fu.semana - fu.movs.slice(0, 3).reduce((s, x) => s + x.monto, 0) / 4))}` : ""}.</p>${fu.movs.length ? `<button type="button" class="es-bot sec" data-es-cuales aria-expanded="${!!this.cuales}">${this.cuales ? "Ocultar" : `Ver cuáles son (${fu.movs.length})`}</button>` : ""}${this.cuales ? `<ol class="es-lin">${fu.movs.map(x => `<li><time datetime="${x.fecha}">${this.cuando(x.fecha)}</time><span>${escapar(x.nota || x.categoria)}</span><b>${dinero(x.monto)}</b></li>`).join("")}</ol><p class="g">Si uno se repite cada semana, ponlo en Pagos fijos, en “Se repiten”: la app lo aparta y sale de esta lista.</p>` : ""}</section>
      <section class="tarjeta es"><h2>Cobro por cobro</h2><p class="g">“${escapar(s.nombre)}”, si solo gastas lo de tu plan. Con cobros estimados.</p><ol class="es-lin">${filas.slice(0, this.todo ? 99 : 6).join("") || '<li><span style="grid-column:1/-1" class="g">No sobra nada para repartir.</span></li>'}</ol>${filas.length > 6 && !this.todo ? `<button type="button" class="es-bot sec" data-es-todo>Ver todo (${filas.length})</button>` : ""}</section>`;
  },

  // ---------- Sobre ti: lo que de verdad tiene y ha hecho ----------
  armar() {
    const m = $("pantalla-consejero"), viejas = [...m.querySelectorAll("section.tarjeta")], sec = id => $(id).closest("section");
    m.querySelector(".pestanas").remove(); viejas.forEach(s => { s.removeAttribute("data-sec"); s.classList.remove("mx-cj"); s.hidden = false; });
    m.insertAdjacentHTML("beforeend", `<div class="es-tabs" role="group" aria-label="Partes del consejero">${[["ahora", "Ahora"], ["estrategia", "Estrategia"], ["oficina", "Sobre ti"]].map(([k, t]) => `<button type="button" data-es-tab="${k}">${t}</button>`).join("")}</div><div id="es-ahora"><div id="es-ya"></div></div><div id="es-estrategia"></div><section id="es-oficina" class="tarjeta es es-of"></section>`);
    const h = sec("cj-pregunta"); h.classList.add("es"); $("es-ahora").append(h);
    h.querySelector("h2").textContent = "Habla con él"; h.querySelector(".ayuda").textContent = "Lo simple te lo contesta la app. Para lo demás, te preparo un texto con tus cuentas y tú lo pegas en la IA que uses.";
    h.querySelector(".ayuda").insertAdjacentHTML("afterend", '<div id="es-ideas" class="es-ideas"></div>'); $("cj-preguntar").className = "es-bot"; $("cj-pregunta").placeholder = "Escríbele…";
    const d = (id, t) => { const x = document.createElement("details"); x.id = "es-" + id; x.innerHTML = `<summary>${t}<small></small></summary><div class="cuerpo"></div>`; $("es-oficina").append(x); return x.lastElementChild; };
    d("exp", "Tu expediente").innerHTML = '<div id="es-hechos"></div><form id="es-nuevo" class="es-form"><label for="es-dato" class="oculto">Algo que deba saber</label><input id="es-dato" maxlength="240" placeholder="Algo que deba saber" autocomplete="off"><button type="submit" aria-label="Guardar en tu expediente">+</button></form>';
    d("dec", "Decisiones");
    d("topes", "Topes de la semana").append(sec("cj-reglas"), sec("cj-fuera"));
    $("es-topes").lastElementChild.insertAdjacentHTML("beforeend", `<form id="es-tope" class="es-tope"><label for="es-tope-cat" class="oculto">Categoría</label><select id="es-tope-cat">${CATEGORIAS.filter(c => !["Súper", "Transporte"].includes(c)).map(c => `<option>${c}</option>`).join("")}</select><label for="es-tope-m" class="oculto">Tope por semana</label><input id="es-tope-m" inputmode="decimal" autocomplete="off" placeholder="${signo()} por semana"><button type="submit" class="es-bot sec">Poner este tope</button></form><p class="g" style="margin-top:10px!important">Si un gasto se pasa del tope, la app te pide una razón antes de guardarlo.</p>`);
    d("notas", "Tus notas").append(sec("cj-nota")); sec("cj-nota").querySelector("h2").remove();
    $("cj-estado").hidden = true;
  },
  oficina() {
    const e = this.leer(), n = (id, t) => { $("es-" + id).querySelector("small").textContent = t; };
    $("es-hechos").innerHTML = `<ul class="es-exp">${e.exp.map(x => `<li${x.fuera ? ' class="fuera"' : ""}>${x.tema ? `<h3>${escapar(x.tema)}</h3>` : ""}<p>${escapar(x.texto)}</p><p class="${x.duda ? "duda" : "g"}">${x.duda ? "Sin confirmar · " : ""}${escapar(x.de || "")}, ${this.cuando(x.fecha)}</p>${x.duda && !x.fuera ? `<button type="button" data-es-exp="ok:${escapar(x.id)}">Es cierto</button>` : ""}<button type="button" data-es-exp="no:${escapar(x.id)}">${x.fuera ? "Deshacer" : "Ya no es así"}</button></li>`).join("") || '<li class="g">Vacío. Escribe abajo lo que deba saber de ti.</li>'}</ul>`; n("exp", String(e.exp.filter(x => !x.fuera).length));
    $("es-dec").lastElementChild.innerHTML = `<ul class="es-exp">${e.decisiones.map(x => `<li><h3>${escapar(x.texto)}</h3><p class="g">${this.cuando(x.fecha)} · ${escapar(x.fin || "En marcha")}</p></li>`).join("") || '<li class="g">Todavía no han decidido nada juntos.</li>'}</ul>`; n("dec", String(e.decisiones.length));
    const r = Vigilante.reglas().filter(x => Vigilante.estado(x).pasado).length; n("topes", r ? `${r} ${r === 1 ? "pasado" : "pasados"}` : Vigilante.reglas().length ? "Vas bien" : "");
    n("notas", String(Consejero.notas().length));
  },

  mostrar() {
    if ($("pantalla-consejero").hidden) return;
    document.querySelectorAll(".es-tabs button").forEach(b => b.setAttribute("aria-pressed", b.dataset.esTab === this.tab));
    ["ahora", "estrategia", "oficina"].forEach(k => { $("es-" + k).hidden = k !== this.tab; });
    try {
      if (this.tab === "ahora") { $("es-ya").innerHTML = this.ahora() + this.cuentaCon(); this.ideas(); }
      else if (this.tab === "estrategia") $("es-estrategia").innerHTML = this.estrategia();
      else this.oficina();
    } catch (x) {
      console.error(x);
      const d = { ahora: "es-ya", estrategia: "es-estrategia" }[this.tab]; if (d) $(d).innerHTML = '<section class="tarjeta es"><h2>No pude hacer la cuenta</h2><p class="g">Tus datos están bien. Revisa que tu cobro y tus deudas estén completos en Cobro y presupuesto.</p><button type="button" class="es-bot" data-es-tab="' + this.tab + '">Probar otra vez</button></section>';
    }
  },

  iniciar() {
    this.armar();
    const v = Consejero.mostrar; Consejero.mostrar = function () { const r = v.apply(this, arguments); Estratega.mostrar(); return r; };
    const r0 = Consejero.resumen; Consejero.resumen = function (p) { const t = r0.call(this, p), i = t.lastIndexOf("\nMi pregunta: "); let x = ""; try { x = Estratega.contexto(); } catch (e) { console.error(e); } return i < 0 || !x ? t : `${t.slice(0, i)}\n${x}\n${t.slice(i)}`; };
    window.addEventListener("movimientos-cambiaron", () => { Motor._k = null; });
    window.addEventListener("personaje-cambio", () => { if (this.tab === "ahora") this.mostrar(); });
    const m = $("pantalla-consejero");
    m.addEventListener("click", ev => {
      const b = ev.target.closest("button"), d = b && b.dataset; if (!b) return;
      if (d.esTab) { this.tab = d.esTab; this.mostrar(); window.scrollTo(0, 0); }
      else if (d.esOp) { this.sel = d.esOp; this.mostrar(); }
      else if (d.esElige) { const h = Motor.hueco(), e = this.leer(), o = Motor.decisiones().find(x => x.id === d.esElige); this.guardar({ actual: { id: o.id, fecha: h.f.fecha, estado: "va", no: (e.actual && e.actual.no) || [] }, decisiones: [{ id: Almacen.nuevoId(), fecha: hoy(), texto: o.titulo }, ...e.decisiones.filter(x => x.fin)] }); this.mostrar(); window.scrollTo(0, 0); }
      else if (d.esResp) this.responde(d.esResp);
      else if (d.esDi) this.di(d.esDi, !b.closest("#es-ideas"));
      else if ("esDebo" in d) Nav.ir("deudas");
      else if (d.esIr) Nav.ir(d.esIr);
      else if ("esAnota" in d) Nav.abrirHoja("registrar", "gasto");
      else if ("esCuales" in d) { this.cuales = !this.cuales; this.mostrar(); }
      else if (d.esVer) { this.ver = d.esVer; this.todo = false; this.mostrar(); }
      else if (d.esEstr) { const s = this.lista(0).find(x => x.id === d.esEstr), e = this.leer(); this.guardar({ estrategia: { id: s.id, fecha: hoy() }, decisiones: [{ id: Almacen.nuevoId(), fecha: hoy(), texto: "Estrategia: " + s.nombre, fin: "Elegida" }, ...e.decisiones] }); this.ver = null; this.mostrar(); Pantalla.aviso("Esta es tu estrategia", 2500); }
      else if (d.esQuitaTope) { this.guardar({ topes: Vigilante.reglas().filter(r => r.id !== d.esQuitaTope) }); Consejero.mostrar(); }
      else if ("esTodo" in d) { this.todo = true; this.mostrar(); }
      else if (d.esExp) { const i = d.esExp.indexOf(":"), k = d.esExp.slice(0, i), id = d.esExp.slice(i + 1); this.guardar({ exp: this.leer().exp.map(x => x.id !== id ? x : k === "ok" ? { ...x, duda: false } : { ...x, fuera: !x.fuera }) }); this.mostrar(); }
    });
    m.addEventListener("submit", ev => {
      if (ev.target.id === "es-tope") {
        ev.preventDefault(); const m = Entrada.num($("es-tope-m").value), c = $("es-tope-cat").value; if (!(m > 0)) return $("es-tope-m").focus();
        this.guardar({ topes: [...Vigilante.reglas().filter(r => r.id !== c), { id: c, nombre: c, categorias: [c], periodo: "semana", maxMonto: m }] }); $("es-tope-m").value = ""; Consejero.mostrar(); return Pantalla.aviso(`Tope puesto: ${dinero(m)} por semana en ${c}`, 3000);
      }
      if (ev.target.id !== "es-nuevo") return; ev.preventDefault();
      const t = $("es-dato").value.trim(); if (!t) return;
      this.guardar({ exp: [{ id: Almacen.nuevoId(), texto: t, de: "Lo escribiste tú", fecha: hoy() }, ...this.leer().exp] }); $("es-dato").value = ""; this.mostrar(); Pantalla.aviso("Guardado en tu expediente", 2500);
    });
    m.addEventListener("input", ev => { if (ev.target.id !== "es-gasto") return; this.gasto = Number(ev.target.value); $("es-gv").textContent = dineroCorto(this.gasto); clearTimeout(this._t); this._t = setTimeout(() => { const y = scrollY; this.mostrar(); window.scrollTo(0, y); $("es-gasto").focus({ preventScroll: true }); }, 180); });
  }
};
if (Datos.actual && !Sync.soloVer()) { try { Estratega.iniciar(); } catch (e) { console.error(e); } }
