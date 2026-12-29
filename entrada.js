/*
 * ENTRADA: lo que se ve la primera vez. Pregunta y arma los datos de la persona (nada viene escrito en el código).
 * Los pagos del mes van a "Pagos fijos", las deudas a "Mis deudas", el súper y el transporte se apartan cada semana.
 * También sirve para cambiar después cómo cobra (Datos fijos → Cambiar cómo cobro).
 */
const Entrada = {
  FIN: 7, solo: null, S: null,
  VACIO: { paso: 0, nombre: "", moneda: "", tipo: "", cada: "", neto: "", hora: "", horas: "", dias: 5, prox: "", d1: "15", d2: "30", tengo: "", pagos: [], deudas: [] },
  SUG: [["Casa", "mes"], ["Luz", "mes"], ["Agua", "mes"], ["Internet", "mes"], ["Teléfono", "mes"], ["Colegio", "mes"], ["Súper", "semana"], ["Transporte", "semana"]],

  num(s) { const n = Number(String(s == null ? "" : s).replace(/,/g, "").trim()); return isFinite(n) ? redondear(n) : NaN; },
  signo() { return this.S.moneda ? MONEDAS[this.S.moneda].signo : signo(); },
  dia(v) { const n = Number(v); return Number.isInteger(n) && n >= 1 && n <= 31; },

  // ---------- Armar los datos ----------
  cobro(S = this.S) {
    const man = Jornadas.sumarDias(hoy(), 1), c = { tipo: S.tipo, cada: S.tipo === "varia" ? "mes" : S.cada, monto: this.num(S.neto) };
    if (S.tipo === "varia") return { ...c, desde: hoy() };
    if (S.cada === "quin") {
      const [d1, d2] = [Number(S.d1), Number(S.d2)].sort((a, b) => a - b), q = { ...c, d1, d2 };
      let f = man; while (!Cobro._delMes(f, d1) && !Cobro._delMes(f, d2)) f = Jornadas.sumarDias(f, 1);
      return { ...q, desde: f };
    }
    const p = Jornadas.aFecha(S.prox), dia = p.getDate(), ultimo = new Date(p.getFullYear(), p.getMonth() + 1, 0).getDate();
    return { ...c, desde: S.prox, ancla: S.prox, ...(S.cada === "mes" ? { d1: dia === ultimo ? 31 : dia } : {}) };
  },

  ingresos(S = this.S) {
    const c = this.cobro(S), hora = S.tipo === "hora";
    const horas = hora ? this.num(S.horas) : 0, pago = hora ? this.num(S.hora) : 0, normales = Math.max(40, horas);
    const veces = S.tipo === "varia" ? 12 : Cobro.POR_ANO[S.cada], neto = redondear(c.monto * veces / 52), bruto = hora ? redondear(pago * horas) : neto;
    const dias = hora ? Number(S.dias) : 5, diaDeCobro = c.ancla && S.cada !== "mes" ? Jornadas.DIAS[Jornadas.aFecha(c.ancla).getDay()] : "viernes";
    return {
      cobro: c,
      ingresos: { pagoPorHora: pago, horasPorSemana: horas, brutoSemanal: bruto, netoSemanal: { monto: neto }, diaDeCobro, semanaMala: { netoMinimo: neto, netoMaximo: neto } },
      periodoDePago: { diaDeCobro, pagoPorHora: pago, horasNormales: normales, pagoHoraExtra: redondear(pago * 1.5), proporcionNeto: hora ? neto / bruto : 1,
        diasDeTrabajoPorSemana: dias, horasPorDia: hora ? horas / dias : 0, diasDeTrabajo: Jornadas.DIAS.slice(1).concat("domingo").slice(0, dias) }
    };
  },

  datos(S = this.S) {
    const ing = this.ingresos(S), semana = n => { const p = S.pagos.find(x => x.n === n && x.c === "semana" && !x.o); return p ? this.num(p.m) : 0; };
    const dias = ing.periodoDePago.diasDeTrabajoPorSemana;
    const gastoSemana = S.pagos.reduce((s, p) => s + this.num(p.m) * (p.c === "mes" ? 12 / 52 : 1), 0);
    const paso = S.moneda === "DOP" ? 500 : 50;
    return {
      version: 1, moneda: S.moneda, ...(S.ejemplo ? { ejemplo: true } : {}), ...ing,
      gastosFijos: [
        { id: "comida", nombre: "Súper", monto: semana("Súper"), frecuencia: "semanal" },
        { id: "transporte", nombre: "Transporte", monto: semana("Transporte"), frecuencia: "semanal", porDia: semana("Transporte") / dias, diasPorSemana: dias }
      ],
      deudasAtrasadas: [], colchon: { meta: Math.max(paso, Math.ceil(gastoSemana / paso) * paso) }, proteger_colchon: false,
      reglasDePrioridad: { nivel1: {}, nivel2: {}, recargos: {} },
      moverPagos: { horizonteDias: 30, chequeDisponible: { dia: ing.ingresos.diaDeCobro, retrasoDias: 0 }, pagos: {} }
    };
  },

  guardar(S = this.S) {
    const h = hoy(), ahora = Almacen.ahora(), datos = this.datos(S);
    if (!Almacen.guardarDatos(datos)) return false;
    Almacen.guardarDineroInicial({ monto: this.num(S.tengo), fecha: h, momento: ahora });
    if ((S.nombre || "").trim()) Almacen.guardar("avisosTel", { nombre: S.nombre.trim() });
    const n1 = [];
    S.pagos.forEach(p => {
      const nombre = p.n.trim(), monto = this.num(p.m), categoria = CATEGORIAS.includes(nombre) ? nombre : nombre === "Colegio" ? "Hijos" : "Otros";
      if (p.c === "mes") {
        const antes = new Set(Almacen.leerPagosPropios().map(x => x.id));
        Almacen.guardarPagoPropio({ nombre, grupo: "esencial", variable: nombre === "Luz", categoria, nota: "", versiones: [{ desde: h, monto, venceDia: Number(p.d) }], pausas: [], canceladoDesde: null });
        const nuevo = Almacen.leerPagosPropios().find(x => !antes.has(x.id));
        if (nuevo && nombre === "Casa") n1.push(nuevo.id);
      } else if (p.o || !["Súper", "Transporte"].includes(nombre)) {
        const desde = Cobro.semanal() && Cobro.c().ancla ? Cobro.c().ancla : Jornadas.sumarDias(Plan.claveSemana(), 7);
        const g = { nombre, monto, categoria, nota: "", fechaLimite: desde, tipo: "espera", enPartes: false, partes: 1, elegido: null, repite: { cada: "semana", desde, hasta: null } };
        Almacen.guardarPlaneado({ ...g, elegido: Planeados.materializar(g) });
      }
    });
    if (n1.length) Almacen.guardar("prioridad", { n1: [...n1, "transporte", "comida"] });
    S.deudas.forEach((d, i) => {
      const x = Almacen.guardarDeudaPropia({ nombre: d.n.trim(), monto: this.num(d.t), prioridad: i + 1 }), cuota = this.num(d.p);
      if (cuota > 0) {
        let f = h; while (!Cobro._delMes(f, Number(d.d))) f = Jornadas.sumarDias(f, 1);
        Almacen.guardarPlanDeuda({ deudaId: x.id, monto: cuota, frecuencia: "mensual", dia: Number(d.d), desde: f, hasta: null });
      }
    });
    Almacen.borrar("entrada");
    return true;
  },

  // Solo cambia cómo cobra: lo demás queda igual
  guardarCobro() {
    const ing = this.ingresos(), base = Datos.base;
    const datos = { ...base, ...ing, moverPagos: { ...(base.moverPagos || {}), chequeDisponible: { dia: ing.ingresos.diaDeCobro, retrasoDias: 0 } } };
    Almacen.leerCambiosDatos().filter(x => !x.deshecho && CAMPOS_DATOS.some(c => c.id === x.campo && c.seccion === "ingresos")).forEach(x => Almacen.marcarCambioDeshecho(x.id));
    return Almacen.guardarDatos(datos);
  },

  ejemplo(m) {
    const S = { ...JSON.parse(JSON.stringify(this.VACIO)), ejemplo: true, moneda: m };
    Object.assign(S, m === "USD"
      ? { tipo: "hora", cada: "dos", neto: "1450", hora: "22", horas: "40", prox: Jornadas.sumarDias(hoy(), 4), tengo: "1180",
          pagos: [{ n: "Casa", c: "mes", m: "950", d: "1" }, { n: "Luz", c: "mes", m: "85", d: "14" }, { n: "Teléfono", c: "mes", m: "60", d: "20" }, { n: "Súper", c: "semana", m: "110" }],
          deudas: [{ n: "Tarjeta", t: "1900", p: "75", d: "22" }] }
      : { tipo: "fijo", cada: "quin", neto: "16500", tengo: "14300",
          pagos: [{ n: "Casa", c: "mes", m: "9000", d: "30" }, { n: "Luz", c: "mes", m: "1850", d: "12" }, { n: "Internet", c: "mes", m: "1500", d: "20" }, { n: "Súper", c: "semana", m: "2400" }, { n: "Transporte", c: "semana", m: "600" }],
          deudas: [{ n: "Tarjeta", t: "18000", p: "1500", d: "22" }, { n: "Un primo", t: "5000", p: "1000", d: "5" }] });
    return S;
  },

  // ---------- Pantalla ----------
  din(id, v, et, grande) { return `<label class="en-ca"><span>${et}</span><span class="en-din${grande ? " en-gr" : ""}"><i>${this.signo()}</i><input id="${id}" inputmode="decimal" autocomplete="off" placeholder="0" value="${escapar(v)}"></span></label>`; },
  txt(id, v, et, ph, extra = "") { return `<label class="en-ca"><span>${et}</span><input id="${id}" autocomplete="off" placeholder="${ph}" value="${escapar(v)}" ${extra}></label>`; },
  ops(k, l) { return `<div class="en-op" role="group">${l.map(([v, t, s]) => `<button type="button" data-en-op="${k}" data-v="${v}" aria-pressed="${this.S[k] === v}"><span><b>${t}</b><small>${s}</small></span></button>`).join("")}</div>`; },

  PASOS: [
    s => `<div class="en-hola">${Poses.cartera("bien")}</div><div class="en-cab"><h1>Que tu dinero te rinda</h1><p>Anota lo que entra y lo que sale. Rinde te dice cuánto puedes gastar sin quedarte corto.</p></div>
      <p class="en-seg">Sin cuenta y sin correo. Tus datos se quedan en este teléfono.</p>${s.txt("en-nombre", s.S.nombre, "¿Cómo te llamas? (opcional)", "Tu nombre", 'maxlength="20"')}`,
    s => `<div class="en-cab"><h1>¿Con qué moneda manejas tu dinero?</h1><p>Toda la app usará esa.</p></div>${s.ops("moneda", [["DOP", "Peso dominicano", "RD$"], ["USD", "Dólar", "$"]])}`,
    s => `<div class="en-cab"><h1>¿Cómo te pagan?</h1><p>Con esto la app te muestra solo lo que necesitas.</p></div>${s.ops("tipo", [["fijo", "Sueldo fijo", "Siempre me llega casi lo mismo"], ["hora", "Por hora", "Depende de las horas que trabajo"], ["varia", "Varía", "Ventas, propinas, por mi cuenta"]])}`,
    s => s.S.tipo === "varia"
      ? `<div class="en-cab"><h1>¿Cuánto te entra en un mes flojo?</h1><p>La app cuenta con eso y nada más. Si entra más, lo anotas y se suma.</p></div>${s.din("en-neto", s.S.neto, "En un mes flojo", 1)}`
      : `<div class="en-cab"><h1>¿Cada cuánto cobras?</h1></div>${s.ops("cada", [["semana", "Cada semana", "Por ejemplo, todos los viernes"], ["dos", "Cada 2 semanas", "El mismo día, una semana sí y otra no"], ["quin", "2 veces al mes", "Por ejemplo, el 15 y el 30"], ["mes", "Una vez al mes", "El mismo día de cada mes"]])}`,
    s => { const S = s.S; return `<div class="en-cab"><h1>¿Cuánto te llega cada vez que cobras?</h1><p>Lo que recibes en la mano, después de descuentos.</p></div>${s.din("en-neto", S.neto, S.tipo === "hora" ? "En un cobro normal" : "Lo que te llega", 1)}
      ${S.tipo === "hora" ? `<div class="en-dos">${s.din("en-hora", S.hora, "Te pagan por hora")}${s.txt("en-horas", S.horas, "Horas por semana", "40", 'inputmode="decimal"')}</div>
        <label class="en-ca"><span>Días que trabajas por semana</span><select id="en-dias">${[1, 2, 3, 4, 5, 6, 7].map(n => `<option${Number(S.dias) === n ? " selected" : ""}>${n}</option>`).join("")}</select></label>
        <p class="en-nota">Si trabajas más o menos horas, la app ajusta tu próximo cobro.</p>` : ""}
      ${S.cada === "quin" ? `<div class="en-dos">${s.txt("en-d1", S.d1, "Primer día", "15", 'inputmode="numeric"')}${s.txt("en-d2", S.d2, "Segundo día", "30", 'inputmode="numeric"')}</div>`
        : `<label class="en-ca"><span>¿Cuándo es tu próximo cobro?</span><span class="en-fecha"><input id="en-prox" type="date" required min="${Jornadas.sumarDias(hoy(), 1)}" value="${escapar(S.prox)}"><i aria-hidden="true">Elige el día</i></span></label>`}`; },
    s => `<div class="en-cab"><h1>¿Cuánto dinero tienes hoy?</h1><p>Suma lo del banco y el efectivo. No tiene que ser exacto: se corrige después.</p></div>${s.din("en-tengo", s.S.tengo, "Tengo", 1)}`,
    s => `<div class="en-cab"><h1>¿Qué pagas siempre?</h1><p>Toca solo lo que tengas. Si no pagas casa o luz, no lo pongas.</p></div>
      <div class="en-ch">${s.SUG.filter(([n]) => !s.S.pagos.some(p => p.n === n && !p.o)).map(([n, c]) => `<button type="button" data-en-mas="${n}" data-c="${c}">+ ${n}</button>`).join("")}<button type="button" data-en-mas="" data-c="mes">+ Otro</button></div>
      ${s.S.pagos.map((p, i) => `<section class="en-ta"><div class="en-li"><h2>${escapar(p.o ? "Otro pago" : p.n)}</h2><button type="button" data-en-quita="pagos" data-i="${i}" aria-label="Quitar ${escapar(p.n || "este pago")}">Quitar</button></div>
        ${p.o ? s.txt("en-pn" + i, p.n, "Nombre", "Ej.: gimnasio", 'maxlength="40"') : ""}
        <div class="en-ch"><button type="button" data-en-cada="mes" data-i="${i}" aria-pressed="${p.c === "mes"}">Cada mes</button><button type="button" data-en-cada="semana" data-i="${i}" aria-pressed="${p.c === "semana"}">Cada semana</button></div>
        <div class="${p.c === "mes" ? "en-dos" : ""}">${s.din("en-pm" + i, p.m, "Monto")}${p.c === "mes" ? s.txt("en-pd" + i, p.d, "Día que vence", "1 a 31", 'inputmode="numeric"') : ""}</div></section>`).join("")}`,
    s => `<div class="en-cab"><h1>¿Debes dinero?</h1><p>Tarjetas, préstamos o a una persona. Si no debes, sigue adelante.</p></div>
      ${s.S.deudas.map((p, i) => `<section class="en-ta"><div class="en-li"><h2>Deuda</h2><button type="button" data-en-quita="deudas" data-i="${i}" aria-label="Quitar esta deuda">Quitar</button></div>
        ${s.txt("en-dn" + i, p.n, "¿A quién o qué?", "Ej.: tarjeta", 'maxlength="40"')}${s.din("en-dt" + i, p.t, "Cuánto debes en total")}
        <div class="en-dos">${s.din("en-dp" + i, p.p, "Pagas al mes")}${s.txt("en-dd" + i, p.d, "Día que vence", "1 a 31", 'inputmode="numeric"')}</div></section>`).join("")}
      <button type="button" class="en-b en-w" data-en-deuda>+ Agregar una deuda</button>`
  ],

  leer() {
    const S = this.S, v = id => document.getElementById("en-" + id);
    ["nombre", "neto", "hora", "horas", "dias", "prox", "d1", "d2", "tengo"].forEach(k => { if (v(k)) S[k] = v(k).value; });
    S.pagos.forEach((p, i) => { if (v("pm" + i)) p.m = v("pm" + i).value; if (v("pd" + i)) p.d = v("pd" + i).value; if (v("pn" + i)) p.n = v("pn" + i).value; });
    S.deudas.forEach((p, i) => { if (v("dn" + i)) { p.n = v("dn" + i).value; p.t = v("dt" + i).value; p.p = v("dp" + i).value; p.d = v("dd" + i).value; } });
    if (!this.solo) Almacen.guardar("entrada", S); // si cierras a la mitad, sigue donde ibas
  },

  valida() {
    this.leer();
    const S = this.S, n = S.paso, mal = (v, cero) => !(cero ? this.num(v) >= 0 : this.num(v) > 0) || this.num(v) > MONTO_MAX, varia = S.tipo === "varia";
    if (n === 1 && !S.moneda) return "Elige una moneda.";
    if (n === 2 && !S.tipo) return "Elige cómo te pagan.";
    if (n === 3 && !varia && !S.cada) return "Elige cada cuánto cobras.";
    if ((n === 4 || (n === 3 && varia)) && mal(S.neto)) return "Escribe el monto con números.";
    if (n === 4 && S.tipo === "hora") {
      if (mal(S.hora) || mal(S.horas)) return "Escribe cuánto te pagan por hora y tus horas.";
      if (this.num(S.horas) > Number(S.dias) * 24) return "Esas horas no caben en esos días.";
      const bruto = this.num(S.hora) * this.num(S.horas) * 52 / Cobro.POR_ANO[S.cada], r = this.num(S.neto) / bruto;
      if (r > 1.05 || r < 0.3) return `Con esas horas ganarías ${this.signo()}${Math.round(bruto).toLocaleString("en-US")} antes de descuentos. Revisa el monto, el pago por hora o las horas.`;
    }
    if (n === 4 && S.cada === "quin" && (!this.dia(S.d1) || !this.dia(S.d2) || Number(S.d1) === Number(S.d2))) return "Escribe dos días distintos, del 1 al 31.";
    if (n === 4 && S.cada !== "quin") {
      if (!(S.prox > hoy())) return "Elige una fecha desde mañana.";
      if (Jornadas.diasEntre(hoy(), S.prox) > { semana: 7, dos: 14, mes: 31 }[S.cada]) return `Si cobras ${Cobro.NOMBRES[S.cada]}, tu próximo cobro no puede estar tan lejos.`;
    }
    if (n === 5 && (String(S.tengo).trim() === "" || mal(S.tengo, 1))) return "Escribe cuánto tienes. Si no tienes nada, pon 0.";
    if (n === 6) for (const p of S.pagos) { if (!p.n.trim()) return "Ponle nombre a cada pago."; if (mal(p.m)) return `Falta el monto de ${p.n}.`; if (p.c === "mes" && !this.dia(p.d)) return `¿Qué día vence ${p.n}? Del 1 al 31.`; }
    if (n === 7) for (const p of S.deudas) {
      if (!p.n.trim() || mal(p.t)) return "Escribe a quién le debes y cuánto.";
      if (String(p.p).trim() !== "" && mal(p.p, 1)) return `Revisa lo que pagas al mes en ${p.n}.`;
      if (this.num(p.p) > 0 && !this.dia(p.d)) return `¿Qué día vence ${p.n}? Del 1 al 31.`;
    }
    return "";
  },

  pinta() {
    const n = this.S.paso, fin = this.solo ? 4 : this.FIN, ultimo = n === fin || (this.solo && n === 3 && this.S.tipo === "varia");
    const vacio = (n === 6 && !this.S.pagos.length) || (n === 7 && !this.S.deudas.length);
    $("pantalla-primera").innerHTML = `${n ? `<div class="en-top"><button type="button" data-en-atras aria-label="Volver">‹</button><div class="en-pr" role="progressbar" aria-label="Avance" aria-valuemin="0" aria-valuenow="${n}" aria-valuemax="${fin}"><i style="width:${n / fin * 100}%"></i></div></div>` : ""}
      <div class="en-cu">${this.PASOS[n](this)}</div>
      <div class="en-pie"><p class="error" id="en-error" role="alert"></p>
        <button type="button" class="en-b" data-en-sig>${n === 0 ? "Empezar" : this.solo && ultimo ? "Guardar" : vacio ? "No tengo, seguir" : ultimo ? "Ver cuánto puedo gastar" : "Seguir"}</button>
        ${n === 0 ? `<button type="button" class="en-b en-l" data-en-eje>Ver con datos inventados</button><button type="button" class="en-b en-l" data-en-resp>Ya tengo un respaldo</button><div id="en-caja"></div>` : ""}</div>`;
  },

  caja(tipo) {
    $("en-caja").innerHTML = tipo === "eje"
      ? `<section class="en-ta"><h2>¿En qué moneda?</h2><button type="button" class="en-b en-w" data-en-ejm="DOP">Peso dominicano</button><button type="button" class="en-b en-w" data-en-ejm="USD">Dólar</button></section>`
      : `<section class="en-ta"><h2>Recuperar un respaldo</h2><p class="en-nota">Elige tu archivo. Antes de cargarlo te digo qué trae.</p>
          <label class="en-b en-w en-arch">Elegir archivo<input id="cargar-primera" type="file"></label>
          <details><summary>O pega un respaldo copiado</summary><textarea id="pegar-primera" class="texto-respaldo" aria-label="Pega aquí el texto del respaldo" rows="4"></textarea><button type="button" id="revisar-primera" class="en-b en-w">Revisar lo pegado</button></details>
          <div id="primera-revision" class="revision" hidden></div></section>`;
    if (tipo === "resp") { Respaldo.conectarSelector("cargar-primera", "primera-revision"); Respaldo.conectarPegado("pegar-primera", "revisar-primera", "primera-revision"); }
    $("en-caja").scrollIntoView({ block: "nearest" });
  },

  abrir(solo = null) {
    this.solo = solo;
    const b = solo ? null : Almacen.leer("entrada");
    this.S = { ...JSON.parse(JSON.stringify(this.VACIO)), ...(b && typeof b.paso === "number" ? b : {}) };
    if (solo) {
      const c = Cobro.c(), i = Datos.actual.ingresos, p = Datos.actual.periodoDePago || {}, prox = Jornadas.periodoProximoCheque().cobro;
      Object.assign(this.S, { paso: 2, moneda: Datos.base.moneda || "USD", tipo: c.tipo, cada: c.cada, neto: String(c.monto || ""), hora: i.pagoPorHora ? String(i.pagoPorHora) : "", horas: i.horasPorSemana ? String(i.horasPorSemana) : "",
        dias: p.diasDeTrabajoPorSemana || 5, prox: prox > hoy() ? prox : "", d1: String(c.d1 || 15), d2: String(c.d2 || 30) });
    }
    document.querySelectorAll("main.contenedor").forEach(x => { x.hidden = true; });
    if ($("nav")) $("nav").classList.add("en-oculto");
    $("pantalla-primera").hidden = false;
    this.pinta(); scrollTo(0, 0);
    if (this._listo) return; this._listo = true;
    const P = $("pantalla-primera");
    P.addEventListener("input", e => { if (e.target.id.startsWith("en-")) this.leer(); });
    P.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches("input")) { e.preventDefault(); P.querySelector("[data-en-sig]").click(); } });
    P.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return; const d = b.dataset, S = this.S, h = k => k in d;
      const foco = id => { const x = document.getElementById(id); if (x) x.focus(); };
      if (h("enSig")) {
        const m = this.valida(); if (m) return ($("en-error").textContent = m);
        const varia = S.tipo === "varia", ultimo = S.paso === (this.solo ? 4 : this.FIN) || (this.solo && S.paso === 3 && varia);
        if (ultimo) { if (!(this.solo ? this.guardarCobro() : this.guardar())) return ($("en-error").textContent = "No se pudo guardar en este teléfono. Revisa que no estés en modo privado."); return location.reload(); }
        S.paso += S.paso === 3 && varia ? 2 : 1; this.pinta(); this.leer(); scrollTo(0, 0);
      } else if (h("enAtras")) {
        this.leer(); if (this.solo && S.paso === 2) return location.reload();
        S.paso -= S.paso === 5 && S.tipo === "varia" ? 2 : 1; this.pinta(); scrollTo(0, 0);
      } else if (h("enOp")) { this.leer(); S[d.enOp] = d.v; this.leer(); this.pinta(); P.querySelector(`[data-en-op][data-v="${d.v}"]`).focus(); }
      else if (h("enEje")) this.caja("eje");
      else if (h("enResp")) this.caja("resp");
      else if (h("enEjm")) { if (this.guardar(this.ejemplo(d.enEjm))) location.reload(); else $("en-error").textContent = "No se pudo guardar en este teléfono."; }
      else if (h("enMas")) { this.leer(); S.pagos.push({ n: d.enMas, o: !d.enMas, c: d.c, m: "", d: "" }); this.pinta(); foco((d.enMas ? "en-pm" : "en-pn") + (S.pagos.length - 1)); }
      else if (h("enDeuda")) { this.leer(); S.deudas.push({ n: "", t: "", p: "", d: "" }); this.pinta(); foco("en-dn" + (S.deudas.length - 1)); }
      else if (h("enQuita")) { this.leer(); S[d.enQuita].splice(Number(d.i), 1); this.pinta(); this.leer(); }
      else if (h("enCada")) { this.leer(); S.pagos[Number(d.i)].c = d.enCada; this.pinta(); }
    });
  }
};
