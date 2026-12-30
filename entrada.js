/*
 * ENTRADA: lo que se ve la primera vez. Pregunta y arma los datos de la persona (nada viene escrito en el código).
 * Los pagos del mes van a "Pagos fijos", las deudas a "Debo", el súper y el transporte se apartan cada semana.
 * También sirve para cambiar después cómo cobra (Cobro y presupuesto → Cambiar cómo cobro).
 */
const Entrada = {
  FIN: 7, solo: null, S: null,
  VACIO: { paso: 0, nombre: "", moneda: "", tipo: "", cada: "", neto: "", hora: "", horas: "", dias: 5, prox: "", d1: "15", d2: "30", tengo: "", sep: false, ctas: [], pagos: [], deudas: [] },
  CTAS: [["efectivo", "Efectivo"], ["banco", "Banco"], ["ahorro", "Ahorros"]], // lo que se ofrece al separar; se cambia el nombre después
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
      deudasAtrasadas: [], colchon: { meta: Math.max(paso, Math.ceil(gastoSemana / paso) * paso) }, proteger_colchon: true,
      reglasDePrioridad: { nivel1: {}, nivel2: {}, recargos: {} },
      moverPagos: { horizonteDias: 30, chequeDisponible: { dia: ing.ingresos.diaDeCobro, retrasoDias: 0 }, pagos: {} }
    };
  },

  // Las cuentas con algo escrito (0 también vale). Lo vacío no se crea
  ctas(S = this.S) { return S.sep ? S.ctas.filter(c => String(c.m).trim() !== "") : []; },
  tengo(S = this.S) { return S.sep ? redondear(this.ctas(S).filter(c => c.t !== "ahorro").reduce((s, c) => s + (this.num(c.m) || 0), 0)) : this.num(S.tengo); },
  guardarCuentas(S, h, ahora) {
    const l = this.ctas(S), tc = S.deudas.filter(d => d.tc); if (!l.length && !tc.length) return;
    const pr = l.find(c => c.t === "banco") || l.find(c => c.t !== "ahorro"), base = { momento: ahora, desde: h };
    if (pr) l.forEach(c => Cuentas.guardar({ nombre: c.n.trim(), tipo: c.t, enTengo: c.t !== "ahorro", principal: c === pr, base: this.num(c.m), ...base })); else Cuentas.estrenar("");
    tc.forEach(d => Cuentas.guardar({ nombre: d.n.trim(), tipo: "credito", pago: Number(d.d), corte: Number(d.c) || null, pagoViejo: this.num(d.p) || 0, limite: 0, base: this.num(d.t) || 0, ...base }));
  },

  guardar(S = this.S) {
    const h = hoy(), ahora = Almacen.ahora(), datos = this.datos(S);
    if (!Almacen.guardarDatos(datos)) return false;
    Almacen.guardarDineroInicial({ monto: this.tengo(S), fecha: h, momento: ahora });
    this.guardarCuentas(S, h, ahora);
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
    S.deudas.filter(d => !d.tc).forEach((d, i) => {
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
      ? { tipo: "hora", cada: "dos", neto: "1450", hora: "22", horas: "40", prox: Jornadas.sumarDias(hoy(), 4), tengo: "1180", sep: true, ctas: [{ t: "efectivo", n: "Efectivo", m: "130" }, { t: "banco", n: "Banco", m: "1050" }, { t: "ahorro", n: "Ahorros", m: "300" }],
          pagos: [{ n: "Casa", c: "mes", m: "950", d: "1" }, { n: "Luz", c: "mes", m: "85", d: "14" }, { n: "Teléfono", c: "mes", m: "60", d: "20" }, { n: "Súper", c: "semana", m: "110" }],
          deudas: [{ n: "Visa", tc: true, t: "1900", p: "75", d: "22", c: "2" }] }
      : { tipo: "fijo", cada: "quin", neto: "16500", tengo: "14300", sep: true, ctas: [{ t: "efectivo", n: "Efectivo", m: "1500" }, { t: "banco", n: "Banco", m: "12800" }, { t: "ahorro", n: "Ahorros", m: "3000" }],
          pagos: [{ n: "Casa", c: "mes", m: "9000", d: "30" }, { n: "Luz", c: "mes", m: "1850", d: "12" }, { n: "Internet", c: "mes", m: "1500", d: "20" }, { n: "Súper", c: "semana", m: "2400" }, { n: "Transporte", c: "semana", m: "600" }],
          deudas: [{ n: "Visa", tc: true, t: "18000", p: "1500", d: "22", c: "2" }, { n: "Un primo", t: "5000", p: "1000", d: "5" }] });
    return S;
  },

  // ---------- Pantalla ----------
  din(id, v, et, grande) { return `<label class="en-ca"><span>${et}</span><span class="en-din${grande ? " en-gr" : ""}"><i>${this.signo()}</i><input id="${id}" inputmode="decimal" autocomplete="off" placeholder="0" value="${escapar(v)}"></span></label>`; },
  txt(id, v, et, ph, extra = "") { return `<label class="en-ca"><span>${et}</span><input id="${id}" autocomplete="off" placeholder="${ph}" value="${escapar(v)}" ${extra}></label>`; },
  ops(k, l) { return `<div class="en-op" role="group">${l.map(([v, t, s]) => `<button type="button" data-en-op="${k}" data-v="${v}" aria-pressed="${this.S[k] === v}"><span><b>${t}</b><small>${s}</small></span></button>`).join("")}</div>`; },

  // Lo que dice la bienvenida: solo cosas que la app hace de verdad
  AYUDA: [
    ['<path d="M4 7.5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 7.500V6.500a2 2 0 0 1 2-2h10"/><path d="M16 13.500h.1"/>', "Saber cuánto puedes gastar", "Sin tocar lo de tus pagos"],
    ['<rect x="4" y="5.500" width="16" height="14" rx="3"/><path d="M4 10h16M8.500 3.500v4M15.500 3.500v4"/>', "Ver si te va a faltar", "Los próximos 3 meses, día por día"],
    ['<path d="M4 7l6 6 4-4 6 7"/><path d="M20 11v5h-5"/>', "Salir de tus deudas", "Cuál pagar primero y cuándo terminas"],
    ['<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.500"/>', "Guardar poco a poco", "Para emergencias y lo que quieres comprar"]
  ],
  lista(l) { return `<ul class="en-ayu">${l.map(([i, t, x]) => `<li><i aria-hidden="true">${/^\d$/.test(i) ? i : `<svg viewBox="0 0 24 24">${i}</svg>`}</i><span><b>${t}</b><small>${x}</small></span></li>`).join("")}</ul>`; },

  // ---------- Instalar antes de llenar nada ----------
  // En iPhone, el ícono de inicio guarda sus datos aparte de Safari: lo que se llena en Safari no pasa al ícono.
  _app: null, _tras: null, // _app: el permiso de Chrome para instalar; _tras: qué seguía ("sig" o "resp") mientras se ve la pantalla de instalar
  movil() {
    const u = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1);
    if (navigator.standalone || matchMedia("(display-mode: standalone)").matches) return "";
    if (ios && (!/Safari\//.test(u) || /Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|GSA\//.test(u))) return "dentro";
    if (ios) return /iPhone|iPod/.test(u) && !/CriOS|FxiOS|EdgiOS|OPT\/|DuckDuckGo/.test(u) ? "iphone" : "otro"; // los dibujos son del Safari del iPhone
    return /Android/.test(u) ? "android" : "";
  },
  // Dibujos de los menús del iPhone (hechos aquí, no son capturas), con un anillo azul en lo que hay que tocar
  DIB: {
    raya: '<path d="M4 7h16M4 12h16M4 17h10"/>', comp: '<path d="M8 10H6v10h12V10h-2M12 15V3.500M8.500 7 12 3.500 15.500 7"/>', mas: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.500v7M8.500 12h7"/>',
    atras: '<path d="M14.500 5 8 12l6.500 7"/>', ade: '<path d="M9.500 5 16 12l-6.500 7"/>', recarga: '<path d="M19 12a7 7 0 1 1-2.500-5.400M17 3v4h-4"/>', pest: '<rect x="4" y="8" width="12" height="12" rx="3"/><path d="M8 8V6.500A2.500 2.500 0 0 1 10.500 4h7A2.500 2.500 0 0 1 20 6.500v7a2.500 2.500 0 0 1-2.500 2.500H16"/>',
    marca: '<path d="M7 4h10v16l-5-4-5 4z"/>', libro: '<path d="M12 6.500C10 5 7 5 4 5.500V18c3-.5 6-.5 8 1 2-1.500 5-1.500 8-1V5.500C17 5 14 5 12 6.500zM12 6.500V19"/>', busca: '<path d="M14 20H6V4h12v7"/><circle cx="15.500" cy="15.500" r="2.500"/><path d="m17.500 17.500 2.500 2.500M9 8h6"/>'
  },
  dib(k) { return `<svg viewBox="0 0 24 24">${this.DIB[k]}</svg>`; },
  pasosSafari() {
    const D = k => this.dib(k), v = /Version\/(\d+)/.exec(navigator.userAgent), viejo = v && Number(v[1]) < 26;
    const fila = (k, t, x) => `<div class="si-f${x ? " si-toca" : ""}">${D(k)}<span>${t}</span></div>`, dib = (c, h) => `<div class="si ${c}" aria-hidden="true">${h}</div>`;
    const barra = viejo
      ? [["Toca Compartir", "Abajo, en el centro: el cuadro con una flecha hacia arriba", dib("si-vieja", `<i>${D("atras")}</i><i>${D("ade")}</i><i class="si-toca">${D("comp")}</i><i>${D("libro")}</i><i>${D("pest")}</i>`)]]
      : [["Toca las rayitas", "Abajo, al lado de la dirección", dib("si-barra", `<i>${D("atras")}</i><b><i class="si-toca">${D("raya")}</i><span>${escapar(location.hostname || "bysleyer.github.io")}</span>${D("recarga")}</b><i>${D("pest")}</i>`)],
        ["Toca Compartir", "Es el cuadro con una flecha hacia arriba", dib("si-menu", fila("comp", "Compartir", 1) + fila("marca", "Agregar a Marcadores"))]];
    const l = [...barra,
      ["Baja y toca Agregar a Inicio", "Si no sale, toca primero “Ver más”", dib("si-lista", fila("busca", "Buscar en la página") + fila("mas", "Agregar a Inicio", 1))],
      ["Toca Agregar", "Arriba, a la derecha", dib("si-agrega", `<span>Agregar a Inicio</span><b class="si-toca">Agregar</b>`)],
      ["Abre Rinde desde su ícono", "Ahí empiezas. Aquí no llenes nada", dib("si-icono", `<div class="si-toca"><img src="iconos/icono-180.png" alt=""></div><span>Rinde</span>`)]];
    return `<ol class="en-pasos">${l.map(([t, x, d], i) => `<li><div class="en-paso"><i aria-hidden="true">${i + 1}</i><span><b>${t}</b><small>${x}</small></span></div>${d}</li>`).join("")}</ol>
      <details class="en-dist"><summary>¿Tu Safari se ve distinto?</summary><p>Lo que buscas es <b>Compartir</b> ${D("comp")}. Puede estar a la vista en la barra o dentro de los tres puntos. Cuando lo toques, sigue en “Agregar a Inicio”.</p></details>`;
  },
  instala() {
    const m = this.movil(), abre = ["3", "Abre Rinde desde su ícono", "Ahí empiezas. Aquí no llenes nada"];
    const l = m === "otro" ? [["1", "Toca Compartir", "El cuadro con una flecha hacia arriba. Si no lo ves, busca en los tres puntos"], ["2", "Elige Agregar a Inicio", "Si no sale, baja en la lista"], abre]
      : m === "dentro" ? [["1", "Abre esta página en Safari", "Busca los tres puntos o la brújula y elige abrir en el navegador"], ["2", "Toca Empezar otra vez", "Ahí te enseño con dibujos cómo ponerla en tu pantalla de inicio"]]
      : this._app ? [["1", "Toca Instalar Rinde", "Tu teléfono te pide permiso"], ["2", "Abre Rinde desde su ícono", "Ahí empiezas"]]
      : [["1", "Toca los tres puntos del navegador", "Arriba a la derecha"], ["2", "Elige Instalar o Agregar a la pantalla principal", "El nombre cambia según el teléfono"], abre];
    return `<div class="en-top"><button type="button" data-en-atras aria-label="Volver">‹</button></div>
      <div class="en-cu"><div class="en-cab"><h1>Primero, ponla en tu pantalla de inicio</h1><p>${m === "android" ? "Así la abres como las demás apps y te puede avisar de tus pagos." : "Hazlo antes de llenar tus datos: <b>lo que anotes aquí no pasa al ícono.</b>"}</p></div>${m === "iphone" ? this.pasosSafari() : this.lista(l)}</div>
      <div class="en-pie">${m === "android" && this._app ? '<button type="button" class="en-b" data-en-app>Instalar Rinde</button>' : ""}
        <button type="button" class="en-b en-l" data-en-sigue>Seguir aquí sin instalar</button>${m === "android" ? "" : '<p class="en-nota en-ce">Si sigues aquí y pasas días sin entrar, el iPhone puede borrar lo que anotaste.</p>'}</div>`;
  },

  PASOS: [
    s => `<div class="en-hola">${Poses.cartera("bien")}</div><div class="en-cab"><h1>Que tu dinero te rinda</h1><p>Tú anotas lo que entra y lo que sale. Rinde hace las cuentas y te ayuda a:</p></div>
      ${s.lista(s.AYUDA)}<p class="en-seg">Sin cuenta, sin correo y sin conectar tu banco. Tus datos se quedan en este teléfono.</p>`,
    s => `<div class="en-cab"><h1>¿Con qué moneda manejas tu dinero?</h1><p>Toda la app usará esa.</p></div>${s.ops("moneda", [["DOP", "Peso dominicano", "RD$"], ["USD", "Dólar", "$"]])}${s.txt("en-nombre", s.S.nombre, "¿Cómo te llamas? (opcional)", "Tu nombre", 'maxlength="20"')}`,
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
    s => `<div class="en-cab"><h1>¿Cuánto dinero tienes hoy?</h1><p>No tiene que ser exacto: se corrige después.</p></div>
      <div class="en-ch" role="group" aria-label="Cómo lo anotas"><button type="button" data-en-sep="0" aria-pressed="${!s.S.sep}">Todo junto</button><button type="button" data-en-sep="1" aria-pressed="${!!s.S.sep}">Separado por cuenta</button></div>
      ${s.S.sep ? `<p class="en-nota">Llena solo las que tengas. Después puedes agregar más o cambiarles el nombre.</p>${s.S.ctas.map((c, i) => `${c.o ? `<div class="en-dos">${s.txt("en-cn" + i, c.n, "Otra cuenta", "Ej.: otro banco", 'maxlength="24"')}${s.din("en-cm" + i, c.m, "Cuánto hay")}</div>` : s.din("en-cm" + i, c.m, { efectivo: "En efectivo", banco: "En el banco", ahorro: "Ahorros (aparte: no se cuentan para gastar)" }[c.t])}`).join("")}
        <button type="button" class="en-b en-w" data-en-cta>+ Otra cuenta</button><p class="en-nota" id="en-suma">${s.suma()}</p>` : `<p class="en-nota">Suma lo del banco y el efectivo.</p>${s.din("en-tengo", s.S.tengo, "Tengo", 1)}`}`,
    s => `<div class="en-cab"><h1>¿Qué pagas siempre?</h1><p>Toca solo lo que tengas. Si no pagas casa o luz, no lo pongas.</p></div>
      <div class="en-ch">${s.SUG.filter(([n]) => !s.S.pagos.some(p => p.n === n && !p.o)).map(([n, c]) => `<button type="button" data-en-mas="${n}" data-c="${c}">+ ${n}</button>`).join("")}<button type="button" data-en-mas="" data-c="mes">+ Otro</button></div>
      ${s.S.pagos.map((p, i) => `<section class="en-ta"><div class="en-li"><h2>${escapar(p.o ? "Otro pago" : p.n)}</h2><button type="button" data-en-quita="pagos" data-i="${i}" aria-label="Quitar ${escapar(p.n || "este pago")}">Quitar</button></div>
        ${p.o ? s.txt("en-pn" + i, p.n, "Nombre", "Ej.: gimnasio", 'maxlength="40"') : ""}
        <div class="en-ch"><button type="button" data-en-cada="mes" data-i="${i}" aria-pressed="${p.c === "mes"}">Cada mes</button><button type="button" data-en-cada="semana" data-i="${i}" aria-pressed="${p.c === "semana"}">Cada semana</button></div>
        <div class="${p.c === "mes" ? "en-dos" : ""}">${s.din("en-pm" + i, p.m, "Monto")}${p.c === "mes" ? s.txt("en-pd" + i, p.d, "Día que vence", "1 a 31", 'inputmode="numeric"') : ""}</div></section>`).join("")}`,
    s => `<div class="en-cab"><h1>¿Tienes tarjetas de crédito o deudas?</h1><p>La tarjeta agrégala aunque hoy no debas nada. Si no tienes, sigue adelante.</p></div>
      ${s.S.deudas.map((p, i) => p.tc ? `<section class="en-ta"><div class="en-li"><h2>Tarjeta de crédito</h2><button type="button" data-en-quita="deudas" data-i="${i}" aria-label="Quitar esta tarjeta">Quitar</button></div>
        ${s.txt("en-dn" + i, p.n, "Un nombre para reconocerla", "Ej.: Visa azul", 'maxlength="24"')}
        <div class="en-dos">${s.txt("en-dd" + i, p.d, "La pagas el día", "1 a 31", 'inputmode="numeric"')}${s.txt("en-dc" + i, p.c || "", "Corta el día (opcional)", "1 a 31", 'inputmode="numeric"')}</div>
        <div class="en-dos">${s.din("en-dt" + i, p.t, "Lo que debes hoy")}${s.din("en-dp" + i, p.p, "Le pagas al mes")}</div>
        <p class="en-nota">El corte es el día que el banco cierra la cuenta del mes. Nunca te pedimos el número, la clave ni el código.</p></section>` : `<section class="en-ta"><div class="en-li"><h2>Deuda</h2><button type="button" data-en-quita="deudas" data-i="${i}" aria-label="Quitar esta deuda">Quitar</button></div>
        ${s.txt("en-dn" + i, p.n, "¿A quién o qué?", "Ej.: préstamo", 'maxlength="40"')}${s.din("en-dt" + i, p.t, "Cuánto debes en total")}
        <div class="en-dos">${s.din("en-dp" + i, p.p, "Pagas al mes")}${s.txt("en-dd" + i, p.d, "Día que vence", "1 a 31", 'inputmode="numeric"')}</div></section>`).join("")}
      <button type="button" class="en-b en-w" data-en-deuda="tc">+ Agregar una tarjeta de crédito</button><button type="button" class="en-b en-w" data-en-deuda>+ Agregar otra deuda</button>`
  ],

  suma() { const n = this.tengo(); return n > 0 ? `Tienes ${this.signo()}${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} para usar` : ""; },

  leer() {
    const S = this.S, v = id => document.getElementById("en-" + id);
    ["nombre", "neto", "hora", "horas", "dias", "prox", "d1", "d2", "tengo"].forEach(k => { if (v(k)) S[k] = v(k).value; });
    S.pagos.forEach((p, i) => { if (v("pm" + i)) p.m = v("pm" + i).value; if (v("pd" + i)) p.d = v("pd" + i).value; if (v("pn" + i)) p.n = v("pn" + i).value; });
    S.deudas.forEach((p, i) => { if (v("dn" + i)) { p.n = v("dn" + i).value; p.t = v("dt" + i).value; p.p = v("dp" + i).value; p.d = v("dd" + i).value; if (p.tc) p.c = v("dc" + i).value; } });
    S.ctas.forEach((c, i) => { if (v("cm" + i)) c.m = v("cm" + i).value; if (v("cn" + i)) c.n = v("cn" + i).value; });
    if ($("en-suma")) $("en-suma").textContent = this.suma();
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
    const repite = l => l.map(x => x.trim().toLowerCase()).find((x, i, t) => x && t.indexOf(x) !== i);
    if (n === 5 && S.sep) {
      const l = this.ctas(); if (!l.some(c => c.t !== "ahorro")) return "Escribe cuánto hay en efectivo o en el banco. Si no tienes nada, pon 0.";
      for (const c of l) { if (!c.n.trim()) return "Ponle nombre a la otra cuenta."; if (mal(c.m, 1)) return `Escribe con números lo que hay en ${c.n}.`; }
      if (repite(l.map(c => c.n))) return "Dos cuentas tienen el mismo nombre. Cámbiale el nombre a una.";
    }
    if (n === 5 && !S.sep && (String(S.tengo).trim() === "" || mal(S.tengo, 1))) return "Escribe cuánto tienes. Si no tienes nada, pon 0.";
    if (n === 6) for (const p of S.pagos) { if (!p.n.trim()) return "Ponle nombre a cada pago."; if (mal(p.m)) return `Falta el monto de ${p.n}.`; if (p.c === "mes" && !this.dia(p.d)) return `¿Qué día vence ${p.n}? Del 1 al 31.`; }
    if (n === 7 && repite([...this.ctas(), ...S.deudas.filter(d => d.tc)].map(x => x.n))) return "Ponle a la tarjeta un nombre distinto al de tus cuentas y otras tarjetas.";
    if (n === 7) for (const p of S.deudas) {
      if (p.tc) {
        if (!p.n.trim()) return "Ponle un nombre a la tarjeta.";
        if (!this.dia(p.d)) return `¿Qué día pagas ${p.n}? Del 1 al 31.`;
        if (String(p.c || "").trim() !== "" && !this.dia(p.c)) return `El corte de ${p.n} es un día, del 1 al 31. Si no lo sabes, déjalo vacío.`;
        if (String(p.t).trim() !== "" && mal(p.t, 1)) return `Escribe con números lo que debes en ${p.n}.`;
        if (this.num(p.t) > 0 && mal(p.p)) return `¿Cuánto le pagas al mes a lo que debes en ${p.n}?`;
        continue;
      }
      if (!p.n.trim() || mal(p.t)) return "Escribe a quién le debes y cuánto.";
      if (String(p.p).trim() !== "" && mal(p.p, 1)) return `Revisa lo que pagas al mes en ${p.n}.`;
      if (this.num(p.p) > 0 && !this.dia(p.d)) return `¿Qué día vence ${p.n}? Del 1 al 31.`;
    }
    return "";
  },

  pinta() {
    if (this._tras) { $("pantalla-primera").innerHTML = this.instala(); return; }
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
        if (!S.paso && this.movil()) { this._tras = "sig"; this.pinta(); return scrollTo(0, 0); }
        const m = this.valida(); if (m) return ($("en-error").textContent = m);
        const varia = S.tipo === "varia", ultimo = S.paso === (this.solo ? 4 : this.FIN) || (this.solo && S.paso === 3 && varia);
        if (ultimo) { if (!(this.solo ? this.guardarCobro() : this.guardar())) return ($("en-error").textContent = "No se pudo guardar en este teléfono. Revisa que no estés en modo privado."); return location.reload(); }
        S.paso += S.paso === 3 && varia ? 2 : 1; this.pinta(); this.leer(); scrollTo(0, 0);
      } else if (h("enApp")) {
        const x = this._app; this._app = null; x.prompt(); x.userChoice.then(() => { if (this._tras) this.pinta(); });
      } else if (h("enSigue")) {
        Terminos.pide(() => { const t = this._tras; this._tras = null; if (t === "sig") S.paso = 1; this.pinta(); scrollTo(0, 0); if (t === "resp") this.caja("resp"); else this.leer(); });
      } else if (h("enAtras")) {
        if (this._tras) { this._tras = null; this.pinta(); return scrollTo(0, 0); }
        this.leer(); if (this.solo && S.paso === 2) return location.reload();
        S.paso -= S.paso === 5 && S.tipo === "varia" ? 2 : 1; this.pinta(); scrollTo(0, 0);
      } else if (h("enOp")) { this.leer(); S[d.enOp] = d.v; this.leer(); this.pinta(); P.querySelector(`[data-en-op][data-v="${d.v}"]`).focus(); }
      else if (h("enEje")) this.caja("eje");
      else if (h("enResp")) { if (this.movil()) { this._tras = "resp"; this.pinta(); scrollTo(0, 0); } else this.caja("resp"); }
      else if (h("enEjm")) Terminos.pide(() => { if (this.guardar(this.ejemplo(d.enEjm))) location.reload(); else $("en-error").textContent = "No se pudo guardar en este teléfono."; });
      else if (h("enMas")) { this.leer(); S.pagos.push({ n: d.enMas, o: !d.enMas, c: d.c, m: "", d: "" }); this.pinta(); foco((d.enMas ? "en-pm" : "en-pn") + (S.pagos.length - 1)); }
      else if (h("enSep")) { this.leer(); S.sep = d.enSep === "1"; if (S.sep && !S.ctas.length) S.ctas = this.CTAS.map(([t, n]) => ({ t, n, m: t === "banco" ? S.tengo : "" })); this.leer(); this.pinta(); P.querySelector(`[data-en-sep="${d.enSep}"]`).focus(); }
      else if (h("enCta")) { this.leer(); S.ctas.push({ t: "banco", n: "", m: "", o: 1 }); this.pinta(); foco("en-cn" + (S.ctas.length - 1)); }
      else if (h("enDeuda")) { this.leer(); S.deudas.push({ n: "", t: "", p: "", d: "", ...(d.enDeuda ? { tc: true, c: "" } : {}) }); this.pinta(); foco("en-dn" + (S.deudas.length - 1)); }
      else if (h("enQuita")) { this.leer(); S[d.enQuita].splice(Number(d.i), 1); this.pinta(); this.leer(); }
      else if (h("enCada")) { this.leer(); S.pagos[Number(d.i)].c = d.enCada; this.pinta(); }
    });
  }
};
// Chrome (Android) avisa cuando se puede instalar: se guarda para el botón "Instalar Rinde"
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); Entrada._app = e; if (Entrada._tras) Entrada.pinta(); });
window.addEventListener("appinstalled", () => { Entrada._app = null; });
