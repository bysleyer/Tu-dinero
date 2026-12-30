/*
 * ALMACEN - único lugar donde se guardan y leen los datos del dispositivo.
 * Ninguna otra parte del código toca localStorage directamente.
 *
 * Claves guardadas (todas con el prefijo "rinde:"):
 *   progreso     XP, nivel y logros (xp.js y logros.js): { desde, ganados, avisos, respaldos, nivelVisto, tema, logros, flags, ... }
 *   formato      número de versión del formato de datos
 *   datos        mis cifras (ingresos, gastos, deudas...) cargadas de los datos
 *   versionApp   { n, desde?, copia?, vuelta? }: última versión que abrió este teléfono y lo que falta avisar (version.js)
 *   copias       copias automáticas, la más nueva primero: { version, tipo?, cuando, claves } (no van en el respaldo)
 *   config       { usarEjemplo, primerUso, ultimoRespaldo }
 *   movimientos  ingresos, gastos, pagos de deuda y ajustes
 *   plan         horas, porcentaje del colchón, sobres
 *   revision     último "dinero que tengo hoy"
 *   cuentas      cuentas y tarjetas (cuentas.js explica cada campo). Sin ellas, todo el dinero es uno solo
 *   cuentasUltima  la última cuenta que elegiste para gastar, cobrar o pagar: { gasto: id, ... }
 *   jornadas     días trabajados (fecha y horas). No son dinero.
 *   lineaTiempo  "Dinero que tengo hoy" de la pantalla ¿Me alcanza?
 *   escenarios   montos de "¿Y si cobro...?" (menos, esperado, más, % colchón)
 *   dineroInicial  "Corregir mi dinero": { monto, fecha, momento }
 *   pagosMovidos   fechas nuevas elegidas en "Mover este pago" (no son pagos)
 *   diasLibres     días que NO voy a trabajar (planeados, futuros): { id, desde, hasta, motivo }
 *   futuro         "Futuro": escenario y vista elegidos { escenario, vista }
 *   avisosTel     ajustes de Notificaciones, con tu nombre (avisosfono.js)
 *   consejeroDijo  lo que el consejero te mandó y qué contestaste
 *   avisosAqui     avisos de este teléfono: { id secreto, on, enviado } (no va en el respaldo)
 *   apariencia     "auto", "claro" u "oscuro" (tema.js). Solo en este aparato; no va en el respaldo
 *   notasConsejero tus notas para el consejero: { id, texto, creado, modificado }
 *   cierres        meses cuyo cierre ya viste (resumen.js, Cierre): { "2026-10": 1 }. Solo en este aparato
 *   acuerdos       bitácora de acuerdos y conversaciones por deuda (acuerdos.js): { id, deudaId, con, fecha, dijo, detalle,
 *                  estado: "espera" | "acordado" | "no", hasta, porEscrito, respondido, creado, modificado, borrado? }
 *   cambiosDatos   "Cobro y presupuesto": { id, campo, valor, anterior, desde, creado, deshecho }
 *   prioridad      orden de prioridad editable (campos.js: Prioridad) { n1, n2, n3 } sin la casa
 *   recibos        lo que dijo el recibo de un pago que varía (luz...): { id, pagoId, mes, monto }
 *   pagosPropios   pagos fijos que agrego yo (pagosfijos.js): esenciales y suscripciones con sus fechas
 *   planeados      gastos planeados: { id, nombre, monto, fechaLimite, categoria, nota, tipo,
 *                  enPartes, partes, elegido: [{ fecha, monto, saltada?, retirada? }] | null,
 *                  repite?: { cada: "semana" | "mes", desde, hasta | null } }   (planeados.js: Gastos que se repiten)
 */
const Almacen = {
  prefijo: "rinde:",

  // Versión del formato de datos. Súbela si cambia la forma de guardar algo
  // y agrega el cambio en migrar().
  VERSION_FORMATO: 5,

  // ---------- Funciones básicas ----------
  leer(clave) {
    try {
      const texto = localStorage.getItem(this.prefijo + clave);
      return texto ? JSON.parse(texto) : null;
    } catch (e) {
      // Texto dañado: se guarda una copia aparte antes de que algo lo pise (con almacenamiento bloqueado no se puede)
      try { const t = localStorage.getItem(this.prefijo + clave); if (t && !localStorage.getItem(this.prefijo + "dañado:" + clave)) localStorage.setItem(this.prefijo + "dañado:" + clave, t); } catch (e2) { /* nada */ }
      return null;
    }
  },

  // Copia aparte del texto original cuando una clave trae un tipo que no corresponde (una sola vez, como en leer())
  guardarDanado(clave) {
    try { const t = localStorage.getItem(this.prefijo + clave); if (t && !localStorage.getItem(this.prefijo + "dañado:" + clave)) localStorage.setItem(this.prefijo + "dañado:" + clave, t); } catch (e2) { /* nada */ }
  },

  // Lee una LISTA de registros: si lo guardado no es una lista (objeto, texto...) devuelve [] y conserva el original en "dañado:<clave>".
  // Los elementos que no son registros (null, números...) se ignoran para que .filter(m => !m.borrado) no reviente.
  leerLista(clave) {
    const v = this.leer(clave);
    if (v === null) return [];
    if (!Array.isArray(v)) { this.guardarDanado(clave); return []; }
    if (v.every(x => x && typeof x === "object")) return v;
    this.guardarDanado(clave);
    return v.filter(x => x && typeof x === "object");
  },

  // Igual para un MAPA { clave: valor } (objeto simple). Un mapa con valores que no son objetos solo conserva los buenos.
  leerMapa(clave, deRegistros = false) {
    const v = this.leer(clave);
    if (v === null) return {};
    if (typeof v !== "object" || Array.isArray(v)) { this.guardarDanado(clave); return {}; }
    if (!deRegistros) return v;
    const buenos = Object.entries(v).filter(([, x]) => x && typeof x === "object" && !Array.isArray(x));
    if (buenos.length === Object.keys(v).length) return v;
    this.guardarDanado(clave);
    return Object.fromEntries(buenos);
  },

  version: 0, // sube con cada cambio guardado: sirve para saber si una cuenta ya hecha sigue valiendo
  guardar(clave, valor) {
    this.version++;
    const texto = JSON.stringify(valor);
    for (;;) {
      try { localStorage.setItem(this.prefijo + clave, texto); break; }
      catch (e) { if (clave === "copias" || !this.sueltaCopia()) return false; } // sin espacio: primero lo tuyo, se suelta la copia más vieja
    }
    this.cambioParaSync(clave);
    return true;
  },

  // Se anota cuándo cambió cada dato (para que gane lo más reciente) y se avisa para subirlo.
  CLAVES_SIN_SYNC: ["sync", "metaSync", "baseSync", "reemplazoSync", "config", "formato", "consejero", "avisosAqui", "versionApp", "copias", "apariencia", "terminos", "uso"],
  aplicandoSync: false,

  cambioParaSync(clave) {
    if (this.aplicandoSync || this.CLAVES_SIN_SYNC.includes(clave)) return;
    try {
      const meta = JSON.parse(localStorage.getItem(this.prefijo + "metaSync") || "{}");
      meta[clave] = this.ahora();
      localStorage.setItem(this.prefijo + "metaSync", JSON.stringify(meta));
    } catch (e) { /* sin almacenamiento */ }
    if (typeof Sync !== "undefined") Sync.programar();
  },

  leerMetaSync() { return this.leerMapa("metaSync"); },
  guardarMetaSync(meta) { return this.guardar("metaSync", meta); },

  // El conteo de uso (uso.js) no sube "version": si la subiera, cada cambio de pantalla obligaría a rehacer las cuentas
  guardarUso(u) { try { localStorage.setItem(this.prefijo + "uso", JSON.stringify(u)); return true; } catch (e) { return false; } },

  // Borra todo lo de Rinde en este teléfono (solo lo suyo: otras apps de la misma dirección no se tocan)
  // "deja": claves que se quedan. Al pasar de los datos inventados a los propios no se vuelve a pedir lo ya aceptado
  borrarTodo(deja = []) { try { Object.keys(localStorage).filter(k => k.startsWith(this.prefijo) && !deja.includes(k.slice(this.prefijo.length))).forEach(k => localStorage.removeItem(k)); } catch (e) { /* sin almacenamiento */ } },

  leerSync() { return this.leer("sync"); },
  guardarSync(cambios) { return this.guardar("sync", { ...(this.leer("sync") || {}), ...cambios }); },
  borrarSync() { return this.borrar("sync"); },

  borrar(clave) {
    this.version++;
    try {
      localStorage.removeItem(this.prefijo + clave);
      return true;
    } catch (e) {
      return false;
    }
  },

  nuevoId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  },

  ahora() {
    return new Date().toISOString();
  },

  // ---------- Copias automáticas (version.js) ----------
  COPIAS: 3, // cuántas se guardan
  APARTE: ["copias", "versionApp", "candado", "avisosAqui", "apariencia", "terminos", "uso"], // son del teléfono: ni se copian ni cambian al volver a una copia
  crudo() { // todo lo guardado, tal cual está escrito
    const c = {};
    Object.keys(localStorage).filter(k => k.startsWith(this.prefijo)).forEach(k => { const n = k.slice(this.prefijo.length); if (!this.APARTE.includes(n)) c[n] = localStorage.getItem(k); });
    return c;
  },
  sueltaCopia() {
    const l = this.leerLista("copias"); if (!l.length) return false;
    try { l.pop(); if (l.length) localStorage.setItem(this.prefijo + "copias", JSON.stringify(l)); else localStorage.removeItem(this.prefijo + "copias"); return true; } catch (e) { return false; }
  },
  hacerCopia(version, tipo) {
    try {
      const nueva = { version, ...(tipo ? { tipo } : {}), cuando: this.ahora(), claves: this.crudo() };
      let l = [nueva, ...this.leerLista("copias")].slice(0, this.COPIAS);
      while (l.length) { if (this.guardar("copias", l)) return true; l = l.slice(0, -1); } // si no cabe, menos copias viejas
    } catch (e) { /* sin almacenamiento */ }
    return false;
  },
  // Al abrir una versión distinta de la última: copia de los datos como estaban
  alActualizar(n) {
    const v = this.leerMapa("versionApp"); if (v.n === n) return;
    if (this.leer("datos") === null) { this.guardar("versionApp", { n }); return; } // primera vez: no hay nada que copiar ni que avisar
    const copia = this.hacerCopia(n);
    this.guardar("versionApp", { n, desde: v.desde !== undefined ? v.desde : v.n !== undefined ? v.n : n - 1, copia }); // antes de la v22 no se anotaba: se avisa solo de esta
  },
  volverACopia(c) {
    if (!this.hacerCopia(0, "vuelta")) return false;
    const antes = this.crudo(), config = this.leer("config"), xp = this.leer("progreso"), pon = claves => {
      Object.keys(this.crudo()).forEach(k => localStorage.removeItem(this.prefijo + k));
      Object.entries(claves).forEach(([k, t]) => localStorage.setItem(this.prefijo + k, t));
    };
    try { pon(c.claves); } catch (e) { try { pon(antes); } catch (e2) { /* almacenamiento bloqueado */ } return false; }
    if (config) this.guardar("config", config); // lo ya visto (recorridos) y el último respaldo son de hoy
    if (xp) this.guardar("progreso", this.unirProgreso(xp, this.leer("progreso"))); // lo ganado no se pierde
    this.guardar("versionApp", { ...this.leerMapa("versionApp"), vuelta: c.cuando });
    return true;
  },

  // ---------- Versión y migración ----------
  // Pone al día datos guardados con versiones anteriores de la app.
  migrar() {
    const version = this.leer("formato") || 1;
    if (version < 2) {
      // v2: cada movimiento lleva "modificado"
      const lista = (this.leerLista("movimientos")).map(m => ({
        ...m,
        id: m.id || this.nuevoId(),
        creado: m.creado || this.ahora(),
        modificado: m.modificado || m.creado || this.ahora()
      }));
      this.guardar("movimientos", lista);
    }
    // v3: se agregan las jornadas (clave nueva, no hay que convertir nada)
    if (version < 4) {
      // v4: los ingresos tienen tipo; los que ya existían quedan como "cheque"
      const lista = (this.leerLista("movimientos")).map(m =>
        m.tipo === "ingreso" && !m.tipoIngreso ? { ...m, tipoIngreso: "cheque" } : m);
      this.guardar("movimientos", lista);
    }
    this.guardar("formato", this.VERSION_FORMATO);
  },

  // ---------- Configuración ----------
  leerConfig() {
    return { usarEjemplo: false, primerUso: null, ultimoRespaldo: null, ...this.leerMapa("config") };
  },

  guardarConfig(cambios) {
    return this.guardar("config", { ...this.leerConfig(), ...cambios });
  },

  // ---------- los datos (cifras) ----------
  leerDatos() {
    const d = this.leer("datos");
    if (d !== null && (typeof d !== "object" || Array.isArray(d))) { this.guardarDanado("datos"); return null; } // no son cifras (objeto): se trata como "sin datos"
    return d;
  },

  // Guarda mis cifras. Cada deuda recibe id, creado y modificado si no los tiene.
  guardarDatos(datos) {
    const momento = this.ahora();
    const copia = JSON.parse(JSON.stringify(datos));
    copia.deudasAtrasadas = (copia.deudasAtrasadas || []).map(d => ({
      ...d,
      id: d.id || this.nuevoId(),
      creado: d.creado || momento,
      modificado: momento
    }));
    const ok = this.guardar("datos", copia);
    if (ok) {
      const config = this.leerConfig();
      this.guardarConfig({ usarEjemplo: false, primerUso: config.primerUso || momento });
    }
    return ok;
  },

  usarDatosEjemplo() {
    const config = this.leerConfig();
    return this.guardarConfig({ usarEjemplo: true, primerUso: config.primerUso || this.ahora() });
  },

  // ---------- Movimientos ----------
  // Los borrados se marcan con "borrado: true" en vez de eliminarse,
  leerTodosLosMovimientos() {
    return this.leerLista("movimientos");
  },

  leerMovimientos() {
    return this.leerTodosLosMovimientos().filter(m => !m.borrado);
  },

  agregarMovimiento(mov) {
    const lista = this.leerTodosLosMovimientos();
    const momento = this.ahora();
    mov.id = this.nuevoId();
    mov.creado = momento;
    mov.modificado = momento;
    lista.push(mov);
    return this.guardar("movimientos", lista) ? mov : null;
  },

  // Cambia algunos campos de un movimiento (ej.: el tipo de ingreso)
  actualizarMovimiento(id, cambios) {
    const lista = this.leerTodosLosMovimientos().map(m =>
      m.id === id ? { ...m, ...cambios, modificado: this.ahora() } : m);
    return this.guardar("movimientos", lista);
  },

  borrarMovimiento(id) {
    const lista = this.leerTodosLosMovimientos().map(m =>
      m.id === id ? { ...m, borrado: true, modificado: this.ahora() } : m);
    return this.guardar("movimientos", lista);
  },

  // ---------- Plan semanal (horas, porcentaje, sobres) ----------
  leerPlan() {
    const base = {
      horas: 40,
      porcentajeColchon: 50,
      sobres: { renta: 0, servicios: 0, colchon: 0 },
      ultimaSemanaApartada: null,
      extraProyeccion: 0
    };
    const guardado = this.leerMapa("plan");
    return { ...base, ...guardado, sobres: { ...base.sobres, ...(guardado.sobres && typeof guardado.sobres === "object" ? guardado.sobres : {}) } };
  },

  guardarPlan(plan) {
    return this.guardar("plan", { ...plan, modificado: this.ahora() });
  },

  // ---------- Revisión del domingo: último "dinero que tengo hoy" ----------
  leerRevision() {
    return this.leer("revision"); // { monto, momento } o null
  },

  guardarRevision(revision) {
    return this.guardar("revision", revision);
  },

  // ---------- ¿Me alcanza? ----------
  leerLineaTiempo() {
    return this.leer("lineaTiempo"); // { dineroHoy, momento } o null
  },

  guardarLineaTiempo(dineroHoy) {
    return this.guardar("lineaTiempo", { dineroHoy, momento: this.ahora() });
  },

  // ---------- Cobro y presupuesto: cambios a mis cifras con fecha ----------
  leerCambiosDatos() {
    return this.leerLista("cambiosDatos");
  },

  agregarCambioDatos(cambio) {
    const lista = this.leerCambiosDatos();
    const nuevo = { ...cambio, id: this.nuevoId(), creado: this.ahora() };
    lista.push(nuevo);
    return this.guardar("cambiosDatos", lista) ? nuevo : null;
  },

  marcarCambioDeshecho(id) {
    const lista = this.leerCambiosDatos().map(c => c.id === id ? { ...c, deshecho: true, modificado: this.ahora() } : c);
    return this.guardar("cambiosDatos", lista);
  },

  // ---------- Gastos planeados ----------
  // Comprado = hay un gasto registrado con su planeadoId (no se guarda aparte: así no se duplica).
  leerTodosLosPlaneados() {
    return this.leerLista("planeados");
  },

  leerPlaneados() {
    return this.leerTodosLosPlaneados().filter(g => !g.borrado);
  },

  guardarPlaneado(gasto) {
    const lista = this.leerTodosLosPlaneados();
    const momento = this.ahora();
    const i = gasto.id ? lista.findIndex(g => g.id === gasto.id) : -1;
    if (i >= 0) { lista[i] = { ...lista[i], ...gasto, modificado: momento }; }
    else { gasto = { ...gasto, id: this.nuevoId(), creado: momento, modificado: momento }; lista.push(gasto); }
    return this.guardar("planeados", lista) ? (i >= 0 ? lista[i] : gasto) : null;
  },

  borrarPlaneado(id) {
    const lista = this.leerTodosLosPlaneados().map(g =>
      g.id === id ? { ...g, borrado: true, modificado: this.ahora() } : g);
    return this.guardar("planeados", lista);
  },

  // ---------- Futuro ----------
  // ---------- Pagos planeados a deudas ("Planear pagos" en Debo) ----------
  // [{ id, deudaId, monto, frecuencia: "semanal" | "una", desde, hasta, creado, modificado, borrado? }]
  leerTodosLosPlanesDeuda() {
    let lista = this.leer("planesDeuda");
    if (lista != null && !Array.isArray(lista)) { this.guardarDanado("planesDeuda"); lista = null; }
    else if (lista) lista = this.leerLista("planesDeuda");
    if (lista == null) {
      lista = [];
      this.guardar("planesDeuda", lista);
    }
    return lista;
  },

  leerPlanesDeuda() {
    return this.leerTodosLosPlanesDeuda().filter(p => !p.borrado);
  },

  guardarPlanDeuda(plan) {
    const lista = this.leerTodosLosPlanesDeuda();
    const momento = this.ahora();
    const i = plan.id ? lista.findIndex(p => p.id === plan.id) : -1;
    if (i >= 0) lista[i] = { ...lista[i], ...plan, modificado: momento };
    else lista.push({ ...plan, id: this.nuevoId(), creado: momento, modificado: momento });
    return this.guardar("planesDeuda", lista);
  },

  borrarPlanDeuda(id) {
    return this.guardar("planesDeuda", this.leerTodosLosPlanesDeuda().map(p =>
      p.id === id ? { ...p, borrado: true, modificado: this.ahora() } : p));
  },

  // ---------- Deudas que agrego yo (ej.: un préstamo sin intereses que acepté) ----------
  leerTodasLasDeudasPropias() {
    return this.leerLista("deudasPropias");
  },

  leerDeudasPropias() {
    return this.leerTodasLasDeudasPropias().filter(d => !d.borrado);
  },

  guardarDeudaPropia(deuda) {
    const lista = this.leerTodasLasDeudasPropias();
    const momento = this.ahora();
    const nueva = { ...deuda, id: deuda.id || `propia-${this.nuevoId()}`, propia: true, creado: momento, modificado: momento };
    lista.push(nueva);
    this.guardar("deudasPropias", lista);
    return nueva;
  },

  borrarDeudaPropia(id) {
    return this.guardar("deudasPropias", this.leerTodasLasDeudasPropias().map(d =>
      d.id === id ? { ...d, borrado: true, modificado: this.ahora() } : d));
  },

  // ---------- Acuerdos y conversaciones por deuda (acuerdos.js) ----------
  leerTodosLosAcuerdos() {
    return this.leerLista("acuerdos");
  },

  leerAcuerdos() {
    return this.leerTodosLosAcuerdos().filter(a => !a.borrado);
  },

  // Nuevo (sin id) o cambiado (con id): devuelve el acuerdo guardado, o null si no se pudo guardar
  guardarAcuerdo(acuerdo) {
    const lista = this.leerTodosLosAcuerdos();
    const momento = this.ahora();
    const i = acuerdo.id ? lista.findIndex(a => a.id === acuerdo.id) : -1;
    const nuevo = i >= 0 ? { ...lista[i], ...acuerdo, modificado: momento }
                         : { ...acuerdo, id: acuerdo.id || `ac-${this.nuevoId()}`, creado: momento, modificado: momento };
    if (i >= 0) lista[i] = nuevo; else lista.push(nuevo);
    return this.guardar("acuerdos", lista) ? nuevo : null;
  },

  borrarAcuerdo(id, borrado = true) {
    return this.guardar("acuerdos", this.leerTodosLosAcuerdos().map(a =>
      a.id === id ? { ...a, borrado, modificado: this.ahora() } : a));
  },

  // ---------- Pagos fijos que agrego yo (Más → Pagos fijos: esenciales y suscripciones) ----------
  leerTodosLosPagosPropios() {
    return this.leerLista("pagosPropios");
  },

  leerPagosPropios() {
    return this.leerTodosLosPagosPropios().filter(p => !p.borrado);
  },

  guardarPagoPropio(pago) {
    const lista = this.leerTodosLosPagosPropios();
    const momento = this.ahora();
    const i = pago.id ? lista.findIndex(p => p.id === pago.id) : -1;
    if (i >= 0) lista[i] = { ...lista[i], ...pago, modificado: momento };
    else lista.push({ ...pago, id: `pf-${this.nuevoId()}`, creado: momento, modificado: momento });
    return this.guardar("pagosPropios", lista);
  },

  borrarPagoPropio(id) {
    return this.guardar("pagosPropios", this.leerTodosLosPagosPropios().map(p =>
      p.id === id ? { ...p, borrado: true, modificado: this.ahora() } : p));
  },

  // ---------- Recibos de pagos que varían (luz y los que marques "Varía cada mes") ----------
  // [{ id, pagoId, mes: "AAAA-MM", monto (total del recibo), creado, modificado, borrado? }]
  leerTodosLosRecibos() {
    return this.leerLista("recibos");
  },

  leerRecibos() {
    return this.leerTodosLosRecibos().filter(r => !r.borrado);
  },

  // Un recibo por pago y mes: si ya había uno, se reemplaza
  guardarRecibo(recibo) {
    const lista = this.leerTodosLosRecibos();
    const momento = this.ahora();
    const i = lista.findIndex(r => !r.borrado && r.pagoId === recibo.pagoId && r.mes === recibo.mes);
    if (i >= 0) lista[i] = { ...lista[i], ...recibo, modificado: momento };
    else lista.push({ ...recibo, id: this.nuevoId(), creado: momento, modificado: momento });
    return this.guardar("recibos", lista);
  },

  borrarRecibo(id) {
    return this.guardar("recibos", this.leerTodosLosRecibos().map(r =>
      r.id === id ? { ...r, borrado: true, modificado: this.ahora() } : r));
  },

  // parámetros del simulador "Si aceptan el acuerdo de casa" (solo simulación)
  leerAcuerdoSimulado() {
    return this.leer("acuerdoSimulado");
  },

  guardarAcuerdoSimulado(p) {
    return this.guardar("acuerdoSimulado", p);
  },

  leerFuturo() {
    return this.leerMapa("futuro");
  },

  guardarFuturo(cambios) {
    return this.guardar("futuro", { ...this.leerFuturo(), ...cambios });
  },

  // ---------- Días libres planeados ----------
  // Separados de las faltas reales (jornadas de 0 horas). Los borrados se marcan.
  leerTodosLosDiasLibres() {
    return this.leerLista("diasLibres");
  },

  leerDiasLibres() {
    return this.leerTodosLosDiasLibres().filter(d => !d.borrado);
  },

  guardarDiaLibre(dia) {
    const lista = this.leerTodosLosDiasLibres();
    const momento = this.ahora();
    const i = dia.id ? lista.findIndex(d => d.id === dia.id) : -1;
    if (i >= 0) lista[i] = { ...lista[i], ...dia, modificado: momento };
    else lista.push({ ...dia, id: this.nuevoId(), creado: momento, modificado: momento });
    return this.guardar("diasLibres", lista);
  },

  borrarDiaLibre(id) {
    const lista = this.leerTodosLosDiasLibres().map(d =>
      d.id === id ? { ...d, borrado: true, modificado: this.ahora() } : d);
    return this.guardar("diasLibres", lista);
  },

  // ---------- Pagos movidos: solo fechas, no dinero ----------
  leerPagosMovidos() {
    const todos = this.leerMapa("pagosMovidos", true);
    return Object.fromEntries(Object.entries(todos).filter(([, v]) => !v.borrado));
  },

  guardarPagoMovido(clave, datos) {
    const todos = this.leerMapa("pagosMovidos", true);
    const momento = this.ahora();
    const antes = todos[clave] && !todos[clave].borrado ? todos[clave] : { creado: momento };
    todos[clave] = { ...antes, ...datos, clave, borrado: false, modificado: momento };
    return this.guardar("pagosMovidos", todos);
  },

  quitarPagoMovido(clave) {
    const todos = this.leerMapa("pagosMovidos", true);
    if (!todos[clave]) return true;
    todos[clave] = { clave, borrado: true, modificado: this.ahora() };
    return this.guardar("pagosMovidos", todos);
  },

  // ---------- Dinero que tengo ----------
  leerDineroInicial() {
    return this.leer("dineroInicial");
  },

  guardarDineroInicial(valor) {
    return this.guardar("dineroInicial", valor);
  },

  // ---------- ¿Y si cobro...? ----------
  leerEscenarios() {
    return this.leer("escenarios"); // { menos, esperado, mas, porcentajeColchon } (null = valor por defecto)
  },

  guardarEscenarios(valores) {
    return this.guardar("escenarios", valores);
  },

  // ---------- Jornadas (días trabajados; no son dinero) ----------
  // Igual que los movimientos: los borrados se marcan, no se eliminan.
  leerTodasLasJornadas() {
    return this.leerLista("jornadas");
  },

  leerJornadas() {
    return this.leerTodasLasJornadas().filter(j => !j.borrado);
  },

  agregarJornada(jornada) {
    const lista = this.leerTodasLasJornadas();
    const momento = this.ahora();
    const nueva = { id: this.nuevoId(), fecha: jornada.fecha, horas: jornada.horas, creado: momento, modificado: momento };
    lista.push(nueva);
    return this.guardar("jornadas", lista) ? nueva : null;
  },

  actualizarJornada(id, cambios) {
    const lista = this.leerTodasLasJornadas().map(j =>
      j.id === id ? { ...j, ...cambios, modificado: this.ahora() } : j);
    return this.guardar("jornadas", lista);
  },

  borrarJornada(id) {
    return this.actualizarJornada(id, { borrado: true });
  },

  // ---------- Datos dañados (copias que guardó guardarDanado/leer) ----------
  // { clave: "texto original" } de todo lo que está en "rinde:dañado:<clave>"
  leerDanados() {
    const salida = {};
    const p = this.prefijo + "dañado:";
    try {
      for (let n = 0; n < localStorage.length; n++) {
        const k = localStorage.key(n);
        if (k && k.startsWith(p)) salida[k.slice(p.length)] = localStorage.getItem(k);
      }
    } catch (e) { /* sin almacenamiento */ }
    return salida;
  },

  // ---------- Respaldo ----------
  // Todo lo guardado en este dispositivo, listo para descargar.
  exportarTodo() {
    return {
      formato: "rinde-respaldo",
      versionFormato: this.VERSION_FORMATO,
      creado: this.ahora(),
      config: this.leerConfig(),
      datos: this.leerDatos(),
      movimientos: this.leerTodosLosMovimientos(),
      plan: this.leerPlan(),
      revision: this.leerRevision(),
      cuentas: this.leerLista("cuentas"),
      cuentasUltima: this.leer("cuentasUltima"),
      jornadas: this.leerTodasLasJornadas(),
      lineaTiempo: this.leerLineaTiempo(),
      escenarios: this.leerEscenarios(),
      dineroInicial: this.leerDineroInicial(),
      pagosMovidos: this.leerPagosMovidos(),
      diasLibres: this.leerTodosLosDiasLibres(),
      futuro: this.leerFuturo(),
      planeados: this.leerTodosLosPlaneados(),
      cambiosDatos: this.leerCambiosDatos(),
      simulaciones: this.leerLista("simulaciones"),
      acuerdoSimulado: this.leer("acuerdoSimulado"),
      planesDeuda: this.leerTodosLosPlanesDeuda(),
      deudasPropias: this.leerTodasLasDeudasPropias(),
      pagosPropios: this.leerTodosLosPagosPropios(),
      recibos: this.leerTodosLosRecibos(),
      notasConsejero: this.leerLista("notasConsejero"),
      acuerdos: this.leerTodosLosAcuerdos(),
      rentaCargosDesde: this.leer("rentaCargosDesde"),
      prioridad: this.leer("prioridad"),
      estratega: this.leer("estratega"),
      avisosTel: this.leer("avisosTel"),
      consejeroDijo: this.leerLista("consejeroDijo"),
      acuerdoRenta: this.leerLista("acuerdoRenta"),
      progreso: this.leer("progreso"),
      // Lo que solo vive en este aparato pero no debe perderse al restaurar
      cierres: this.leerMapa("cierres"),
      avisosVistos: this.leerMapa("avisosVistos"),
      // Copias de lo que la app no pudo leer (tipo incorrecto o texto roto): se guardan para que no se pierdan
      dañados: this.leerDanados()
    };
  },

  // Reemplaza TODO lo guardado por el contenido de un respaldo ya validado.
  // Si algo no se alcanza a guardar (almacenamiento lleno), vuelve a dejar todo como estaba y devuelve false.
  // los registros del respaldo llevan la hora de ahora y los que ya había y no vienen en el respaldo quedan marcados como
  reemplazarTodo(respaldo) {
    const config = this.leerConfig();
    const crudo = {};
    try { for (let n = 0; n < localStorage.length; n++) { const k = localStorage.key(n); if (k.startsWith(this.prefijo)) crudo[k] = localStorage.getItem(k); } } catch (e) { /* sin almacenamiento */ }
    const antes = this.aplicandoSync;
    this.aplicandoSync = true;
    let ok = true;
    const guardar = (k, v) => { if (!this.guardar(k, v)) ok = false; };
    const ahora = this.ahora();
    const conSync = typeof Sync !== "undefined";
    const lista = k => {
      const nueva = respaldo[k] || [];
      if (!conSync || !Sync.LISTAS.includes(k)) return nueva;
      const traidos = new Set(nueva.map(x => x && x.id));
      const sellados = nueva.map(x => x && typeof x === "object" ? { ...x, modificado: ahora } : x);
      const borrados = this.leerLista(k).filter(x => x.id !== undefined && !traidos.has(x.id))
        .map(x => ({ ...x, borrado: true, modificado: ahora }));
      return [...sellados, ...borrados];
    };
    const mapa = (k, nuevo) => {
      if (!conSync || !Sync.MAPAS.includes(k)) return nuevo;
      const sellado = Object.fromEntries(Object.entries(nuevo).map(([c, x]) => [c, x && typeof x === "object" ? { ...x, modificado: ahora } : x]));
      Object.entries(this.leerMapa(k, true)).forEach(([c, x]) => { if (!(c in sellado)) sellado[c] = { clave: c, borrado: true, modificado: ahora }; });
      return sellado;
    };
    try {
    guardar("movimientos", lista("movimientos"));
    guardar("plan", respaldo.plan || {});
    guardar("cuentas", lista("cuentas")); // un respaldo de antes de la v6 no las trae: queda todo junto, como estaba ese día
    if (respaldo.cuentasUltima) guardar("cuentasUltima", respaldo.cuentasUltima); else this.borrar("cuentasUltima");
    guardar("jornadas", lista("jornadas"));
    if (respaldo.lineaTiempo) guardar("lineaTiempo", respaldo.lineaTiempo);
    else this.borrar("lineaTiempo");
    if (respaldo.escenarios) guardar("escenarios", respaldo.escenarios);
    else this.borrar("escenarios");
    if (respaldo.dineroInicial) guardar("dineroInicial", respaldo.dineroInicial);
    else this.borrar("dineroInicial");
    guardar("pagosMovidos", mapa("pagosMovidos", respaldo.pagosMovidos || {}));
    guardar("diasLibres", lista("diasLibres"));
    guardar("futuro", respaldo.futuro || {});
    guardar("planeados", lista("planeados"));
    guardar("cambiosDatos", lista("cambiosDatos"));
    guardar("simulaciones", lista("simulaciones"));
    guardar("deudasPropias", lista("deudasPropias"));
    guardar("pagosPropios", lista("pagosPropios"));
    guardar("recibos", lista("recibos"));
    guardar("notasConsejero", lista("notasConsejero"));
    guardar("acuerdos", lista("acuerdos"));
    // Respaldo viejo con acuerdo de casa: se pasa a "Planear pagos" al leerlo
    if (respaldo.planesDeuda) guardar("planesDeuda", lista("planesDeuda"));
    else { this.borrar("planesDeuda"); if (respaldo.acuerdoRenta && respaldo.acuerdoRenta.length) guardar("acuerdoRenta", respaldo.acuerdoRenta); }
    if (respaldo.acuerdoSimulado) guardar("acuerdoSimulado", respaldo.acuerdoSimulado);
    else this.borrar("acuerdoSimulado");
    if (respaldo.prioridad) guardar("prioridad", respaldo.prioridad);
    else this.borrar("prioridad");
    if (respaldo.avisosTel) guardar("avisosTel", respaldo.avisosTel);
    if (respaldo.consejeroDijo) guardar("consejeroDijo", lista("consejeroDijo"));
    if (respaldo.estratega) guardar("estratega", respaldo.estratega); // un respaldo viejo no lo trae: se queda lo que hay
    if (respaldo.rentaCargosDesde) guardar("rentaCargosDesde", respaldo.rentaCargosDesde);
    else this.borrar("rentaCargosDesde");
    guardar("acuerdoRenta", respaldo.acuerdoRenta || []);
    // XP: el respaldo se une con lo que ya hay (el XP nunca baja); un respaldo sin XP no lo toca
    if (respaldo.progreso) guardar("progreso", this.unirProgreso(this.leer("progreso"), respaldo.progreso));
    // Solo de este aparato: un respaldo viejo (sin estas claves) no toca lo que ya hay
    ["cierres", "avisosVistos"].forEach(k => { if (respaldo[k]) guardar(k, respaldo[k]); });
    // Copias de datos dañados: se guardan tal cual, sin pisar una copia que ya hubiera aquí
    if (respaldo.dañados) Object.entries(respaldo.dañados).forEach(([k, t]) => {
      try { if (typeof t === "string" && !localStorage.getItem(this.prefijo + "dañado:" + k)) localStorage.setItem(this.prefijo + "dañado:" + k, t); } catch (e) { ok = false; }
    });
    if (respaldo.revision) guardar("revision", respaldo.revision);
    else this.borrar("revision");
    if (respaldo.datos) {
      guardar("datos", respaldo.datos);
    } else {
      this.borrar("datos");
    }
    this.guardarConfig({
      usarEjemplo: !respaldo.datos,
      primerUso: (respaldo.config && respaldo.config.primerUso) || config.primerUso || this.ahora(),
      ultimoRespaldo: config.ultimoRespaldo
    });
    guardar("formato", respaldo.versionFormato || 1);
    const meta = this.leerMetaSync();
    const reemplazo = {};
    (conSync ? Sync.VALORES : []).forEach(k => { if (this.leer(k) !== null) { meta[k] = ahora; reemplazo[k] = ahora; } });
    guardar("metaSync", meta);
    guardar("reemplazoSync", reemplazo);
    } finally { this.aplicandoSync = antes; }
    if (!ok) {
      try {
        Object.keys(localStorage).filter(k => k.startsWith(this.prefijo) && !(k in crudo)).forEach(k => localStorage.removeItem(k));
        Object.entries(crudo).forEach(([k, v]) => localStorage.setItem(k, v));
      } catch (e) { /* si ni esto se puede, el almacenamiento está bloqueado */ }
      return false;
    }
    this.migrar();
    if (conSync) Sync.programar();
    return true;
  },

  marcarRespaldoDescargado() {
    const ok = this.guardarConfig({ ultimoRespaldo: this.ahora() });
    try { if (typeof Xp !== "undefined") Xp.hizoRespaldo(); } catch (e) { /* el XP nunca debe romper el respaldo */ }
    return ok;
  },

  // Une dos copias del progreso (XP): lo ganado en cualquiera se queda
  unirProgreso(a, b) {
    if (!a) return b;
    if (!b) return a;
    return {
      ...a,
      desde: [a.desde, b.desde].filter(Boolean).sort()[0] || a.desde,
      ganados: { ...(b.ganados || {}), ...(a.ganados || {}) },
      avisos: { ...(b.avisos || {}), ...(a.avisos || {}) },
      respaldos: { ...(b.respaldos || {}), ...(a.respaldos || {}) },
      nivelVisto: Math.max(a.nivelVisto || 1, b.nivelVisto || 1),
      logros: { ...(b.logros || {}), ...(a.logros || {}) },
      flags: { ...(b.flags || {}), ...(a.flags || {}) },
      colchonAportes: Math.max(a.colchonAportes || 0, b.colchonAportes || 0),
      ultimaVisita: [a.ultimaVisita, b.ultimaVisita].filter(Boolean).sort().pop() || null
    };
  },

  // ---------- Resto de una idea anterior (sin uso) ----------
  /*
   * Sin esa activación, la app no envía datos a ningún servidor.
   */
  sincronizar() {
    return Promise.resolve({ activo: false });
  }
};

Almacen.alActualizar(VERSION_APP.numero); // la copia va antes de cambiar nada
Almacen.migrar();
