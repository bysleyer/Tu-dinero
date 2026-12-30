/* MOTOR DEL ESTRATEGA: solo cuentas, nada de pantalla. Todo sale de Proyeccion (la misma cuenta de la app).
 * decisiones(): qué hacer con el faltante más cercano. estrategias(): en qué orden usar lo que sobra de cada cobro.
 * No supone horas extra ni pagos que no estén en la app. Nada se guarda ni se paga desde aquí. */
const Motor = {
  DIAS: 400,
  // Sin los aportes programados: aquí se decide a dónde va todo lo que sobra, y contarlos lo restaría dos veces
  _k: null, _v: {},
  memo(k, f) { const s = JSON.stringify([hoy(), Dinero.actual(), Almacen.leerMovimientos().length, Almacen.leerPlaneados(), Almacen.leerPlanesDeuda(), Almacen.leer("datos"), Almacen.leerPagosPropios(), Almacen.leerCambiosDatos(), Almacen.leerPlan(), Cuentas.firma()]); if (s !== this._k) { this._k = s; this._v = {}; } return k in this._v ? this._v[k] : (this._v[k] = f()); },
  calcular(mod = {}) { return Proyeccion.calcular({ horizonte: this.DIAS, sinAportes: true, ...mod }); },
  fin(pr, f) { const d = Object.keys(pr.porDia).filter(x => x <= f).sort().pop(); return d ? pr.porDia[d].saldoFin : 0; },
  minimo(pr, a, b) { return Object.keys(pr.porDia).filter(d => d >= a && d <= b).reduce((m, d) => Math.min(m, pr.porDia[d].saldoFin), Infinity); },

  // ---------- El hueco: caminos con su cuenta hecha ----------
  hueco() { return this.memo("hueco", () => { const pr = this.calcular(), f = Proyeccion.faltante(pr); return f ? { pr, f } : null; }); },
  decisiones() {
    return this.memo("dec", () => {
      const h = this.hueco(); if (!h) return [];
      const { pr, f } = h, sig = pr.cheques.find(c => c > f.fecha), r = [], hasta = sig ? Jornadas.sumarDias(sig, 6) : f.fin;
      const prueba = (id, x, mod) => { const q = this.calcular(mod); r.push({ id, ...x, mod, el: redondear(this.fin(q, f.fecha)), sig, luego: sig ? redondear(this.fin(q, sig) - (x.debe || 0)) : null, cierra: this.minimo(q, hoy(), hasta) >= -0.005 }); };
      // Pasar al próximo cobro lo que queda corto y ya está planeado a una deuda
      pr.lineas.filter(l => l.id === "plandeuda" && l.fecha <= f.fecha && f.cortos.some(n => l.nombre.startsWith(n))).slice(0, 1).forEach(l => {
        const m = -l.monto, parte = redondear(m - f.falta), al = (monto, fecha, n) => ({ fecha, monto: -monto, nombre: n });
        const quita = al(-m, l.fecha, "Se mueve");
        if (parte > 20 * escala()) { const p5 = 5 * escala(), a = Math.floor(parte / p5) * p5; prueba("partir", { titulo: `Paga ${dinero(a)} ahora y ${dinero(redondear(m - a))} con el otro cobro`, que: `Pide por escrito que te acepten ${dinero(a)} el ${Futuro.diaCorto(l.fecha)} y ${dinero(redondear(m - a))} el ${Futuro.diaCorto(sig)}.`, costo: "Necesita que te digan que sí", deudaId: l.deudaId }, { extras: [quita, al(a, l.fecha, "Primera parte"), al(redondear(m - a), sig, "Segunda parte")] }); }
        prueba("mover", { titulo: `Paga los ${dinero(m)} con el otro cobro`, que: `Pide por escrito pasar los ${dinero(m)} de la ${l.nombre.replace(/\s*\(.*/, "").toLowerCase()} al ${Futuro.diaCorto(sig)}.`, costo: "Necesita que te digan que sí", deudaId: l.deudaId }, { extras: [quita, al(m, sig, "Pago movido")] });
      });
      // Lo que ya sugiere "¿Cómo lo cubro?"
      const c = Cubrir.planear();
      if (c.f && (c.elegidas.length || c.prestamo)) {
        const com = c.elegidas.find(o => o.accion === "comida"), n = [...c.elegidas.map(o => o === com ? `súper a ${dineroCorto(Proyeccion.comidaMinima())}` : o.titulo.toLowerCase()), ...(c.prestamo ? [`préstamo de ${dineroCorto(c.prestamo.monto)}`] : [])];
        prueba("cubrir", { titulo: Proyeccion.lista(n).replace(/^./, x => x.toUpperCase()), que: "Pagas todo en su fecha, con lo que sugiere “¿Cómo lo cubro?”.", costo: c.prestamo ? `Te deja debiendo ${dineroCorto(c.prestamo.monto)} más${com ? " y haces un súper más chico" : ""}` : "Aprietas esta semana", debe: c.prestamo ? c.prestamo.monto : 0 }, Cubrir.juntar([...c.elegidas.map(o => o.mod), ...(c.prestamo ? [c.prestamo.mod] : [])]));
      }
      return r.filter(o => o.cierra);
    });
  },

  // ---------- Gastos que la app no espera (promedio de las últimas 4 semanas completas) ----------
  // No cuentan: el súper y el transporte (la app ya los aparta), los pagos fijos, lo que compraste de tus planeados y lo que ya pusiste en "Se repiten".
  sinEsperar() {
    return this.memo("fuera", () => {
      const lun = Plan.claveSemana(), d = Jornadas.sumarDias(lun, -28), ya = ["Súper", "Transporte", "Luz", "Internet", "Teléfono"];
      const rep = Almacen.leerPlaneados().filter(g => Planeados.seRepite(g)).map(g => ({ palabras: [g.nombre, Vigilante.normal(g.nombre).split(/\s+/).find(p => p.length > 3)].filter(Boolean) }));
      const ms = Almacen.leerMovimientos().filter(m => m.tipo === "gasto" && m.fecha >= d && m.fecha < lun && !ya.includes(m.categoria) && !m.vencimiento && !m.planeadoId && !rep.some(r => Vigilante.entra(r, m)));
      return { semana: redondear(ms.reduce((s, m) => s + m.monto, 0) / 4), movs: ms.sort((a, b) => b.monto - a.monto) };
    });
  },

  // ---------- Reparte lo que sobra de cada cobro, en orden, sin dejar ningún día en negativo ----------
  // Una deuda con pagos planeados trae i.plan = [{ fecha, monto }]: esos pagos ya están en la cuenta. Aquí van bajando lo que queda,
  // y lo que sobra solo la termina antes.
  repartir(pr, items, gastoSemana = 0) {
    const dias = Object.keys(pr.porDia).sort(), fin = dias[dias.length - 1], min = {}; let m = Infinity;
    const gasto = f => gastoSemana * Math.max(0, Jornadas.diasEntre(hoy(), f)) / 7;
    dias.slice().reverse().forEach(d => { m = Math.min(m, pr.porDia[d].saldoFin - gasto(d)); min[d] = m; });
    const cola = items.map(i => ({ ...i, queda: i.monto, pagos: [], listo: i.monto <= 0.005 ? "ya" : null })); let usado = 0;
    const alDia = c => cola.forEach(i => { // lo que ya pagó el plan hasta ese día
      if (i.listo || !i.plan) return;
      let q = redondear(i.monto - i.pagos.reduce((s, p) => s + p.monto, 0));
      for (const p of i.plan) { if (p.fecha > c) break; q = redondear(q - p.monto); if (q <= 0.005) { i.listo = p.fecha; break; } }
      i.queda = Math.max(0, q);
    });
    pr.cheques.filter(c => min[c] !== undefined && c < fin).forEach(c => {
      alDia(c);
      let libre = redondear(min[c] - usado);
      for (const i of cola) {
        if (i.queda <= 0.005) continue;
        const pago = Math.min(i.queda, libre); if (pago < Math.min(20 * escala(), i.queda) || pago <= 0.005) break;
        const v = redondear(pago < i.queda ? Math.floor(pago) : pago);
        i.queda = redondear(i.queda - v); i.pagos.push({ fecha: c, monto: v }); usado += v; libre = redondear(libre - v);
        if (i.queda <= 0.005) i.listo = c; else break;
      }
    });
    alDia(fin);
    return cola;
  }
};
