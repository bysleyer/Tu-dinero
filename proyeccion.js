/*
 * PROYECCIÓN: EL ÚNICO CÁLCULO del saldo día por día y de los cobros esperados.
 * Lo usan "¿Me alcanza?", "¿Y si cobro...?", "Mover este pago", el Plan de la semana,
 * la tarjeta "Próximo cobro" y el calendario.
 *
 *   dinero que tengo hoy (el número de arriba)
 *   + cheques esperados: cada semana (lunes a domingo) se cobra el viernes siguiente.
 *       Horas = jornadas registradas; los días sin registrar: días de trabajo que no son libres × horas por día.
 *       Neto con el cálculo del . Si ya registré el cobro real de esa semana, cuenta el real.
 *   − todos los vencimientos y gastos semanales (comida; transporte solo los días que se trabaja),
 *     acuerdo de pago), y cada casa nueva del día 1 con fecha límite el 15 de ese mes,
 * en el orden del dentro de cada día: cheque, casa, préstamo, transporte, comida, facturas.
 */
const Proyeccion = {
  // ---------- Días libres planeados ----------
  _cache: null, // mientras se calcula, días libres y jornadas se leen una sola vez

  // ---------- colchón y comida en modo extremo ----------
  // El colchón es parte de "Dinero que tengo": la cuenta lo incluye, salvo que se pida protegerlo.
  protegerColchon() {
    const f = Almacen.leerFuturo();
    return f.protegerColchon != null ? !!f.protegerColchon : Datos.actual.proteger_colchon === true;
  },

  colchon() {
    return Math.max(0, Almacen.leerPlan().sobres.colchon || 0);
  },

  comidaExtrema() {
    return Almacen.leerFuturo().comidaExtrema === true;
  },

  comidaMinima() {
    const r = (Datos.actual.reglasDePrioridad || {}).nivel1 || {};
    return r.comidaMinima ?? null;
  },

  libres() {
    return this._cache ? this._cache.libres : Almacen.leerDiasLibres();
  },

  esLibre(fecha) {
    return this.libres().some(d => fecha >= d.desde && fecha <= (d.hasta || d.desde));
  },

  diasLibresEntre(desde, hasta) {
    let n = 0;
    for (let f = desde; f <= hasta; f = Jornadas.sumarDias(f, 1)) if (this.esLibre(f)) n++;
    return n;
  },

  esDiaDeTrabajo(fecha) {
    const dias = Jornadas.config().diasDeTrabajo || [];
    return dias.includes(Jornadas.DIAS[Jornadas.aFecha(fecha).getDay()]);
  },

  // ---------- Horas de una semana (lunes a domingo) ----------
  horasSemana(lunes) { return this.horasEntre(lunes, Jornadas.sumarDias(lunes, 6)); },
  horasEntre(desde, hasta) {
    const c = Jornadas.config();
    const jornadas = {};
    (this._cache ? this._cache.jornadas : Almacen.leerJornadas()).forEach(j => { jornadas[j.fecha] = j; });
    const r = { horas: 0, horasRegistradas: 0, diasRegistrados: 0, diasTrabajados: 0,
                diasFaltan: 0, diasLibres: 0, diasConTrabajo: 0 };
    for (let f = desde; f <= hasta; f = Jornadas.sumarDias(f, 1)) {
      const j = jornadas[f];
      let h = 0;
      if (j) {                                   // registrado (también "No trabajé" = 0)
        h = j.horas;
        r.horasRegistradas += j.horas;
        r.diasRegistrados++;
        if (j.horas > 0) r.diasTrabajados++;
      } else if (this.esLibre(f)) {              // día libre planeado: 0 horas
        if (this.esDiaDeTrabajo(f)) r.diasLibres++;
      } else if (this.esDiaDeTrabajo(f)) {       // día de trabajo sin registrar
        h = c.horasPorDia;
        r.diasFaltan++;
      }
      r.horas += h;
      if (h > 0) r.diasConTrabajo++;
    }
    return r;
  },

  // Gastos de Súper ya registrados que cuentan en "Dinero que tengo hoy" (los mismos que usa Dinero.actual)
  gastosDeComida() {
    return Almacen.leerMovimientos().filter(m => m.tipo === "gasto" && esComida(m.categoria) && Dinero.cuenta(m));
  },

  // ---------- Transporte: días que se reservan ----------
  // Los días de transporte de una semana vienen de "Días de trabajo (transporte)" en Cobro y presupuesto (diasPorSemana):
  // cuenta de lunes en adelante, quita días libres y feriados, quita un día registrado como "No trabajé",
  // y suma un día fuera de ese rango que sí trabajaste (jornada registrada). Sin ese número, usa los días de trabajo de siempre.
  diaConTransporte(fecha, i, n, jornadas) {
    const j = jornadas[fecha];
    if (j) return j.horas > 0;
    if (n == null) return this.esDiaDeTrabajo(fecha) && !this.esLibre(fecha);
    return i < n && !this.esLibre(fecha);
  },

  diasTransporte(lunes, n, desde = null) {
    const jornadas = {};
    (this._cache ? this._cache.jornadas : Almacen.leerJornadas()).forEach(j => { jornadas[j.fecha] = j; });
    let dias = 0;
    for (let i = 0; i < 7; i++) {
      const f = Jornadas.sumarDias(lunes, i);
      if (desde && f < desde) continue;
      if (this.diaConTransporte(f, i, n, jornadas)) dias++;
    }
    return dias;
  },

  // Lo que todavía hay que reservar de transporte en ESTA semana: lo que falta de hoy + los días que quedan hasta el domingo.
  // "Eso fue todo el transporte de hoy" (plan.transporteCerradoEl) deja de reservar lo que falta de hoy.
  transporteDeEstaSemana() {
    const hoyClave = hoy();
    const t = Datos.conFecha(hoyClave, () => Vencimientos.gasto("transporte"));
    if (!t || !(t.porDia > 0)) return null;
    const lunes = Plan.claveSemana();
    const n = t.diasPorSemana;
    const jornadas = {};
    (this._cache ? this._cache.jornadas : Almacen.leerJornadas()).forEach(j => { jornadas[j.fecha] = j; });
    const i = Jornadas.diasEntre(lunes, hoyClave);
    const hoyCuenta = this.diaConTransporte(hoyClave, i, n, jornadas);
    const cerrado = Almacen.leerPlan().transporteCerradoEl === hoyClave;
    const gastadoHoy = redondear(Almacen.leerMovimientos()
      .filter(m => m.tipo === "gasto" && m.categoria === "Transporte" && m.fecha === hoyClave && Dinero.cuenta(m))
      .reduce((x, m) => x + m.monto, 0));
    const restoHoy = hoyCuenta && !cerrado ? redondear(Math.max(0, t.porDia - gastadoHoy)) : 0;
    const diasFuturos = this.diasTransporte(lunes, n, Jornadas.sumarDias(hoyClave, 1));
    return { porDia: t.porDia, hoyCuenta, cerrado, gastadoHoy, restoHoy, diasFuturos,
             total: redondear(restoHoy + diasFuturos * t.porDia) };
  },

  // Lo que ya gastaste en Súper del día de cobro al domingo siguiente (viernes a domingo): esa compra es la comida de la semana que sigue
  comidaYaGastada(gastos, cobro) {
    const hasta = Jornadas.sumarDias(cobro, 2);
    return redondear(gastos.filter(m => m.fecha >= cobro && m.fecha <= hasta).reduce((s, m) => s + m.monto, 0));
  },

  // Lo que se espera de un día de cobro (cobro.js: por hora, sueldo fijo o variable)
  chequeEsperado(cobro) { return Cobro.esperado(cobro); },

  // ---------- Saldo día por día ----------
  // opciones: { excluir: claveMov de un pago que no se cuenta,
  //             chequeEscenario: monto para el próximo cobro sin registrar (¿Y si cobro...?),
  //             inicial: dinero de hoy escrito a mano (¿Me alcanza?); si no, el número de arriba,
  //             horizonte: días a calcular (por defecto el de los datos, 30) }
  calcular(opciones = {}) {
    const propio = !this._cache;
    if (propio) this._cache = { libres: Almacen.leerDiasLibres(), jornadas: Almacen.leerJornadas() };
    try {
      return this._calcular(opciones);
    } finally {
      if (propio) this._cache = null;
    }
  },

  _calcular(opciones) {
    const { excluir = null, chequeEscenario = null, inicial: inicialManual = null, horizonte = null, excluirPlaneado = null } = opciones;
    const proteger = opciones.proteger ?? this.protegerColchon();
    const extrema = (opciones.comidaExtrema ?? this.comidaExtrema()) && this.comidaMinima() != null;
    const cfg = Mover.config();
    const hoyClave = hoy();
    const fin = Jornadas.sumarDias(hoyClave, (horizonte || cfg.horizonte) - 1);
    const lineas = [];
    const cheques = [];
    const gastosComida = this.gastosDeComida();

    const diaCheque = Math.max(0, Jornadas.DIAS.indexOf(cfg.chequeDia));
    const inicioBusqueda = Jornadas.sumarDias(hoyClave, -cfg.chequeRetraso);
    let cobro = Jornadas.sumarDias(inicioBusqueda, (diaCheque - Jornadas.aFecha(inicioBusqueda).getDay() + 7) % 7);
    const ingresos = Almacen.leerMovimientos().filter(esCheque); // "Otro ingreso" no reemplaza al cobro
    let escenarioUsado = false;
    // Un cobro: el real si ya lo anotaste; si no, lo que se espera
    const cobrar = (cobro, fecha) => {
      if (!Cobro.cuenta(cobro)) return;
      const real = Cobro.varia() ? [] : ingresos.filter(m => Jornadas.cobroDeCheque(m.fecha) === cobro);
      if (real.length) return cheques.push({ fecha, monto: real.reduce((s, m) => s + m.monto, 0), origen: "real" });
      const esperado = this.chequeEsperado(cobro);
      let monto = esperado.monto, origen = "esperado";
      if (chequeEscenario != null && !escenarioUsado) { monto = chequeEscenario; origen = "escenario"; escenarioUsado = true; }
      cheques.push({ fecha, monto, origen, horas: esperado.horas, libres: esperado.libres });
      lineas.push({ fecha, orden: 0, tipo: "cheque", id: "cheque", monto, origen, sinRegistrar: cobro < hoyClave ? cobro : undefined,
        nombre: origen === "escenario" ? "Cobro (este escenario)" : cobro < hoyClave ? "Cobro (todavía no lo anotas)" : Cobro.nombre(esperado) });
    };
    // ¿Ese día entra un cobro que paga la comida y el transporte de la semana que sigue? Si no cobra cada semana, otras semanas salen de lo que ya hay
    const paga = c => Cobro.semanal() || (!Cobro.varia() && Cobro.es(c));
    // Si no cobra cada semana, sus días de cobro van aparte de lo que se aparta cada semana (súper y transporte)
    if (!Cobro.semanal()) {
      const previo = Cobro.anterior(Jornadas.sumarDias(hoyClave, -1));
      if (!Cobro.varia() && Jornadas.diasEntre(previo, hoyClave) <= Cobro.ANTES && !ingresos.some(m => Jornadas.cobroDeCheque(m.fecha) === previo)) cobrar(previo, hoyClave);
      for (let c = Cobro.siguiente(hoyClave); c <= fin; c = Cobro.siguiente(Jornadas.sumarDias(c, 1))) cobrar(c, c);
    }
    // Sábado y domingo después del cobro: el cobro de esta semana ya pasó (no sale en la cuenta), pero lo que apartó
    // —el transporte de la semana que sigue y la comida que todavía no compras— sigue haciendo falta. Antes se
    {
      const cobroPrev = Jornadas.sumarDias(Jornadas.sumarDias(inicioBusqueda, (diaCheque - Jornadas.aFecha(inicioBusqueda).getDay() + 7) % 7), -7);
      const dispPrev = Jornadas.sumarDias(cobroPrev, cfg.chequeRetraso);
      const lunesSig = Jornadas.sumarDias(Plan.claveSemana(Jornadas.aFecha(cobroPrev)), 7);
      if (dispPrev < hoyClave && hoyClave < lunesSig) {
        // El cobro del viernes que todavía no registras (lo cobraste tarde o no lo has anotado): se sigue contando,
        // como el viernes en la noche. Antes desaparecía el sábado y la cuenta decía que faltaba dinero.
        if (Cobro.semanal() && Cobro.cuenta(cobroPrev) && !ingresos.some(m => Jornadas.cobroDeCheque(m.fecha) === cobroPrev)) {
          const esp = this.chequeEsperado(cobroPrev);
          let monto = esp.monto, origen = "esperado";
          if (chequeEscenario != null && !escenarioUsado) { monto = chequeEscenario; origen = "escenario"; escenarioUsado = true; }
          cheques.push({ fecha: hoyClave, monto, origen, horas: esp.horas, libres: esp.libres, sinRegistrar: cobroPrev });
          lineas.push({ fecha: hoyClave, orden: 0, tipo: "cheque", id: "cheque", monto, origen, sinRegistrar: cobroPrev,
            nombre: origen === "escenario" ? "Cobro (este escenario)" : `Cobro del ${Jornadas.aFecha(cobroPrev).toLocaleDateString("es", { weekday: "long", day: "numeric" })} (todavía no lo anotas)` });
        }
        const { comida, transporte, minima } = Datos.conFecha(dispPrev, () => ({
          comida: Vencimientos.gasto("comida"), transporte: Vencimientos.gasto("transporte"), minima: this.comidaMinima() }));
        const diasT = transporte ? this.diasTransporte(lunesSig, transporte.diasPorSemana) : 0;
        if (transporte && transporte.porDia > 0 && diasT > 0) lineas.push({ delCheque: paga(cobroPrev), fecha: hoyClave, orden: Prioridad.orden("transporte") ?? 3, tipo: "semanal", id: "transporte",
          nombre: `Transporte (semana que sigue: ${dinero(transporte.porDia)} × ${diasT} ${diasT === 1 ? "día" : "días"})`,
          monto: -redondear(transporte.porDia * diasT) });
        if (comida) {
          const base = extrema && minima != null ? minima : comida.monto;
          const ya = this.comidaYaGastada(gastosComida, dispPrev);
          const falta = redondear(Math.max(0, base - ya));
          if (falta > 0.005) lineas.push({ delCheque: paga(cobroPrev), fecha: hoyClave, orden: Prioridad.orden("comida") ?? 4, tipo: "semanal", id: "comida",
            nombre: (extrema && minima != null ? "Súper (modo extremo" : "Súper (semana que sigue") + (ya > 0.005 ? `, ya gastaste ${dinero(ya)})` : ")"),
            monto: -falta });
        }
      }
    }

    for (; Jornadas.sumarDias(cobro, cfg.chequeRetraso) <= fin; cobro = Jornadas.sumarDias(cobro, 7)) {
      const disponible = Jornadas.sumarDias(cobro, cfg.chequeRetraso);
      const lunes = Plan.claveSemana(Jornadas.aFecha(cobro));
      const domingo = Jornadas.sumarDias(lunes, 6);
      if (Cobro.semanal()) cobrar(cobro, disponible);
      // Cada cobro aparta (1) el TRANSPORTE de la semana que sigue (los días de trabajo de lunes a domingo de la semana
      // siguiente al cobro) y (2) la COMIDA de esa semana, que se compra el mismo día de cobro: si ya la gastaste
      // (viernes a domingo), eso se descuenta para no restarla dos veces.
      const lunesSig = Jornadas.sumarDias(lunes, 7);
      const { comida, transporte, minima } = Datos.conFecha(disponible, () => ({
        comida: Vencimientos.gasto("comida"), transporte: Vencimientos.gasto("transporte"), minima: this.comidaMinima() }));
      const diasTransporte = transporte ? this.diasTransporte(lunesSig, transporte.diasPorSemana) : 0;
      if (transporte && transporte.porDia > 0 && diasTransporte > 0) lineas.push({ delCheque: paga(cobro), fecha: disponible, orden: Prioridad.orden("transporte") ?? 3, tipo: "semanal", id: "transporte",
        nombre: `Transporte (semana que sigue: ${dinero(transporte.porDia)} × ${diasTransporte} ${diasTransporte === 1 ? "día" : "días"})`,
        monto: -redondear(transporte.porDia * diasTransporte) });
      if (comida) {
        const base = extrema && minima != null ? minima : comida.monto;
        const ya = this.comidaYaGastada(gastosComida, disponible);
        const falta = redondear(Math.max(0, base - ya));
        if (falta > 0.005) lineas.push({ delCheque: paga(cobro), fecha: disponible, orden: Prioridad.orden("comida") ?? 4, tipo: "semanal", id: "comida",
          nombre: (extrema && minima != null ? "Súper (modo extremo" : "Súper (semana que sigue") + (ya > 0.005 ? `, ya gastaste ${dinero(ya)})` : ")"),
          monto: -falta });
      }
    }

    // Transporte que todavía falta de ESTA semana (lo que falta de hoy y los días que quedan).
    // (El dinero que se apartó el viernes pasado sigue en "Dinero que tengo hoy" hasta que lo gastas: se aparta aquí para que no cuente como libre.)
    {
      const t = this.transporteDeEstaSemana();
      if (t && t.total > 0.005) {
        const partes = [];
        if (t.diasFuturos > 0) partes.push(`${t.diasFuturos} ${t.diasFuturos === 1 ? "día" : "días"} × ${dinero(t.porDia)}`);
        if (t.restoHoy > 0.005) partes.push(`hoy faltan ${dinero(t.restoHoy)} de ${dinero(t.porDia)}`);
        lineas.push({ fecha: hoyClave, orden: Prioridad.orden("transporte") ?? 3, tipo: "semanal", id: "transporte",
          nombre: `Transporte que falta de esta semana (${partes.join(" + ")})`, monto: -t.total });
      }
    }

    // Vencimientos sin pagar (con las fechas movidas)
    // Lo que venció (hasta 35 días, desde que usas la app) y sigue sin pagarse NO desaparece: se cuenta como pago de hoy,
    // marcado "vencido" (antes se olvidaba al día siguiente y la cuenta quedaba con ese dinero de más).
    const atras = Vencimientos.desdeVencidos(hoyClave);
    Vencimientos.entre(atras, fin).forEach(item => {
      const vencido = item.fecha < hoyClave;
      if (vencido && (item.pasado || item.inmediato)) return; // un gasto planeado que no hiciste sigue contando hasta que digas qué pasó
      if (item.alerta || [].concat(excluir || []).includes(item.claveMov)) return; // excluir: una clave o varias
      if (item.inmediato && !item.movido) return;
      if (excluirPlaneado && [].concat(excluirPlaneado).includes(item.planeadoId)) return;
      const pendientes = item.partes.filter(p => !p.pagado);
      const pendiente = pendientes.reduce((s, p) => s + p.monto, 0);
      if (pendiente <= 0) return;
      // Orden dentro del día: el de Más → Pagos fijos → Orden (casa, nivel 1, nivel 2, suscripciones)
      const orden = (!item.inmediato && !item.planeado && Prioridad.orden(item.id)) || (item.inmediato ? 5 : item.planeado ? 15 : 10);
      lineas.push({ fecha: vencido ? hoyClave : item.fecha, orden, tipo: "pago", id: item.id, letra: item.letra,
        vencidoDesde: vencido ? item.fecha : null,
        nombre: item.planeado ? `${item.nombre} (planeado)` : vencido ? `${item.nombre} (vencido)` : item.nombre,
        detalle: pendientes.length > 1 ? pendientes.map(p => dinero(p.monto)).join(" + ") : "",
        monto: -pendiente, movido: item.movido || null, claveMov: item.claveMov, inmediato: !!item.inmediato, deudaId: item.deudaId || null, ...(item.id === "tarjeta" ? { viejo: item.viejo, compras: item.compras } : {}),
        planeado: !!item.planeado });
    });
    // líneas que solo se simulan (ej.: un préstamo); no se guardan en ningún lado
    (opciones.extras || []).forEach(x => {
      if (x.fecha >= hoyClave && x.fecha <= fin) lineas.push({ fecha: x.fecha, orden: x.monto >= 0 ? 0.5 : 16, tipo: "simulado",
        id: "simulado", nombre: x.nombre, monto: x.monto });
    });
    // Metas (metas.js): lo ya aportado queda apartado, como un sobre: se resta desde hoy (no es dinero libre)
    if (typeof Metas !== "undefined") Metas.apartados(excluirPlaneado).forEach(a => lineas.push({ fecha: hoyClave, orden: 0.1, tipo: "apartado",
      id: "meta", planeado: true, planeadoId: a.id, nombre: `Apartado para ${a.nombre} (meta)`, monto: -a.monto }));
    // Aportes programados (aportes.js): se restan en su día solo si caben; uno que no cabe nunca deja corto un pago.
    // sinAportes: true = ninguno; o la lista de los tipos que esa cuenta ya reparte por su lado (para no contarlos dos veces).
    // A largo plazo (planDeudas), lo que va a Emergencias ya lo reparte "Mi aporte".
    let noCaben = [];
    const sinAp = opciones.sinAportes ?? ((horizonte || 0) >= 730 ? ["colchon"] : []);
    if (sinAp !== true && typeof Aportes !== "undefined" && Aportes.hay()) {
      const ap = Aportes.proyecta({ chequeEscenario, inicial: inicialManual, proteger, comidaExtrema: opciones.comidaExtrema }, horizonte || cfg.horizonte);
      const va = x => x.fecha <= fin && !sinAp.includes(x.tipoDestino) && !(x.tipoDestino === "meta" && [].concat(excluirPlaneado || []).includes(x.destino));
      ap.van.filter(va).forEach(x => lineas.push({ fecha: x.fecha, orden: 17, tipo: "aporte", id: "aporte", aporteId: x.id, nombre: x.nombre, monto: -x.monto }));
      noCaben = ap.no.filter(va);
    }
    lineas.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.orden - b.orden);

    // Colchón protegido: esa parte del dinero no se cuenta como disponible
    const colchon = this.colchon();
    const inicial = (inicialManual != null ? inicialManual : Dinero.actual()) - (proteger ? colchon : 0);
    let saldo = inicial;
    let chequesHasta = 0;
    const porDia = {};
    for (let f = hoyClave; f <= fin; f = Jornadas.sumarDias(f, 1)) {
      const delDia = lineas.filter(l => l.fecha === f);
      delDia.forEach(l => {
        saldo = redondear(saldo + l.monto);
        l.saldo = saldo;
        if (l.tipo === "cheque") chequesHasta += l.monto;
      });
      // saldoSinCheques: lo que quedaría sin ningún cobro (para saber si un pago depende de un cobro)
      porDia[f] = { saldoFin: saldo, saldoSinCheques: redondear(saldo - chequesHasta), lineas: delDia };
    }
    return {
      desde: hoyClave, hasta: fin, porDia, inicial, lineas, noCaben, colchon, protegido: proteger, comidaExtrema: extrema, opciones,
      cheques: lineas.filter(l => l.tipo === "cheque").map(l => l.fecha),
      chequesInfo: cheques
    };
  },

  // El pago de la casa (casa, hipoteca): es el primero que se cuida. Se reconoce por el nombre que le puso la persona.
  esCasa(l) { return !!l && l.monto < 0 && /^(casa|renta|alquiler|hipoteca)\b/i.test(l.nombre || ""); },

  // ---------- El faltante más cercano ----------
  // Primer tramo de días bajo cero: desde qué día, hasta cuándo y cuánto falta en el peor día del tramo.
  faltante(pr) {
    const fechas = Object.keys(pr.porDia).sort();
    const i0 = fechas.findIndex(f => pr.porDia[f].saldoFin < -0.005);
    if (i0 < 0) return null;
    let peor = fechas[i0], fin = fechas[i0];
    for (let i = i0; i < fechas.length && pr.porDia[fechas[i]].saldoFin < -0.005; i++) {
      fin = fechas[i];
      if (pr.porDia[fechas[i]].saldoFin < pr.porDia[peor].saldoFin) peor = fechas[i];
    }
    const quien = this.quienFalta(pr, fechas[i0]);
    return { fecha: fechas[i0], peor, fin, falta: redondear(-pr.porDia[peor].saldoFin), ...quien };
  },

  // Qué pagos de ese día no alcanzan (los que dejan el saldo bajo cero) y si la casa sí se cubre
  quienFalta(pr, fecha) {
    const limpio = n => n.replace(/\s*\(.*\)\s*$/, "").trim();
    const lineas = pr.porDia[fecha].lineas.filter(l => l.monto < 0 && l.tipo !== "simulado");
    const cortos = [...new Set(lineas.filter(l => l.saldo < -0.005).map(l => limpio(l.nombre)))];
    const renta = lineas.filter(l => this.esCasa(l));
    const rentaCubierta = renta.length > 0 && renta.every(l => l.saldo >= -0.005);
    return { cortos, rentaCubierta, rentaNombre: renta.length ? limpio(renta[0].nombre) : null };
  },

  lista(nombres) {
    const n = nombres.map(x => x.charAt(0).toLowerCase() + x.slice(1));
    return n.length <= 1 ? (n[0] || "tus pagos") : `${n.slice(0, -1).join(", ")} y ${n[n.length - 1]}`;
  },

  // El texto del faltante, igual en todas las pantallas
  textoFaltante(f) {
    const hoyC = hoy(), cuando = f.fecha === hoyC ? "Hoy" : f.fecha === Jornadas.sumarDias(hoyC, 1) ? "Mañana"
      : `El ${Jornadas.textoDia(f.fecha).toLowerCase()}`;
    return `${cuando} te faltan ${dinero(f.falta)} para ${this.lista(f.cortos)}` +
      (f.rentaCubierta ? ` (${f.rentaNombre} sí se cubre).` : ".");
  },

  // ¿La casa queda cubierta antes de su fecha límite? (la primera que viene en la cuenta)
  estadoRenta(pr) {
    const rentas = pr.lineas.filter(l => this.esCasa(l) && l.tipo === "pago");
    if (!rentas.length) return null;
    const fecha = rentas[0].fecha;
    const delDia = rentas.filter(l => l.fecha === fecha);
    const monto = redondear(delDia.reduce((s, l) => s - l.monto, 0));
    const saldo = delDia[delDia.length - 1].saldo;
    const finDia = pr.porDia[fecha] ? pr.porDia[fecha].saldoFin : saldo;
    const q = pr.porDia[fecha] ? this.quienFalta(pr, fecha) : { cortos: [] };
    return { fecha, monto, falta: redondear(Math.min(monto, Math.max(0, -saldo))), nombre: delDia.map(l => l.nombre).join(" + "),
             claveMov: delDia[0].claveMov || null, vence: delDia[0].cargo || null,
             faltaDia: redondear(Math.max(0, -finDia)), cortosDia: q.cortos };
  },

  // ---------- Largo plazo: ¿cuándo se pagan las deudas? ----------
  // Con la misma cuenta y un horizonte largo: en cada cobro, el dinero que nunca hace falta
  // más adelante (el saldo más bajo de ahí en adelante) se reparte con las reglas del 
  // opciones: { chequeEscenario, dias, pr: proyección larga ya calculada, ajustes: [{ fecha, monto }] gastos extra }
  planDeudas(opciones = {}) {
    const dias = opciones.dias || 730;
    const pr = opciones.pr || this.calcular({ chequeEscenario: opciones.chequeEscenario ?? null, horizonte: dias,
                                             excluirPlaneado: opciones.excluirPlaneado || null });
    // extraSemanal: dinero de más con cada cobro (¿Y si pago $X extra por semana?)
    const ajustes = [...(opciones.ajustes || []),
      ...(opciones.extraSemanal > 0 ? pr.cheques.map(c => ({ fecha: c, monto: -opciones.extraSemanal })) : [])];
    const orden = Plan.deudasEnOrden();
    const saldos = {};
    orden.forEach(d => { saldos[d.id] = Math.max(0, Datos.saldoReparto(d.id)); });
    // Si las programaste con "Mover", ya están en la cuenta día por día y aquí no se reparten otra vez.
    const movidosV = typeof Vencimientos !== "undefined" ? Vencimientos.movidos() : {};
    Datos.deudas().filter(d => d.venceInmediato).forEach(d => { if (saldos[d.id] != null && movidosV[`${d.id}@inmediato`]) saldos[d.id] = 0; });
    // Pagos planeados a deudas ("Planear pagos"): ya están en la cuenta día por día. Van bajando la deuda en su fecha (si ese día
    // la cuenta alcanza) y lo que sobra solo la termina antes. Es la misma regla que Motor.repartir (la Estrategia del consejero).
    const diasPr = Object.keys(pr.porDia).sort(), pagosPlan = {};
    Object.keys(saldos).forEach(id => {
      pagosPlan[id] = pr.lineas.filter(l => (l.id === "plandeuda" || l.id === "tarjeta") && l.deudaId === id)
        .map(l => ({ fecha: diasPr.find(f => f >= l.fecha && pr.porDia[f].saldoFin >= -0.005) || null, monto: l.id === "tarjeta" ? l.viejo : -l.monto })).filter(p => p.fecha && p.monto > 0.005);
    });
    // simular que una deuda baja (ej.: pagarla con un préstamo)
    Object.entries(opciones.deudaAjustes || {}).forEach(([id, cambio]) => {
      if (saldos[id] != null) saldos[id] = Math.max(0, saldos[id] + cambio);
    });
    const plan = Almacen.leerPlan();
    let colchon = plan.sobres.colchon;
    const meta = Plan.metaColchon();
    const pct = (opciones.pct ?? plan.porcentajeColchon) / 100;
    // Fecha en que cada deuda queda en cero ("ya" si ya está en cero)
    const ceros = {};
    Object.keys(saldos).forEach(id => { if (saldos[id] <= 0.005) ceros[id] = "ya"; });
    const alDia = f => Object.keys(saldos).forEach(id => {
      while (!(id in ceros) && pagosPlan[id].length && pagosPlan[id][0].fecha <= f) {
        const p = pagosPlan[id].shift(); saldos[id] = Math.max(0, redondear(saldos[id] - p.monto)); if (saldos[id] <= 0.005) ceros[id] = p.fecha;
      }
    });

    // Saldo más bajo de cada día hasta el final
    const fechas = Object.keys(pr.porDia).sort();
    const minDesde = {};
    let minimo = Infinity;
    const restar = f => ajustes.reduce((s, a) => s + (a.fecha <= f ? a.monto : 0), 0);
    for (let i = fechas.length - 1; i >= 0; i--) {
      minimo = Math.min(minimo, pr.porDia[fechas[i]].saldoFin - restar(fechas[i]));
      minDesde[fechas[i]] = minimo;
    }

    const r = {
      dias,
      colchonLleno: colchon >= meta - 0.005 ? "ya" : null
    };
    let apartado = 0; // lo que ya se usó para deudas o colchón (no está disponible después)
    pr.cheques.forEach(fecha => {
      alDia(fecha);
      const libre = redondear(minDesde[fecha] - apartado);
      if (libre > 0.005) {
        const rep = Plan.repartirExtra(libre, { pct, colchon, meta, saldos, orden });
        const usado = Object.values(rep.deudas).reduce((s, m) => s + m, 0) + rep.aColchon;
        apartado += usado;
        colchon += rep.aColchon;
        if (!r.colchonLleno && colchon >= meta - 0.005) r.colchonLleno = fecha;
      }
      Object.keys(saldos).forEach(id => {
        if (!(id in ceros) && saldos[id] <= 0.005) ceros[id] = fecha;
      });
    });
    alDia(diasPr[diasPr.length - 1]);
    // Una tarjeta queda en cero cuando además pagas las compras que ya hiciste con ella
    Cuentas.tarjetas().forEach(c => {
      if (!(c.id in saldos)) ceros[c.id] = "ya";
      if (!(c.id in ceros)) return;
      const u = pr.lineas.filter(l => l.id === "tarjeta" && l.deudaId === c.id && l.compras > 0.005).pop(); if (!u) return;
      const f = diasPr.find(x => x >= u.fecha && pr.porDia[x].saldoFin >= -0.005);
      if (!f) delete ceros[c.id]; else if (ceros[c.id] === "ya" || ceros[c.id] < f) ceros[c.id] = f;
    });
    r.ceros = ceros;
    // Las deudas a las que elegiste NO aportar (Mi aporte) no cuentan para tu día de libertad: se avisa cuáles
    const sinAportar = Plan.aporte().excluidas;
    const cuentan = [...new Set([...Object.keys(saldos), ...Cuentas.tarjetas().map(c => c.id)])].filter(id => !sinAportar.includes(id));
    const fechasQueCuentan = Object.entries(ceros).filter(([id]) => !sinAportar.includes(id)).map(([, f]) => f);
    r.sinContar = Object.keys(saldos).filter(id => sinAportar.includes(id) && saldos[id] > 0.005);
    r.libre = cuentan.every(id => id in ceros) && fechasQueCuentan.every(x => x)
      ? (fechasQueCuentan.every(x => x === "ya") ? "ya" : fechasQueCuentan.filter(x => x !== "ya").sort().slice(-1)[0]) : null;
    return r;
  },

  // Último cobro que llega en o antes de una fecha
  ultimoCheque(pr, fecha) {
    return pr.cheques.filter(c => c <= fecha).slice(-1)[0] || null;
  },

  // ¿Se paga en esa fecha? Mira el saldo al final del día con todo lo de ese día ya pagado.
  estadoEnFecha(pr, fecha) {
    const d = pr.porDia[fecha];
    if (!d) return null;
    const alcanza = d.saldoFin >= -0.005;
    const conCheque = alcanza && d.saldoSinCheques < -0.005 ? this.ultimoCheque(pr, fecha) : null;
    return { alcanza, conCheque, falta: alcanza ? 0 : redondear(-d.saldoFin) };
  },

  // Línea pequeña: "Cuenta hecha con: dinero hoy $X, cheques [fechas y montos], días libres: N."
  textoCuenta(pr, hasta = pr.hasta) {
    const fecha = f => Jornadas.aFecha(f).toLocaleDateString("es", { weekday: "short", day: "numeric", month: "short" }).replace(/[.,]/g, "");
    const cheques = pr.chequesInfo.filter(c => c.fecha <= hasta).map(c =>
      `${fecha(c.fecha)} ${dinero(c.monto)}` +
      (c.origen === "real" ? " (real, ya en tu dinero)" : c.origen === "escenario" ? " (este escenario)" : ` (${redondear(c.horas)} h)`));
    const tengo = pr.inicial < 0 ? `−${dinero(-pr.inicial)}` : dinero(pr.inicial);
    return `Cuenta hecha con: dinero hoy ${tengo}, cobros ${cheques.length ? cheques.join(", ") : "ninguno"}, ` +
      `días libres: ${this.diasLibresEntre(pr.desde, hasta)}` +
      (pr.protegido && pr.colchon > 0 ? `, emergencias protegidas ${dinero(pr.colchon)} (no se cuenta)` : "") +
      (pr.comidaExtrema ? ", súper en modo extremo" : "") + ".";
  },

  // ---------- arrastre ----------
  // Primer pago de Nivel 1 que no se cubre completo: cuánto falta y hasta qué cheque se arrastra.
  arrastre(pr) {
    const N1 = Prioridad.niveles().n1; // casa y lo que está en el nivel 1
    const l = pr.lineas.find(x => N1.includes(x.id) && x.monto < 0 && x.saldo < -0.005 && pr.porDia[x.fecha]);
    if (!l) return null;
    const monto = -l.monto;
    const queda = redondear(l.saldo + monto);           // lo que había justo antes de ese pago
    const falta = redondear(Math.min(monto, -l.saldo)); // lo que no alcanza de ese pago
    const antes = pr.lineas.filter(x => x.fecha < l.fecha || (x.fecha === l.fecha && x.orden < l.orden));
    const entra = redondear(antes.filter(x => x.tipo === "cheque").reduce((s, x) => s + x.monto, 0));
    const sale = redondear(-antes.filter(x => x.monto < 0).reduce((s, x) => s + x.monto, 0));
    // Se arrastra hasta el primer cobro después del cual el saldo vuelve a 0 o más
    const hasta = pr.cheques.find(c => c > l.fecha && pr.porDia[c].saldoFin >= -0.005) || null;
    const dias = Math.max(1, Jornadas.diasEntre(pr.desde, l.fecha));
    const semanas = Math.max(1, Math.ceil(dias / 7));
    return { id: l.id, nombre: l.nombre, fecha: l.fecha, monto, inicial: pr.inicial, entra, sale,
             queda: Math.max(0, queda), falta, hasta, semanas, porSemana: redondear(falta / semanas) };
  }
};
