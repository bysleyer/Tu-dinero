/*
 * AYUDA: la guía al empezar (4 pasos), el botón "?" de cada pantalla y las lecciones cortas (Más → Aprende).
 * Las cifras de las lecciones salen de la misma cuenta que usa la app, en el momento de abrirlas. Aquí no se calcula nada nuevo.
 */
const Ayuda = {
  _antes: null,
  // ---------- Ventana ----------
  hoja(html, titulo = "Ayuda") {
    let v = $("ay-velo");
    if (!v) { this._antes = document.activeElement; v = document.createElement("div"); v.id = "ay-velo"; v.className = "ay-velo"; document.body.append(v); }
    v.innerHTML = `<div class="ay-hoja" role="dialog" aria-modal="true" aria-label="${escapar(titulo)}" tabindex="-1">${html}</div>`;
    document.body.style.overflow = "hidden"; v.firstChild.focus({ preventScroll: true });
  },
  cerrar() { const v = $("ay-velo"); if (!v) return; v.remove(); document.body.style.overflow = ""; if (this._antes && this._antes.isConnected) this._antes.focus({ preventScroll: true }); this._antes = null; },

  // ---------- Ayuda de cada pantalla: para qué sirve y qué hacer ahí ----------
  PANTALLAS: {
    "pantalla-inicio": ["Hoy", ["<b>Puedes gastar</b> es lo que puedes usar sin fallar en ningún pago de los próximos 3 meses.", "<b>Para después</b> es dinero que tienes, pero ya está comprometido.", "Toca <b>Anotar</b> cada vez que gastes o cobres. Toca lo que tienes para corregirlo."]],
    "pantalla-futuro": ["Futuro", ["Muestra cuánto te queda cada día, con tus cobros y tus pagos.", "Si un día sale en rojo, ese día falta dinero. Tócalo para ver por qué.", "<b>¿Y si…?</b> prueba un gasto o un cobro distinto sin cambiar nada."]],
    "pantalla-calendario": ["Calendario", ["Cada día muestra lo que cobras y lo que vence.", "Toca un día para ver el detalle."]],
    "pantalla-deudas": ["Mis deudas", ["Anota lo que debes en total. Cada pago que registres lo baja.", "<b>Planear pagos</b> aparta ese dinero antes de que lo gastes.", "El <b>día de libertad</b> cambia solo, según lo que te sobra."]],
    "pantalla-pagosfijos": ["Pagos fijos", ["Aquí va lo que pagas todos los meses: casa, luz, internet, suscripciones.", "Cuando pagues uno, toca <b>Ya lo pagué</b> en Lo que viene.", "¿Un mes no toca? Púlsalo y elige Pausar."]],
    "pantalla-planeados": ["Metas", ["Pon lo que quieres comprar y para cuándo.", "La app te dice si cabe y cuánto apartar en cada cobro."]],
    "pantalla-movimientos": ["Movimientos", ["Todo lo que anotaste, día por día.", "Toca uno para corregirlo o borrarlo. Lo borrado se puede recuperar por 30 días."]],
    "pantalla-resumen": ["A dónde va", ["Suma tus gastos por categoría.", "<b>¿Cuadra?</b> compara la app con lo que de verdad tienes."]],
    "pantalla-plan": ["Plan y sobres", ["Un <b>sobre</b> marca dinero que ya tiene uso. No lo mueve de sitio.", "El <b>colchón</b> es para emergencias: empieza con una semana de gastos."]],
    "pantalla-consejero": ["Tu consejero", ["<b>Ahora:</b> si te va a faltar dinero, te da caminos con la cuenta hecha.", "<b>Estrategia:</b> en qué orden usar lo que te sobra.", "<b>Oficina:</b> lo que debe saber de ti, tus decisiones y tus topes.", "Lo simple lo contesta la app. Para lo demás, puedes preguntarle a tu propia IA."]],
    "pantalla-avisosfono": ["Notificaciones", ["Rinde te avisa aunque no la abras: pagos, cobros y si te va a faltar dinero.", "En <b>Cómo te habla</b> eliges el tono. Toca <b>Otra frase</b> para oírlo y <b>Mándamelo</b> para probar.", "En <b>Ajustes</b> cambias las horas y cuántos avisos quieres, o los pausas.", "Tu nombre y tus montos no salen del teléfono: solo las horas y la dirección para avisarte."]],
    "pantalla-datosfijos": ["Datos fijos", ["Aquí cambias cómo y cuánto cobras, el súper, el transporte y la meta del colchón.", "Lo que cambies vale desde la fecha que elijas. Lo que ya pasó no se toca."]],
    "pantalla-respaldo": ["Respaldo", ["Tus datos solo están en este teléfono. Si lo pierdes o borras la app, se van.", "Guarda una copia cada semana en un lugar que no sea este teléfono."]]
  },
  pantalla(id) {
    const [t, l] = this.PANTALLAS[id];
    this.hoja(`<h2>${t}</h2><ul class="ay-fi">${l.map(x => `<li><span>${x}</span></li>`).join("")}</ul>${id === "pantalla-inicio" ? '<button type="button" class="en-b en-w" data-ay-guia>Ver la guía otra vez</button><button type="button" class="en-b en-w" data-ay-aprende>Lecciones de un minuto</button>' : ""}<button type="button" class="en-b" data-ay-cerrar>Entendido</button>`, t);
  },
  botones() {
    Object.keys(this.PANTALLAS).forEach(id => {
      const m = $(id), h = m && m.querySelector("h1"); if (!h || m.querySelector(".ay-btn")) return;
      const b = document.createElement("button"); b.type = "button"; b.className = "ay-btn"; b.dataset.ayPantalla = id; b.setAttribute("aria-label", "Ayuda de esta pantalla"); b.textContent = "?";
      if (id === "pantalla-inicio") { m.querySelector(".cabeza-inicio").insertBefore(b, $("campana")); return; }
      const c = document.createElement("div"); c.className = "ay-tit"; h.replaceWith(c); c.append(h, b);
    });
  },

  // ---------- Guía al empezar ----------
  paso: -1,
  GUIA: [
    [() => $("dinero-tengo"), () => ["Esto es lo que tienes", "Banco y efectivo, juntos. Baja cuando anotas un gasto y sube cuando cobras."]],
    [() => document.querySelector(".px-globo") || $("dinero-tengo"), () => {
      const s = Plan.semanaReal(), t = Dinero.actual();
      return ["El número más importante", s.libre > 0.005 ? `Tienes ${dinero(t)}, pero parte ya tiene dueño. Puedes gastar ${dinero(s.libre)} sin fallar en ningún pago.` : `Tienes ${dinero(t)}, pero ya está comprometido. Por eso dice ${dinero(0)} y te explica el motivo.`];
    }],
    [() => $("proximos-pagos") && $("proximos-pagos").closest("section"), () => ["Lo que viene", "Tus próximos cobros y pagos, en orden. Así nada te toma por sorpresa."]],
    [() => $("nav-registrar"), () => ["Anota cada gasto", "Es lo único que tienes que hacer todos los días. Son tres toques."]]
  ],
  guia(n) {
    let g = $("ay-guia"); if (g) g.remove();
    const fin = () => { this.paso = -1; document.body.style.overflow = ""; Almacen.guardarConfig({ guia: "vista" }); };
    if (n >= this.GUIA.length) return fin();
    const e = this.GUIA[n][0]();
    if (!e || !e.getClientRects().length) return this.guia(n + 1);
    this.paso = n; document.body.style.overflow = "";
    if (e.closest("main")) e.scrollIntoView({ block: "center" });
    const r = e.getBoundingClientRect(), p = 6, alto = innerHeight, y0 = Math.max(8, r.top - p), y1 = Math.min(alto - 8, r.bottom + p), arriba = r.top + r.height / 2 < alto / 2, u = n === this.GUIA.length - 1, [t, x] = this.GUIA[n][1]();
    g = document.createElement("div"); g.id = "ay-guia"; g.className = "ay-guia";
    g.innerHTML = `<div class="ay-luz" style="left:${r.left - p}px;top:${y0}px;width:${r.width + p * 2}px;height:${y1 - y0}px"></div>
      <div class="ay-tip" role="dialog" aria-modal="true" aria-label="Guía" style="${arriba ? `top:${Math.min(y1 + 16, alto - 220)}px` : `bottom:${Math.min(alto - y0 + 16, alto - 220)}px`}"><h2>${t}</h2><p>${x}</p>
      <div><span class="en-nota">${n + 1} de ${this.GUIA.length}</span><span><button type="button" class="en-b en-l" data-ay-salta style="display:inline-flex">Saltar</button><button type="button" class="en-b" data-ay-sigue style="display:inline-flex">${u ? "Listo" : "Seguir"}</button></span></div></div>`;
    document.body.append(g); document.body.style.overflow = "hidden"; g.querySelector("[data-ay-sigue]").focus({ preventScroll: true });
  },

  // ---------- Lecciones ----------
  LECCIONES: {
    puedes: ["Qué es “Puedes gastar”", "Por qué no es lo mismo que lo que tienes", () => {
      const s = Plan.semanaReal(), a = s.apretado, t = Dinero.actual();
      return `<p>Lo que tienes no es lo mismo que lo que puedes gastar: parte ya tiene dueño. La app sigue tus cobros y tus pagos por 3 meses, busca el día en que te queda menos, y ese es tu número.</p>
        <ul class="ay-fi"><li><span>Tienes hoy</span><b>${dinero(t)}</b></li>${a ? `<li><span>Tu día más apretado<small>${Futuro.dia(a.fecha)}</small></span><b>${Futuro.plata(a.saldo)}</b></li>` : ""}<li><span>Puedes gastar</span><b>${dinero(s.libre)}</b></li></ul>`;
    }],
    deudas: ["Salir de las deudas", "Por cuál empezar", () => {
      const d = Datos.deudas().map(x => [x.nombre, Datos.saldoReparto(x.id)]).filter(x => x[1] > 0.005).sort((a, b) => a[1] - b[1]);
      return d.length ? `<p>Una forma sencilla: paga lo mínimo en todas y pon lo extra en <b>la más pequeña</b>. Cuando la termines, ese pago pasa a la siguiente.</p>
        <ul class="ay-fi">${d.map(([n, m], i) => `<li><span>${escapar(n)}<small>${i ? "Después" : "Primero esta"}</small></span><b>${dinero(m)}</b></li>`).join("")}</ul>
        <p class="en-nota">Si una cobra intereses altos, conviene pagar esa primero: te sale más barato.</p>` : `<p>No tienes deudas anotadas. Si un día tomas una, agrégala en Debo con su fecha, para que la app aparte el pago.</p>`;
    }],
    colchon: ["Tu primer colchón", "Cuánto y cómo empezar", () => {
      const m = Plan.metaColchon(), ya = Proyeccion.colchon(), falta = Math.max(0, m - ya), r = signo() === "RD$" ? 50 : 5, c = Math.max(r, Math.ceil(falta / 8 / r) * r);
      return `<p>Es dinero que no tocas, para una emergencia. Empieza con <b>una semana de tus gastos</b>.</p><ul class="ay-fi"><li><span>Tu meta</span><b>${dinero(m)}</b></li><li><span>Llevas</span><b>${dinero(ya)}</b></li></ul>
        <p>${falta > 0.005 ? `Guardando <b>${dinero(c)}</b> cada vez que cobras, lo tienes en ${Math.ceil(falta / c)} cobros. Si un mes no puedes, sigue el próximo.` : "Ya lo tienes. Si lo usas, vuelve a llenarlo antes que otra cosa."}</p>`;
    }],
    ia: ["Preguntarle a tu IA", "Qué ve y qué no", () => `<p>En <b>Tu consejero</b> puedes escribir una pregunta. Lo simple lo contesta la app. Para lo demás, arma un texto con tu situación y tú lo pegas en ChatGPT, Claude, Gemini o la que uses.</p>
      <ul class="ay-fi"><li><span>Rinde no manda nada<small>Tú copias y tú pegas</small></span></li><li><span>Lees todo antes<small>Lleva tus montos, pagos y deudas</small></span></li><li><span>Puede equivocarse<small>Compara lo que te diga con la app</small></span></li></ul>`],
    avisos: ["Que te avise a tiempo", "Notificaciones a tu manera", () => `<p>Un pago que se olvida sale caro. Rinde te avisa antes, aunque no la abras.</p>
      <ul class="ay-fi"><li><span>1. Instálala<small>En iPhone, desde Safari: Compartir y luego Agregar a inicio</small></span></li><li><span>2. Actívalas<small>Más, Notificaciones, Activar</small></span></li><li><span>3. Pruébalas<small>Toca “Mándamelo” y bloquea el teléfono</small></span></li></ul><button type="button" class="en-b en-w" data-ay-ir="avisosfono">Ir a Notificaciones</button>`],
    respaldo: ["Guarda una copia", "Para no perder tus datos", () => `<p>Nadie puede recuperar tus datos por ti: solo están en este teléfono. El respaldo es un archivo que guardas donde quieras.</p>
      <ul class="ay-fi"><li><span>1. Pon una contraseña<small>Si la olvidas, el archivo no se abre</small></span></li><li><span>2. Guárdalo fuera del teléfono<small>iCloud, Drive o un mensaje para ti</small></span></li><li><span>3. ¿Teléfono nuevo?<small>Toca “Ya tengo un respaldo” al empezar</small></span></li></ul><button type="button" class="en-b en-w" data-ay-ir="respaldo">Hacer un respaldo</button>`]
  },
  aprende() {
    const v = Almacen.leerConfig().lecciones || [];
    this.hoja(`<h2>Aprende</h2><div>${Object.entries(this.LECCIONES).map(([k, [t, s]]) => `<button type="button" class="ay-le" data-ay-lec="${k}"><span><b>${t}</b><small>${s}</small></span><i class="${v.includes(k) ? "ya" : ""}">${v.includes(k) ? "Leída" : "1 min"}</i></button>`).join("")}</div><button type="button" class="en-b en-l" data-ay-cerrar>Cerrar</button>`, "Aprende");
  },
  leccion(k) {
    const [t, , f] = this.LECCIONES[k], v = Almacen.leerConfig().lecciones || [];
    if (!v.includes(k)) Almacen.guardarConfig({ lecciones: [...v, k] });
    this.hoja(`<h2>${t}</h2>${f()}<button type="button" class="en-b en-l" data-ay-aprende>Ver las demás</button>`, t);
  },

  iniciar() {
    this.botones();
    document.addEventListener("click", e => {
      if (e.target.id === "ay-velo") return this.cerrar();
      const b = e.target.closest("button"), d = b && b.dataset; if (!b) return;
      if (d.ayPantalla) this.pantalla(d.ayPantalla);
      else if ("ayCerrar" in d) this.cerrar();
      else if ("ayAprende" in d) { if (Nav.cerrarHoja && !$("hoja").hidden) Nav.cerrarHoja(); this.aprende(); }
      else if (d.ayLec) this.leccion(d.ayLec);
      else if (d.ayIr) { this.cerrar(); Nav.ir(d.ayIr); }
      else if ("ayGuia" in d) { this.cerrar(); this.guia(0); }
      else if ("aySigue" in d) this.guia(this.paso + 1);
      else if ("aySalta" in d) this.guia(99);
    });
    document.addEventListener("keydown", e => { if (e.key !== "Escape") return; if (this.paso >= 0) this.guia(99); else this.cerrar(); });
    window.addEventListener("resize", () => { if (this.paso >= 0) this.guia(this.paso); });
    if (Almacen.leerConfig().guia === "pendiente") setTimeout(() => { if (!document.documentElement.classList.contains("bloqueado")) this.guia(0); }, 500);
  }
};
if (Datos.actual) { try { Ayuda.iniciar(); } catch (e) { console.error(e); } }
