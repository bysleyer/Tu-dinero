/*
 * RESPALDO
 * - Guardar (archivo con contraseña opcional, por el menú de compartir del teléfono) y recuperar.
 * - Avisos en Hoy: respaldo viejo y datos inventados.
 * Todo pasa por Almacen (almacen.js). Tus datos no se envían a ningún servidor.
 */
const Respaldo = {
  DIAS_AVISO: 7,
  TIPOS_MOVIMIENTO: ["ingreso", "gasto", "pagoDeuda", "ajuste", "traspaso", "pagoTarjeta"],
  pendiente: null, // archivo ya revisado, esperando confirmación

  // ---------- Validación ----------
  // Revisa que unas cifras tengan lo que la app necesita. Devuelve lista de errores.
  validarDatos(d) {
    const errores = [];
    const esNum = v => typeof v === "number" && isFinite(v);
    if (!d || typeof d !== "object") return ["No trae cifras."];
    const ing = d.ingresos || {};
    if (!esNum(ing.pagoPorHora)) errores.push("Falta ingresos.pagoPorHora");
    if (!esNum(ing.horasPorSemana)) errores.push("Falta ingresos.horasPorSemana");
    if (!esNum(ing.brutoSemanal)) errores.push("Falta ingresos.brutoSemanal");
    if (!ing.netoSemanal || !esNum(ing.netoSemanal.monto)) errores.push("Falta ingresos.netoSemanal.monto");
    if (!ing.semanaMala || !esNum(ing.semanaMala.netoMinimo)) errores.push("Falta ingresos.semanaMala.netoMinimo");

    ["comida", "transporte"].forEach(id => { if (!(Array.isArray(d.gastosFijos) ? d.gastosFijos : []).some(g => g && g.id === id && esNum(g.monto))) errores.push(`Falta el gasto semanal "${id}"`); });
    if (!Array.isArray(d.deudasAtrasadas)) errores.push("Falta la lista deudasAtrasadas");
    if (!d.cobro || !["fijo", "hora", "varia"].includes(d.cobro.tipo) || !["semana", "dos", "quin", "mes"].includes(d.cobro.cada)) errores.push("Falta cómo cobras");
    if (!MONEDAS[d.moneda]) errores.push("Falta la moneda");
    return errores;
  },

  validarMovimiento(m) {
    return m && typeof m.id === "string" && this.TIPOS_MOVIMIENTO.includes(m.tipo)
      && typeof m.monto === "number" && isFinite(m.monto) && m.monto >= 0
      && /^\d{4}-\d{2}-\d{2}$/.test(m.fecha || "") && !isNaN(new Date(m.fecha + "T12:00:00"))
      && new Date(m.fecha + "T12:00:00").toISOString().slice(0, 10) === m.fecha; // "2026-02-31" no existe
  },

  // Revisa que cada clave opcional del respaldo tenga el TIPO que la app espera al arrancar
  // (lista de objetos, mapa de objetos, objeto, número...). Ausente o null = no viene, se acepta.
  // Devuelve el mensaje del primer problema, o "" si todo cuadra.
  validarTipos(r) {
    const esObj = v => v !== null && typeof v === "object" && !Array.isArray(v);
    const esNum = v => typeof v === "number" && isFinite(v);
    const hay = k => r[k] !== undefined && r[k] !== null;
    const listas = ["jornadas", "planeados", "cambiosDatos", "simulaciones", "diasLibres", "deudasPropias",
      "pagosPropios", "recibos", "notasConsejero", "acuerdos", "acuerdoRenta", "planesDeuda", "consejeroDijo", "cuentas"];
    for (const k of listas) {
      if (!hay(k)) continue;
      if (!Array.isArray(r[k])) return `La clave "${k}" del respaldo debe ser una lista.`;
      if (r[k].some(x => !esObj(x))) return `La clave "${k}" del respaldo tiene elementos dañados (cada uno debe ser un registro).`;
    }
    const objetos = ["plan", "config", "futuro", "lineaTiempo", "escenarios", "dineroInicial", "revision",
      "acuerdoSimulado", "prioridad", "estratega", "avisosTel", "cuentasUltima", "progreso", "pagosMovidos", "cierres", "avisosVistos", "dañados"];
    for (const k of objetos) {
      if (hay(k) && !esObj(r[k])) return `La clave "${k}" del respaldo debe ser un registro, no ${Array.isArray(r[k]) ? "una lista" : "un valor suelto"}.`;
    }
    if (hay("pagosMovidos") && Object.values(r.pagosMovidos).some(v => !esObj(v))) {
      return 'La clave "pagosMovidos" del respaldo tiene entradas dañadas.';
    }
    if (hay("cuentas")) {
      const dia = n => Number.isInteger(n) && n >= 1 && n <= 31;
      const buena = c => typeof c.id === "string" && typeof c.nombre === "string" && ["efectivo", "banco", "ahorro", "credito"].includes(c.tipo) && esNum(c.base) && typeof c.momento === "string"
        && /^\d{4}-\d{2}-\d{2}$/.test(c.desde || "") && (c.tipo !== "credito" || (dia(c.pago) && (c.corte == null || dia(c.corte)) && (c.saltos == null || Array.isArray(c.saltos))));
      if (r.cuentas.some(c => !buena(c))) return 'La clave "cuentas" del respaldo tiene una cuenta dañada.';
      if (r.cuentas.some(c => !c.borrado) && !r.cuentas.some(c => !c.borrado && c.tipo !== "credito")) return "El respaldo trae tarjetas sin ninguna cuenta para pagarlas.";
    }
    if (hay("dañados") && Object.values(r.dañados).some(v => typeof v !== "string")) return 'La clave "dañados" del respaldo debe traer textos.';
    if (hay("plan") && r.plan.sobres !== undefined && !esObj(r.plan.sobres)) return 'La clave "plan.sobres" del respaldo está dañada.';
    if (hay("plan") && r.plan.aportes != null && !(Array.isArray(r.plan.aportes) && r.plan.aportes.every(a => esObj(a) && typeof a.id === "string" && esNum(a.monto) && esObj(a.destino)
      && ["colchon", "meta", "cuenta"].includes(a.destino.tipo) && ["cobro", "semana", "dos", "mes", "libre"].includes(a.cada) && /^\d{4}-\d{2}-\d{2}$/.test(a.desde || "")
      && (a.fuera == null || typeof a.fuera === "boolean") && (a.hechos == null || (Array.isArray(a.hechos) && a.hechos.every(esObj)))))) return 'La clave "plan.aportes" del respaldo tiene un aporte dañado.';
    if (hay("dineroInicial") && !esNum(r.dineroInicial.monto)) return 'La clave "dineroInicial" del respaldo no trae un monto numérico.';
    if (hay("revision") && !esNum(r.revision.monto)) return 'La clave "revision" del respaldo no trae un monto numérico.';
    if (hay("lineaTiempo") && !esNum(r.lineaTiempo.dineroHoy)) return 'La clave "lineaTiempo" del respaldo no trae dineroHoy numérico.';
    if (hay("rentaCargosDesde") && !(typeof r.rentaCargosDesde === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.rentaCargosDesde))) {
      return 'La clave "rentaCargosDesde" del respaldo debe ser una fecha AAAA-MM-DD.';
    }
    if (r.versionFormato !== undefined && !esNum(r.versionFormato)) return 'La clave "versionFormato" del respaldo debe ser un número.';
    if (r.creado !== undefined && r.creado !== null && typeof r.creado !== "string") return 'La clave "creado" del respaldo debe ser texto.';
    return "";
  },

  // Lee el texto de un archivo y dice qué es. Devuelve { tipo, contenido, resumen } o { error }.
  analizar(texto) {
    let obj;
    try {
      obj = JSON.parse(texto);
    } catch (e) {
      return { error: "El archivo no se puede leer: no es un JSON válido." };
    }
    if (!obj || typeof obj !== "object") return { error: "El archivo está vacío o no es válido." };

    // Respaldo completo
    if (obj.formato === "rinde-respaldo") {
      if (!Array.isArray(obj.movimientos)) return { error: "El respaldo no trae la lista de movimientos." };
      const malos = obj.movimientos.filter(m => !this.validarMovimiento(m)).length;
      if (malos) return { error: `El respaldo tiene ${malos} movimiento(s) dañado(s). No se cargó nada.` };
      const jornadas = obj.jornadas || [];
      const jornadaBuena = j => j && typeof j.id === "string" && /^\d{4}-\d{2}-\d{2}$/.test(j.fecha || "")
        && typeof j.horas === "number" && j.horas >= 0;
      if (!Array.isArray(jornadas) || jornadas.some(j => !jornadaBuena(j))) {
        return { error: "El respaldo tiene jornadas dañadas. No se cargó nada." };
      }
      const errorTipos = this.validarTipos(obj);
      if (errorTipos) return { error: errorTipos + " No se cargó nada." };
      if (obj.versionFormato > Almacen.VERSION_FORMATO) {
        return { error: "Este respaldo es de una versión más nueva de la app. Actualiza la app primero." };
      }
      if (!obj.datos) return { error: "El respaldo no trae cómo cobras. No se cargó nada." };
      if (obj.datos) {
        const errores = this.validarDatos(obj.datos);
        if (errores.length) return { error: "Las cifras del respaldo están incompletas: " + errores.join("; ") };
      }
      const activos = obj.movimientos.filter(m => !m.borrado).length;
      const fecha = obj.creado ? fechaCorta(Resumen.aClave(new Date(obj.creado))) : "sin fecha";
      return {
        tipo: "respaldo",
        contenido: obj,
        resumen: [
          `Respaldo del <strong>${fecha}</strong>`,
          `<strong>${activos}</strong> movimiento(s) · <strong>${jornadas.filter(j => !j.borrado).length}</strong> jornada(s)`,
          "Trae cómo cobras, tus pagos y tus deudas"
        ],
        aviso: "Esto REEMPLAZA todo lo que hay en este dispositivo: movimientos, pagos, emergencias y cifras."
      };
    }

    if (obj.formato === "rinde-cifrado") return { tipo: "cifrado", contenido: obj };
    return { error: "Este archivo no es un respaldo de Rinde." };
  },

  aplicar(revisado) {
    const ok = revisado.tipo === "respaldo"
      ? Almacen.reemplazarTodo(revisado.contenido)
      : Almacen.guardarDatos(revisado.contenido);
    if (!ok) return false;
    location.reload();
    return true;
  },

  // ---------- Contraseña (el archivo sale cifrado del teléfono; sin la contraseña nadie lo abre, ni nosotros) ----------
  VUELTAS: 310000,
  a64: b => { let s = ""; new Uint8Array(b).forEach(x => { s += String.fromCharCode(x); }); return btoa(s); },
  de64: s => Uint8Array.from(atob(s), c => c.charCodeAt(0)),
  async llave(clave, sal, vueltas) {
    const m = await crypto.subtle.importKey("raw", new TextEncoder().encode(clave.normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: vueltas }, m, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  },
  async cifrar(texto, clave) {
    const sal = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const c = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await this.llave(clave, sal, this.VUELTAS), new TextEncoder().encode(texto));
    return JSON.stringify({ formato: "rinde-cifrado", version: 1, vueltas: this.VUELTAS, sal: this.a64(sal), iv: this.a64(iv), datos: this.a64(c) });
  },
  async abrirCifrado(o, clave) { // devuelve el texto, o null si la contraseña no es
    try {
      const vueltas = Number(o.vueltas); if (!(vueltas >= 1 && vueltas <= 5000000)) return null;
      const t = await crypto.subtle.decrypt({ name: "AES-GCM", iv: this.de64(o.iv) }, await this.llave(clave, this.de64(o.sal), vueltas), this.de64(o.datos));
      return new TextDecoder().decode(t);
    } catch (e) { return null; }
  },

  // ---------- Guardar el archivo: menú de compartir del teléfono (Archivos, Drive, WhatsApp…) o descarga ----------
  // Es .txt porque los teléfonos no dejan compartir .json
  _archivo: null,
  async descargar() {
    const clave = $("respaldo-clave").value, est = $("respaldo-estado"), b = $("descargar-respaldo");
    if (clave && clave.length < 6) { est.textContent = "La contraseña necesita 6 letras o números, o más."; return $("respaldo-clave").focus(); }
    if (clave && !(window.crypto && crypto.subtle)) { est.textContent = "Este navegador no puede poner contraseña. Déjala vacía o abre la app desde su dirección segura (https)."; return; }
    if (!clave && !await preguntar("¿Guardar sin contraseña?\nQuien tenga el archivo podrá ver tus cuentas.", "Guardar sin contraseña", "Poner contraseña")) return $("respaldo-clave").focus();
    b.disabled = true;
    try {
      const texto = this.textoRespaldo();
      this._archivo = new File([clave ? await this.cifrar(texto, clave) : texto], `rinde-${hoy()}.txt`, { type: "text/plain" });
    } catch (e) { b.disabled = false; est.textContent = "No se pudo crear el archivo. Prueba otra vez."; return; }
    b.disabled = false;
    await this.entregar(!!clave);
  },
  async entregar(conClave) {
    const a = this._archivo, est = $("respaldo-estado");
    if (navigator.canShare && navigator.canShare({ files: [a] })) {
      try { await navigator.share({ files: [a], title: "Respaldo de Rinde" }); return this.guardado(conClave); }
      catch (e) { if (e && e.name === "AbortError") { est.textContent = "No se guardó: cerraste el menú."; return; } /* si no se pudo compartir, se descarga */ }
    }
    const url = URL.createObjectURL(a), x = document.createElement("a");
    x.href = url; x.download = a.name; document.body.appendChild(x); x.click(); x.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    this.guardado(conClave);
  },
  guardado(conClave) {
    Almacen.marcarRespaldoDescargado();
    $("respaldo-clave").value = "";
    this.mostrar(); this.mostrarAvisos();
    $("respaldo-estado").textContent = conClave ? "Listo. Anota la contraseña en un lugar seguro: sin ella el archivo no se abre." : "Listo. Guárdalo donde solo tú lo veas.";
    Pantalla.aviso("Respaldo guardado");
  },

  // ---------- Movimientos para una hoja de cálculo (.csv) · Plan 2, 2.6 ----------
  // fecha, tipo, categoría, nota, monto. Se arma aquí, en el teléfono: no se envía a ningún lado ni se guarda nada.
  //   · Montos siempre positivos y con punto decimal (el tipo dice si entra o sale). Una fila por movimiento, de la fecha más vieja a la más nueva.
  //   · "Pago de deuda" y "Ajuste de saldo" llevan el nombre de la deuda en "categoría" (el ajuste trae el saldo nuevo).
  //   · Comillas en lo que lleva coma, comilla o salto de línea; un texto que empieza con = + - @ lleva un apóstrofo para que la hoja no lo tome por fórmula.
  // La columna "cuenta" solo sale si tienes cuentas
  get CSV_COLUMNAS() { return ["fecha", "tipo", "categoría", "nota", "monto", ...(Cuentas.hay() ? ["cuenta"] : [])]; },

  celdaCsv(valor) {
    let t = String(valor == null ? "" : valor);
    if (/^[=+\-@\t\r]/.test(t)) t = "'" + t;
    return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  },

  filasCsv() {
    const deuda = id => { const d = Datos.deudasDeAntes().find(x => x.id === id); return d ? d.nombre : "Una deuda que ya no está"; };
    return Almacen.leerMovimientos().slice().sort((a, b) => (a.fecha + (a.creado || "")).localeCompare(b.fecha + (b.creado || ""))).map(m => {
      const tipo = m.tipo === "gasto" ? "Gasto" : m.tipo === "ingreso" ? (esCheque(m) ? "Cheque" : "Otro ingreso") : m.tipo === "pagoDeuda" ? "Pago de deuda" : m.tipo === "ajuste" ? "Ajuste de saldo" : m.tipo === "pagoTarjeta" ? "Pago de tarjeta" : m.tipo === "traspaso" ? "Entre mis cuentas" : (m.tipo || "");
      const categoria = m.tipo === "gasto" ? (m.categoria || "") : (m.tipo === "pagoDeuda" || m.tipo === "ajuste") ? deuda(m.deudaId) : "";
      return [m.fecha, tipo, categoria, m.nota || "", (Math.round(Number(m.monto) * 100) / 100).toFixed(2), ...(Cuentas.hay() ? [m.tipo === "ajuste" ? "" : Cuentas.nombreDe(Cuentas.cuentaDe(m))] : [])];
    });
  },

  // Texto del .csv. "separador" de líneas: \r\n para el archivo (como lo espera Excel) y \n para pegar
  textoCsv(salto = "\r\n") {
    return [this.CSV_COLUMNAS, ...this.filasCsv()].map(f => f.map(c => this.celdaCsv(c)).join(",")).join(salto) + salto;
  },

  bajarCsv() {
    const n = this.filasCsv().length;
    if (!n) { $("csv-estado").textContent = "No hay movimientos para bajar."; return; }
    // El \uFEFF del principio hace que Excel muestre bien las tildes
    const blob = new Blob(["\uFEFF" + this.textoCsv()], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rinde-movimientos-${hoy()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    $("csv-copia").hidden = true;
    $("csv-estado").textContent = `Listo: ${n} ${n === 1 ? "movimiento" : "movimientos"}. Si el teléfono no bajó el archivo, usa "Copiar para pegar en Notas".`;
    Pantalla.aviso("Archivo .csv listo");
  },

  async copiarCsv() {
    const n = this.filasCsv().length;
    if (!n) { $("csv-estado").textContent = "No hay movimientos para copiar."; return; }
    const texto = this.textoCsv("\n"), caja = $("csv-copia");
    try {
      await navigator.clipboard.writeText(texto);
      caja.hidden = true;
      $("csv-estado").textContent = `Copiado (${n} ${n === 1 ? "movimiento" : "movimientos"}). Pégalo en Notas, Numbers o Excel.`;
    } catch (e) {
      // Si el teléfono no deja copiar solo, se muestra el texto ya seleccionado
      caja.hidden = false;
      caja.value = texto;
      caja.focus();
      caja.select();
      $("csv-estado").textContent = "Mantén el dedo sobre el texto, toca \"Copiar\" y pégalo en Notas, Numbers o Excel.";
    }
  },

  // ---------- Copiar y pegar (para iPhone y páginas donde no se puede descargar) ----------
  textoRespaldo() {
    const contenido = Almacen.exportarTodo();
    contenido.saldos = Datos.deudas().map(d => ({ id: d.id, nombre: d.nombre, saldo: Datos.saldoDeuda(d.id) }));
    contenido.origenDatos = Datos.origen;
    if (!contenido.datos) contenido.datos = null;
    return JSON.stringify(contenido);
  },

  async copiar() {
    const texto = this.textoRespaldo();
    const caja = $("respaldo-copia");
    try {
      await navigator.clipboard.writeText(texto);
      caja.hidden = true;
      $("respaldo-copia-estado").textContent = "Copiado. Pégalo en Notas o mándatelo por correo y guárdalo.";
    } catch (e) {
      // Si el teléfono no deja copiar solo, se muestra el texto ya seleccionado
      caja.hidden = false;
      caja.value = texto;
      caja.focus();
      caja.select();
      $("respaldo-copia-estado").textContent = "Mantén el dedo sobre el texto, toca \"Copiar\" y pégalo en Notas.";
    }
    Almacen.marcarRespaldoDescargado();
    this.mostrar();
    this.mostrarAvisos();
  },

  conectarPegado(textoId, botonId, cajaId) {
    $(botonId).addEventListener("click", () => {
      const texto = $(textoId).value.trim();
      if (!texto) return this.mostrarRevision(cajaId, { error: "Pega primero el texto del respaldo." });
      this.mostrarRevision(cajaId, this.analizar(texto));
    });
  },

  // ---------- Selector de archivo (lo usan Respaldo y Primera vez) ----------
  conectarSelector(inputId, cajaId) {
    $(inputId).addEventListener("change", async e => {
      const archivo = e.target.files[0];
      e.target.value = ""; // permite elegir el mismo archivo otra vez
      if (!archivo) return;
      let texto = "";
      try {
        texto = await archivo.text();
      } catch (err) {
        return this.mostrarRevision(cajaId, { error: "No se pudo leer el archivo." });
      }
      this.mostrarRevision(cajaId, this.analizar(texto));
    });
  },

  mostrarRevision(cajaId, revisado) {
    const caja = $(cajaId);
    caja.hidden = false;
    if (revisado.error) {
      this.pendiente = null;
      caja.innerHTML = `<p class="error">✗ ${escapar(revisado.error)}</p>`;
      return;
    }
    if (revisado.tipo === "cifrado") {
      this.pendiente = null;
      caja.innerHTML = `<form class="rs-clave"><label for="${cajaId}-clave">Este respaldo tiene contraseña</label><input id="${cajaId}-clave" type="password" autocomplete="current-password"><p class="error" role="alert"></p><button type="submit" class="boton-grande deuda">Abrir respaldo</button></form>`;
      const f = caja.querySelector("form"); f.querySelector("input").focus();
      f.addEventListener("submit", async e => {
        e.preventDefault(); const b = f.querySelector("button"); b.disabled = true;
        const t = window.crypto && crypto.subtle ? await this.abrirCifrado(revisado.contenido, f.querySelector("input").value) : null;
        b.disabled = false;
        if (t === null) { f.querySelector(".error").textContent = "Con esa contraseña no abre. Prueba otra vez."; return; }
        const r = this.analizar(t); this.mostrarRevision(cajaId, r.tipo === "cifrado" ? { error: "El archivo está dañado." } : r);
      });
      return;
    }
    this.pendiente = revisado;
    caja.innerHTML = `
      <ul class="revision-lista">${revisado.resumen.map(r => `<li>${r}</li>`).join("")}</ul>
      <p class="revision-aviso">${revisado.aviso}</p>
      <button class="boton-grande deuda" data-confirmar-carga>Sí, cargar este archivo</button>
      <button class="boton-grande cancelar" data-cancelar-carga>Cancelar</button>`;
    caja.querySelector("[data-confirmar-carga]").addEventListener("click", () => {
      if (!this.pendiente || !this.aplicar(this.pendiente)) {
        caja.innerHTML = `<p class="error">✗ No se pudo guardar en este dispositivo.</p>`;
      }
    });
    caja.querySelector("[data-cancelar-carga]").addEventListener("click", () => {
      this.pendiente = null;
      caja.hidden = true;
      caja.innerHTML = "";
    });
  },

  // ---------- Pantalla Respaldo ----------
  diasDesde(iso) {
    if (!iso) return null;
    const inicio = new Date(iso);
    const a = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate());
    const h = new Date();
    const b = new Date(h.getFullYear(), h.getMonth(), h.getDate());
    return Math.round((b - a) / 86400000);
  },

  abrir() {
    $("pantalla-inicio").hidden = true;
    $("pantalla-respaldo").hidden = false;
    $("respaldo-revision").hidden = true;
    window.scrollTo(0, 0);
    this.mostrar();
  },

  cerrar() {
    $("pantalla-respaldo").hidden = true;
    $("pantalla-inicio").hidden = false;
    window.scrollTo(0, 0);
  },

  mostrar() {
    const config = Almacen.leerConfig();
    const dias = this.diasDesde(config.ultimoRespaldo);
    $("respaldo-ultimo").textContent = config.ultimoRespaldo
      ? `Último respaldo: ${fechaCorta(Resumen.aClave(new Date(config.ultimoRespaldo)))}` +
        (dias === 0 ? " (hoy)" : ` (hace ${dias} ${dias === 1 ? "día" : "días"})`)
      : "Todavía no has hecho un respaldo.";
    const nMov = this.filasCsv().length;
    $("csv-info").innerHTML = nMov
      ? `Un archivo <b>.csv</b> con tus ${nMov} ${nMov === 1 ? "movimiento" : "movimientos"}: fecha, tipo, categoría, nota y monto. Se hace en tu teléfono; no se envía a ningún lado.`
      : "Todavía no hay movimientos que bajar.";
    if (typeof Papelera !== "undefined") Papelera.dibujar();
    if (typeof Candado !== "undefined") Candado.dibujar();
    if (typeof Sync !== "undefined") Sync.mostrarEstado();
    this.mostrarDanados();
    $("respaldo-origen").textContent = Datos.origen === "ejemplo"
      ? "Estás viendo datos inventados."
      : "Estás usando tus propias cifras.";
  },

  // Aviso discreto: hay datos que la app no pudo leer (se guardaron aparte y van en el respaldo, clave "dañados")
  mostrarDanados() {
    const claves = Object.keys(Almacen.leerDanados());
    let p = $("respaldo-danados");
    if (!claves.length) { if (p) p.remove(); return; }
    if (!p) {
      p = document.createElement("p");
      p.id = "respaldo-danados";
      p.className = "nota-sobre";
      $("respaldo-origen").after(p);
    }
    p.textContent = `Aviso: ${claves.length === 1 ? "1 dato no se pudo leer" : claves.length + " datos no se pudieron leer"} (${claves.join(", ")}). Se guardó una copia aparte y va dentro del respaldo que descargues, para que no se pierda.`;
  },

  // ---------- Avisos en la pantalla principal ----------
  mostrarAvisos() {
    const config = Almacen.leerConfig();
    const dias = this.diasDesde(config.ultimoRespaldo || config.primerUso);
    const avisoRespaldo = $("aviso-respaldo");
    if (dias != null && dias > this.DIAS_AVISO) {
      avisoRespaldo.textContent = `Hace ${dias} días que no haces respaldo.`;
      avisoRespaldo.hidden = false;
    } else {
      avisoRespaldo.hidden = true;
    }
    $("aviso-ejemplo").hidden = Datos.origen !== "ejemplo";
  },

  // Borra lo inventado y abre la entrada
  async empezar() {
    if (!await preguntar("¿Empezar con tus datos?\nLos datos inventados se borran.", "Empezar", "Ahora no")) return;
    if (typeof AvisosFono !== "undefined") await AvisosFono.olvida();
    Almacen.borrarTodo(["terminos", "uso"]); location.reload();
  },
  async borrarTodo() {
    if (!await preguntar("¿Borrar todos tus datos de este teléfono?\nNo se puede deshacer. Si los quieres conservar, haz antes un respaldo.", "Borrar todo", "Cancelar")) return;
    if (typeof AvisosFono !== "undefined") await AvisosFono.olvida();
    Almacen.borrarTodo(); location.reload();
  },

  iniciar() {
    $("borrar-todo").addEventListener("click", () => this.borrarTodo());
    $("abrir-respaldo").addEventListener("click", () => this.abrir());
    $("volver-respaldo").addEventListener("click", () => this.cerrar());
    $("descargar-respaldo").addEventListener("click", () => this.descargar());
    $("copiar-respaldo").addEventListener("click", () => this.copiar());
    $("bajar-csv").addEventListener("click", () => this.bajarCsv());
    $("copiar-csv").addEventListener("click", () => this.copiarCsv());
    this.conectarPegado("pegar-respaldo", "revisar-pegado", "respaldo-revision");
    $("aviso-ejemplo").addEventListener("click", () => this.empezar());
    $("aviso-respaldo").addEventListener("click", () => this.abrir());
    this.conectarSelector("cargar-respaldo", "respaldo-revision");
    if (typeof Papelera !== "undefined") Papelera.iniciar();
    this.mostrarAvisos();
  }
};

if (Datos.actual) Respaldo.iniciar();
else if (!$("estado-carga").textContent) Entrada.abrir();
