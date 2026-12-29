/*
 * CÓMO COBRA CADA PERSONA. La única fuente de los días de cobro y de cuánto llega en cada uno.
 * Se guarda en los datos: cobro = { tipo, cada, monto, desde, ancla, d1, d2 }
 *   tipo   "fijo" (siempre casi lo mismo) · "hora" (según las horas) · "varia" (cuenta con un mes flojo)
 *   cada   "semana" · "dos" (cada 2 semanas) · "quin" (2 veces al mes) · "mes"
 *   monto  lo que llega a la mano en cada cobro (en "varia", en un mes flojo)
 *   desde  primer cobro que cuenta la app: los de antes ya están en "Dinero que tengo"
 *   ancla  un día de cobro real (para "cada 2 semanas") · d1 y d2: días del mes (31 = último día)
 */
const Cobro = {
  NOMBRES: { semana: "cada semana", dos: "cada 2 semanas", quin: "2 veces al mes", mes: "cada mes" },
  POR_ANO: { semana: 52, dos: 26, quin: 24, mes: 12 },
  ANTES: 5, // un pago anotado hasta 5 días antes del día de cobro es el de ese cobro (los bancos adelantan)

  c() { return (Datos.actual && Datos.actual.cobro) || { tipo: "hora", cada: "semana" }; },
  porHora() { return this.c().tipo === "hora"; },
  varia() { return this.c().tipo === "varia"; },
  semanal() { return this.c().cada === "semana" && !this.varia(); },

  _delMes(f, dia) {
    const d = Jornadas.aFecha(f), ultimo = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    return d.getDate() === Math.min(dia || 1, ultimo);
  },
  es(f) {
    const c = this.c();
    if (this.varia()) return this._delMes(f, 31);
    if (c.cada === "quin") return this._delMes(f, c.d1) || this._delMes(f, c.d2);
    if (c.cada === "mes") return this._delMes(f, c.d1);
    if (c.cada === "dos") return Jornadas.diasEntre(c.ancla, f) % 14 === 0;
    return Jornadas.aFecha(f).getDay() === Math.max(0, Jornadas.DIAS.indexOf(Jornadas.config().diaDeCobro));
  },
  siguiente(f) { for (let i = 0; i < 70; i++, f = Jornadas.sumarDias(f, 1)) if (this.es(f)) return f; return f; },
  anterior(f) { for (let i = 0; i < 70; i++, f = Jornadas.sumarDias(f, -1)) if (this.es(f)) return f; return f; },
  // Los cobros de antes de empezar a usar la app no se esperan: ese dinero ya está contado
  cuenta(f) { const d = this.c().desde; return !d || f >= d; },

  // ¿De qué cobro es un pago anotado en esa fecha? (si cobra cada semana lo decide Jornadas, como siempre)
  deCheque(fecha) {
    const s = this.siguiente(fecha);
    if (this.varia()) return s;
    return Jornadas.diasEntre(fecha, s) <= this.ANTES ? s : this.anterior(fecha);
  },

  // Días de trabajo que paga un cobro (solo si cobra por hora)
  periodo(cobro) {
    if (this.semanal()) { const i = Jornadas.sumarDias(Plan.claveSemana(Jornadas.aFecha(cobro)), -7); return { inicio: i, fin: Jornadas.sumarDias(i, 6) }; }
    if (this.c().cada === "dos") { const i = Jornadas.sumarDias(Plan.claveSemana(Jornadas.aFecha(cobro)), -14); return { inicio: i, fin: Jornadas.sumarDias(i, 13) }; }
    return { inicio: this.anterior(Jornadas.sumarDias(cobro, -1)), fin: Jornadas.sumarDias(cobro, -1) };
  },

  // Lo que se espera de un cobro: { monto, horas, libres, semana }
  esperado(cobro) {
    const { inicio, fin } = this.periodo(cobro);
    return Datos.conFecha(inicio, () => {
      const c = this.c();
      if (c.tipo === "hora") {
        let neto = 0, horas = 0, libres = 0;
        for (let l = Plan.claveSemana(Jornadas.aFecha(inicio)); l <= fin; l = Jornadas.sumarDias(l, 7)) {
          const dom = Jornadas.sumarDias(l, 6), s = Proyeccion.horasEntre(l < inicio ? inicio : l, dom > fin ? fin : dom);
          neto += Jornadas.netoDeHoras(s.horas); horas += s.horas; libres += s.diasLibres;
        }
        return { monto: redondear(neto), horas, libres, semana: inicio };
      }
      let monto = c.monto || 0;
      if (c.tipo === "varia") {
        const mes = cobro.slice(0, 7), dias = Number(cobro.slice(8));
        // El mes en que empezó: solo la parte que quedaba, para no prometer dinero que quizá ya entró
        if (c.desde && c.desde.slice(0, 7) === mes) monto = monto * (dias - Number(c.desde.slice(8)) + 1) / dias;
        monto -= Almacen.leerMovimientos().filter(m => esCheque(m) && m.fecha.slice(0, 7) === mes).reduce((s, m) => s + m.monto, 0);
      }
      return { monto: redondear(Math.max(0, monto)), horas: 0, libres: 0, semana: inicio };
    });
  },

  // Lo que entra por semana, en promedio (para el plan de la semana)
  porSemana() {
    const c = this.c();
    if (c.tipo === "hora") { const j = Jornadas.config(); return redondear(Jornadas.netoDeHoras((j.diasDeTrabajo || []).length * j.horasPorDia)); }
    return redondear((c.monto || 0) * (this.varia() ? 12 : this.POR_ANO[c.cada] || 52) / 52);
  },

  // Nombre de la línea en la cuenta: las horas solo salen si cobra por hora
  nombre(e) {
    if (this.varia()) return "Lo que falta por entrar este mes (mes flojo)";
    if (!this.porHora()) return "Cobro";
    return `Cobro (${redondear(e.horas)} h${e.libres ? `, ${e.libres} ${e.libres === 1 ? "día libre" : "días libres"}` : ""})`;
  },
  // Frase completa: "Cobro cada 2 semanas, los viernes."
  texto() {
    const c = this.c(), dia = n => n >= 31 ? "el último día" : `el ${n}`;
    if (this.varia()) return `Lo que gano varía. Cuento con ${dinero(c.monto)} en un mes flojo.`;
    const cuando = c.cada === "quin" ? `2 veces al mes, ${dia(c.d1)} y ${dia(c.d2)}` : c.cada === "mes" ? `cada mes, ${dia(c.d1)}`
      : `${this.NOMBRES[c.cada]}, los ${Jornadas.config().diaDeCobro}${/s$/.test(Jornadas.config().diaDeCobro) ? "" : "s"}`;
    return `Cobro ${cuando}: ${this.porHora() ? "unos " : ""}${dinero(c.monto)}.`;
  }
};
