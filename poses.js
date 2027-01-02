/* TU PERSONAJE: qué pose sale y qué dice. No hace cuentas: lee Proyeccion, Plan, Vencimientos, Consejero, Metas y los movimientos.
 * El dibujo es una cartera neutra (tres ánimos). Orden: 1) lo bueno que acaba de pasar (10 minutos) 2) lo urgente 3) tu día (hasta mediodía) 4) cómo está tu dinero. */
const Poses = {
  MOMENTO: 10 * 60e3, get BASTANTE() { return 100 * escala(); },
  // pose: nombre para leer
  TODAS: {
    "falta": "Te falta", "vencido": "Pago vencido", "justo": "Vas justo", "poco": "Puedes gastar poco", "bastante": "Puedes gastar bastante", "cobro": "Hoy cobras", "reloj": "Mañana vence algo", "renta": "Pagaste la renta", "abono": "Abonaste a una deuda", "libre-deuda": "Terminaste una deuda", "trabajo": "Día de trabajo", "descanso": "Día libre", "regla": "Rompiste una regla", "meta": "Cumpliste una meta", "racha": "7 días anotando"
  },
  limpio: t => String(t || "").replace(/\s*\(.*\)\s*$/, "").trim(),

  reciente(fecha) { return Date.now() - new Date(fecha).getTime() < this.MOMENTO; },
  racha() { // días seguidos anotando, contando hoy
    const g = new Set(Almacen.leerMovimientos().filter(m => m.tipo === "gasto").map(m => Xp.fechaLocal(m.creado))); let n = 0;
    while (g.has(Jornadas.sumarDias(hoy(), -n))) n++;
    return n;
  },

  momento() {
    const nuevos = Almacen.leerMovimientos().filter(m => this.reciente(m.creado)).sort((a, b) => b.creado.localeCompare(a.creado));
    const meta = Almacen.leerPlaneados().find(g => Metas.esMeta(g) && this.reciente(g.modificado) && Metas.falta(g) < 0.005);
    if (meta) return ["meta", `¡Ya juntaste todo para ${meta.nombre}!`];
    const deuda = nuevos.find(m => m.tipo === "pagoDeuda");
    if (deuda) {
      const d = Datos.deudasDeAntes().find(x => x.id === deuda.deudaId), nombre = d ? d.nombre : "la deuda", debe = Datos.saldoReparto(deuda.deudaId);
      return debe < 0.005 ? ["libre-deuda", `¡Terminaste de pagar ${nombre}!`] : ["abono", `Abonaste ${dinero(deuda.monto)} a ${nombre}. Te quedan ${dinero(debe)}`];
    }
    const casa = nuevos.find(m => m.tipo === "gasto" && Plan.esPagoDeCasa(m));
    if (casa) {
      const f = (/@(\d{4}-\d{2}-\d{2})/.exec(casa.vencimiento) || [])[1], id = casa.vencimiento.replace(/-\d+@.*$/, "");
      const p = f && Vencimientos.entreBase(f, f).filter(i => i.id === id).flatMap(i => i.partes).find(x => x.clave === casa.vencimiento && !x.pagado);
      return ["renta", p ? `Pagaste ${dinero(casa.montoTotal || casa.monto)} de la casa. Faltan ${dinero(p.monto)}` : "Casa pagada. Un peso menos"];
    }
    if (nuevos.some(esCheque)) return ["cobro", "¡Ya cobraste!"];
    const roto = nuevos.find(m => (m.reglasFueraPlan || []).length); if (roto) return this.regla(roto);
    const n = nuevos.length ? this.racha() : 0;
    if (n && n % 7 === 0) return ["racha", `${n} días seguidos anotando`];
    return null;
  },
  regla(m) {
    const r = Vigilante.reglas().find(x => m.reglasFueraPlan.includes(x.id));
    return ["regla", `Me agarraron: te pasaste en ${r ? this.limpio(r.nombre).toLowerCase() : "una regla"}`];
  },

  actual(sem) {
    const ya = this.momento(); if (ya) return ya;
    const h = hoy(), man = Jornadas.sumarDias(h, 1);
    const debe = i => redondear(i.partes.filter(p => !p.pagado).reduce((s, p) => s + p.monto, 0));
    const vivos = (a, b) => Vencimientos.entre(a, b).filter(i => !i.alerta && !i.inmediato && debe(i) > 0.005);
    const venc = vivos(Vencimientos.desdeVencidos(h), Jornadas.sumarDias(h, -1)).filter(i => !i.planeado && !["recargo", "plandeuda"].includes(i.id))[0];
    if (venc && venc.partes.some(p => p.posible)) return ["vencido", `¿Ya pagaste ${this.limpio(venc.nombre)}? Toca ese pago en Lo que viene`];
    if (venc) return ["vencido", `Venció ${this.limpio(venc.nombre)} y no está pagado: ${dinero(debe(venc))}`];
    const motivo = Plan.motivoLibre(sem);
    if (Proyeccion.faltante(sem.pr) && !(sem.libre > 0.005)) return ["falta", motivo];
    const v = vivos(h, man)[0];
    if (v) return ["reloj", `${v.fecha === h ? "Hoy" : "Mañana"} vence ${this.limpio(v.nombre)}: ${dinero(debe(v))}`];
    const roto = Almacen.leerMovimientos().filter(m => m.fecha === h && (m.reglasFueraPlan || []).length).pop(); if (roto) return this.regla(roto);
    const plata = motivo; // el monto ya va arriba en el globo
    if ((sem.pr.porDia[h] || { lineas: [] }).lineas.some(l => l.tipo === "cheque" && !l.sinRegistrar)) return ["cobro", `¡Hoy cobras! ${plata}`];
    if (new Date().getHours() < 12) {
      const fin = [0, 6].includes(new Date().getDay()), trabaja = Almacen.leerJornadas().some(j => j.fecha === h) || (!fin && !Calendario.libreDe(h));
      return trabaja ? ["trabajo", `Día de trabajo. ${plata}`] : ["descanso", `Hoy no trabajas. ${plata}`];
    }
    if (sem.libre > 0.005) return [sem.libre >= this.BASTANTE ? "bastante" : "poco", sem.libre >= this.BASTANTE ? `¡Vas muy bien! ${plata}` : plata || "Te queda un poco para gastar"];
    return ["justo", motivo];
  },

  // El personaje: una cartera dibujada aquí mismo (sin imágenes). Tres ánimos: bien, justo y falta.
  ANIMO: { falta: "falta", vencido: "falta", regla: "justo", justo: "justo", poco: "justo", reloj: "justo" },
  imagenes: new Proxy({}, { get: () => true }), // siempre hay dibujo
  img(p, alt = "") { return this.cartera(this.ANIMO[p] || "bien", alt); },
  cartera(a, alt = "La cartera de Rinde") {
const bi=(x,y,g)=>`<g transform="translate(${x} ${y}) rotate(${g})"><rect x="-27" y="-20" width="54" height="52" rx="6" fill="#5fd890"/><rect x="-22" y="-15" width="44" height="42" rx="3" fill="none" stroke="#1d7a45" stroke-width="1.6"/><circle cy="4" r="8.5" fill="#1d7a45" opacity=".55"/></g>`,
 oj=x=>`<ellipse cx="${x}" cy="93" rx="13.5" ry="15" fill="#fff"/><ellipse cx="${x}" cy="95" rx="7.6" ry="9" fill="#0a1a38"/><circle cx="${x+2.8}" cy="91" r="3" fill="#fff"/>`,
 bo={bien:'<path d="M76 112q14 17 28 0z" fill="#0a1a38"/>',justo:'<path d="M80 115h20" stroke="#0a1a38" stroke-width="4.5" stroke-linecap="round"/>',falta:'<path d="M78 120q12-13 24 0z" fill="#0a1a38"/>'}[a],ce={bien:'',justo:'<path d="M57 73h17M106 73h17"/>',falta:'<path d="M55 77l18-8M125 77l-18-8"/>'}[a];
 const u = "cq" + (this._n = (this._n || 0) + 1);
 return `<svg class="px-yo px-cartera" viewBox="0 0 180 176" role="img" aria-label="${escapar(alt)}"><defs><radialGradient id="${u}" cx=".34" cy=".2" r="1"><stop offset="0" stop-color="#b9d6ff"/><stop offset=".38" stop-color="#5aa2ff"/><stop offset=".78" stop-color="#1f6fff"/><stop offset="1" stop-color="#0d3fa8"/></radialGradient></defs>
 <ellipse cx="66" cy="161" rx="15" ry="10" fill="#1a59d0"/><ellipse cx="114" cy="161" rx="15" ry="10" fill="#1a59d0"/><path d="M30 62q0-20 20-20h80q20 0 20 20v30H30z" fill="#0f3680"/>${a==='bien'?bi(62,36,-13)+bi(119,36,12)+bi(90,28,-1):a==='justo'?bi(104,43,9):''}
 <path d="M27 104q-17 6-16 25M153 104q17 ${a==='bien'?'-6 16-26':'6 16 25'}" stroke="#1a59d0" stroke-width="15" stroke-linecap="round" fill="none"/><path d="M22 74q0-15 15-14 53 7 106 0 15-1 15 14v58q0 28-29 28H51q-29 0-29-28z" fill="url(#${u})"/><path d="M32 76q0-7 8-6 50 6 100 0 8-1 8 6v55q0 19-20 19H52q-20 0-20-19z" fill="none" stroke="#e3efff" stroke-width="1.8" stroke-dasharray="6 5" opacity=".4"/>
 ${oj(67)}${oj(113)}<g fill="none" stroke="#0a1a38" stroke-width="4.5" stroke-linecap="round">${ce}</g>${bo}<circle cx="90" cy="138" r="8" fill="#ffd05a"/></svg>`;
  }
};
