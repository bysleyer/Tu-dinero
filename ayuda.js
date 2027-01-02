/*
 * AYUDA: el botón "?" de cada pantalla y Más → Aprende. Lo que se señala en la pantalla está en recorrido.js.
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
    "pantalla-inicio": ["Hoy", ["<b>Puedes gastar</b> es lo que puedes usar sin fallar en ningún pago de los próximos 3 meses.", "<b>Para después</b> es dinero que tienes, pero ya está comprometido.", "Toca <b>Anotar</b> cada vez que gastes o cobres. Toca lo que tienes para ver tus cuentas y tarjetas, o para corregirlo."]],
    "pantalla-futuro": ["Futuro", ["Muestra cuánto te queda cada día, con tus cobros y tus pagos.", "Si un día sale en rojo, ese día falta dinero. Tócalo para ver por qué.", "<b>¿Y si…?</b> prueba un gasto o un cobro distinto sin cambiar nada."]],
    "pantalla-calendario": ["Calendario", ["Cada día muestra lo que cobras y lo que vence.", "Toca un día para ver el detalle."]],
    "pantalla-deudas": ["Debo", ["Anota lo que debes en total. Cada pago que registres lo baja. Toca una tarjeta de crédito para ver sus compras y pagarla.", "<b>Planear pagos</b> aparta ese dinero antes de que lo gastes.", "El <b>día de libertad</b> cambia solo, según lo que te sobra."]],
    "pantalla-pagosfijos": ["Pagos fijos", ["Aquí va lo que pagas todos los meses: casa, luz, internet, suscripciones.", "Cuando pagues uno, toca <b>Ya lo pagué</b> en Lo que viene.", "¿Un mes no toca? Púlsalo y elige Pausar."]],
    "pantalla-planeados": ["Metas", ["Pon lo que quieres comprar y para cuándo.", "La app te dice si cabe y cuánto apartar en cada cobro."]],
    "pantalla-movimientos": ["Movimientos", ["Todo lo que anotaste, día por día.", "Toca uno para corregirlo o borrarlo. Lo borrado se puede recuperar por 30 días."]],
    "pantalla-resumen": ["A dónde va", ["Suma tus gastos por categoría.", "<b>¿Cuadra?</b> compara la app con lo que de verdad tienes."]],
    "pantalla-plan": ["Pagos y emergencias", ["<b>Para después</b> es lo que tienes que guardar para tus pagos.", "<b>Emergencias</b> es dinero para un imprevisto: empieza con una semana de gastos."]],
    "pantalla-consejero": ["Tu consejero", ["<b>Ahora:</b> si te va a faltar dinero, te da caminos con la cuenta hecha. Al principio también te dice qué le falta saber.", "<b>Estrategia:</b> en qué orden usar lo que te sobra.", "<b>Sobre ti:</b> lo que debe saber de ti, tus decisiones y tus topes.", "Lo simple lo contesta la app. Para lo demás, puedes preguntarle a tu propia IA."]],
    "pantalla-avisosfono": ["Notificaciones", ["Rinde te avisa aunque no la abras: pagos, cobros y si te va a faltar dinero.", "Cada renglón se abre al tocarlo. En <b>Cómo te habla</b> eliges el tono. Toca <b>Otra frase</b> para oírlo y <b>Mándamelo</b> para probar.", "En <b>Horas y límites</b> cambias las horas y cuántos avisos quieres. <b>Pausa</b> los calla unos días.", "Tu nombre y tus montos no salen del teléfono: solo las horas y la dirección para avisarte."]],
    "pantalla-datosfijos": ["Cobro y presupuesto", ["Aquí cambias cómo y cuánto cobras, el súper, el transporte y tu meta de emergencias.", "Lo que cambies vale desde la fecha que elijas. Lo que ya pasó no se toca."]],
    "pantalla-respaldo": ["Respaldo", ["Tus datos solo están en este teléfono. Si lo pierdes o borras la app, se van.", "Guarda una copia cada semana en un lugar que no sea este teléfono."]]
  },
  pantalla(id) {
    const [t, l] = this.PANTALLAS[id];
    this.hoja(`<h2>${t}</h2><ul class="ay-fi">${l.map(x => `<li><span>${x}</span></li>`).join("")}</ul><button type="button" class="en-b" data-ay-rec="${id}">Muéstrame cada parte</button><button type="button" class="en-b en-w" data-ay-aprende>Todo sobre la app</button><button type="button" class="en-b en-l" data-ay-cerrar>Cerrar</button>`, t);
  },
  botones() {
    Object.keys(this.PANTALLAS).forEach(id => {
      const m = $(id), h = m && m.querySelector("h1"); if (!h || m.querySelector(".ay-btn")) return;
      const b = document.createElement("button"); b.type = "button"; b.className = "ay-btn"; b.dataset.ayPantalla = id; b.setAttribute("aria-label", "Ayuda de esta pantalla"); b.textContent = "?";
      if (id === "pantalla-inicio") { m.querySelector(".cabeza-inicio").insertBefore(b, $("campana")); return; }
      const c = document.createElement("div"); c.className = "ay-tit"; h.replaceWith(c); c.append(h, b);
    });
  },

  // ---------- Lecciones ----------
  LECCIONES: {
    rutina: ["Cómo se usa la app", "Lo que haces cada día, semana y mes", () => `<p>La app no se conecta a tu banco. Sabe lo que tú le dices, por eso hay que anotar. Son segundos.</p>
      <ul class="ay-fi"><li><span><b>Cada vez que gastas</b><small>Toca Anotar, pon el monto y la categoría</small></span></li><li><span><b>Cuando cobras</b><small>Toca Me pagaron y pon lo que te llegó</small></span></li><li><span><b>Cuando pagas algo fijo</b><small>En Lo que viene, tócalo y elige Ya lo pagué</small></span></li><li><span><b>Una vez por semana</b><small>Compara con tu banco en A dónde va, ¿Cuadra?, y haz un respaldo</small></span></li><li><span><b>Antes de un gasto grande</b><small>Pruébalo en ¿Y si…?</small></span></li></ul>
      <p class="en-nota">¿Se te olvidó anotar unos días? No empieces de nuevo: toca Tengo en Hoy y corrige el monto. Si separaste tus cuentas, corrige el saldo de cada una.</p>`],
    palabras: ["Las palabras de la app", "Qué significa cada una", () => `<ul class="ay-fi">${[["Tengo", "Todo tu dinero de hoy: banco y efectivo"], ["Cuenta", "Cada lugar donde está tu dinero: el banco, el bolsillo, los ahorros"], ["Tarjeta de débito", "Usa el dinero de tu cuenta. Gastar con ella baja Tengo"], ["Tarjeta de crédito", "Compras ahora y pagas después. No es dinero tuyo"], ["Día de corte", "El día que el banco cierra la cuenta del mes de tu tarjeta"], ["Puedes gastar", "Lo que queda libre después de cuidar tus pagos"], ["Para después", "Dinero que tienes, pero ya hace falta para algo"], ["Pago fijo", "Lo que pagas siempre: casa, luz, suscripciones"], ["Emergencias", "Dinero que guardas para un imprevisto"], ["Proteger", "Lo de emergencias deja de contar en Puedes gastar"], ["Aporte", "Lo que guardas cada cierto tiempo. Se resta en Futuro; la app pregunta y tú lo mueves"], ["Meta", "Algo que quieres comprar en una fecha"], ["Tope", "Lo máximo que quieres gastar en algo por semana"], ["Estimado", "La app lo calcula: todavía no es seguro"], ["Día de libertad", "El día en que terminas de pagar tus deudas"]].map(([a, b]) => `<li><span><b>${a}</b><small>${b}</small></span></li>`).join("")}</ul>`],
    puedes: ["Qué es “Puedes gastar”", "Por qué no es lo mismo que lo que tienes", () => {
      const s = Plan.semanaReal(), a = s.apretado, t = Dinero.actual();
      return `<p>Lo que tienes no es lo mismo que lo que puedes gastar: parte ya tiene dueño. La app sigue tus cobros y tus pagos por 3 meses, busca el día en que te queda menos, y ese es tu número.</p>
        <ul class="ay-fi"><li><span>Tienes hoy</span><b>${dinero(t)}</b></li>${a && !s.sinAnotar ? `<li><span>Tu día más apretado<small>${Futuro.dia(a.fecha)}</small></span><b>${Futuro.plata(a.saldo)}</b></li>` : ""}<li><span>Puedes gastar</span><b>${dinero(s.libre)}</b></li></ul>${s.sinAnotar ? `<p class="en-nota">Hay un cobro que no has anotado. No cuenta como dinero tuyo hasta que lo anotes en Me pagaron.</p>` : ""}`;
    }],
    deudas: ["Salir de las deudas", "Por cuál empezar", () => {
      const d = Datos.todoLoQueDebes().map(x => [x.nombre, Datos.saldoReparto(x.id)]).filter(x => x[1] > 0.005).sort((a, b) => a[1] - b[1]);
      return d.length ? `<p>Una forma sencilla: paga lo mínimo en todas y pon lo extra en <b>la más pequeña</b>. Cuando la termines, ese pago pasa a la siguiente.</p>
        <ul class="ay-fi">${d.map(([n, m], i) => `<li><span>${escapar(n)}<small>${i ? "Después" : "Primero esta"}</small></span><b>${dinero(m)}</b></li>`).join("")}</ul>
        <p class="en-nota">Si una cobra intereses altos, conviene pagar esa primero: te sale más barato.</p>` : `<p>No tienes deudas anotadas. Si un día tomas una, agrégala en Debo con su fecha, para que la app aparte el pago.</p>`;
    }],
    tarjeta: ["Usar bien la tarjeta de crédito", "Cómo no pagar de más", () => {
      const t = Cuentas.tarjetas().map(c => [c, Cuentas.estado(c)]).filter(([, e]) => e.toca);
      return `<p>Comprar con crédito es pagar después. Si pagas <b>todo lo del mes</b> en su fecha, no te cuesta nada. Si pagas solo una parte, el banco cobra interés.</p>
        ${t.length ? `<ul class="ay-fi">${t.map(([c, e]) => `<li><span>${escapar(c.nombre)}<small>${e.vencido ? "Venció" : "Pagas"} ${Cuentas.fecha(e.toca.fecha)}</small></span><b>${dinero(e.toca.monto)}</b></li>`).join("")}</ul>` : ""}
        <ul class="ay-fi"><li><span><b>Compras</b><small>Lo que tienes no baja. La app aparta el pago para su fecha</small></span></li><li><span><b>Pagas la tarjeta</b><small>Ahí baja lo que tienes. No es otro gasto: ya se contó al comprar</small></span></li><li><span><b>Compras después del corte</b><small>Se paga un mes más tarde</small></span></li><li><span><b>El límite</b><small>Es lo que te prestan, no lo que puedes gastar</small></span></li></ul>
        <button type="button" class="en-b en-w" data-ay-cuentas>${t.length ? "Ver mis tarjetas" : "Agregar una tarjeta"}</button>`;
    }],
    colchon: ["Guardar para emergencias", "Cuánto y cómo empezar", () => {
      const m = Plan.metaColchon(), ya = Proyeccion.colchon(), falta = Math.max(0, m - ya), r = signo() === "RD$" ? 50 : 5, c = Math.max(r, Math.ceil(falta / 8 / r) * r);
      return `<p>Es dinero que no tocas, para una emergencia. Empieza con <b>una semana de tus gastos</b>.</p><ul class="ay-fi"><li><span>Tu meta</span><b>${dinero(m)}</b></li><li><span>Llevas</span><b>${dinero(ya)}</b></li></ul>
        <p>${falta > 0.005 ? `Guardando <b>${dinero(c)}</b> cada vez que cobras, lo tienes en ${Math.ceil(falta / c)} cobros. Si un mes no puedes, sigue el próximo.` : "Ya lo tienes. Si lo usas, vuelve a llenarlo antes que otra cosa."}</p><button type="button" class="en-b en-w" data-ap-nuevo>Programar un aporte</button>`;
    }],
    ia: ["Preguntarle a tu IA", "Qué ve y qué no", () => `<p>En <b>Tu consejero</b> puedes escribir una pregunta. Lo simple lo contesta la app. Para lo demás, arma un texto con tu situación y tú lo pegas en ChatGPT, Claude, Gemini o la que uses.</p>
      <ul class="ay-fi"><li><span>Rinde no manda nada<small>Tú copias y tú pegas</small></span></li><li><span>Lees todo antes<small>Lleva tus montos, pagos y deudas</small></span></li><li><span>Puede equivocarse<small>Compara lo que te diga con la app</small></span></li></ul>`],
    avisos: ["Que te avise a tiempo", "Notificaciones a tu manera", () => `<p>Un pago que se olvida sale caro. Rinde te avisa antes, aunque no la abras.</p>
      <ul class="ay-fi"><li><span>1. Instálala<small>En iPhone, desde Safari: Compartir y luego Agregar a Inicio</small></span></li><li><span>2. Actívalas<small>Más, Notificaciones, Activar</small></span></li><li><span>3. Pruébalas<small>En Cómo te habla, toca “Mándamelo” y bloquea el teléfono</small></span></li></ul><button type="button" class="en-b en-w" data-ay-ir="avisosfono">Ir a Notificaciones</button>`],
    respaldo: ["Guarda una copia", "Para no perder tus datos", () => `<p>Nadie puede recuperar tus datos por ti: solo están en este teléfono. El respaldo es un archivo que guardas donde quieras.</p>
      <ul class="ay-fi"><li><span>1. Pon una contraseña<small>Si la olvidas, el archivo no se abre</small></span></li><li><span>2. Guárdalo fuera del teléfono<small>iCloud, Drive o un mensaje para ti</small></span></li><li><span>3. ¿Teléfono nuevo?<small>Toca “Ya tengo un respaldo” al empezar</small></span></li></ul><button type="button" class="en-b en-w" data-ay-ir="respaldo">Hacer un respaldo</button>`]
  },
  aprende() {
    const v = Almacen.leerConfig().lecciones || [];
    const r = Recorrido.vistos(), solo = !Almacen.leerConfig().sinRecorrido, fila = (at, t, s, ya, no) => `<button type="button" class="ay-le" ${at}><span><b>${t}</b><small>${s}</small></span><i class="${ya ? "ya" : ""}">${ya ? "Vista" : no}</i></button>`;
    this.hoja(`<h2>Aprende</h2><h3>Empieza por aquí</h3><div>${["rutina", "palabras"].map(k => fila(`data-ay-lec="${k}"`, this.LECCIONES[k][0], this.LECCIONES[k][1], v.includes(k), "1 min")).join("")}</div>
      <h3>Cada pantalla, parte por parte</h3><div>${Recorrido.lista().map(([id, t, s]) => fila(`data-ay-rec="${id}"`, t, s, r[id] === 1, "Ver")).join("")}</div>
      <h3>Lecciones de dinero</h3><div>${Object.entries(this.LECCIONES).filter(([k]) => !["rutina", "palabras"].includes(k)).map(([k, [t, s]]) => fila(`data-ay-lec="${k}"`, t, s, v.includes(k), "1 min")).join("")}</div>
      <button type="button" class="ay-le ay-solo" data-ay-solo role="switch" aria-checked="${solo}"><span><b>Explicar cada pantalla al entrar</b><small>Solo la primera vez</small></span><i class="${solo ? "ya" : ""}">${solo ? "Sí" : "No"}</i></button>
      <button type="button" class="en-b en-l" data-ay-cerrar>Cerrar</button>`, "Aprende");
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
      else if ("ayCuentas" in d) { this.cerrar(); Nav.ir("inicio"); Cuentas.abrir("inicio"); }
      else if (d.ayLec) this.leccion(d.ayLec);
      else if (d.ayIr) { this.cerrar(); Nav.ir(d.ayIr); }
    });
    document.addEventListener("keydown", e => { if (e.key !== "Escape") return; this.cerrar(); });
  }
};
if (Datos.actual) { try { Ayuda.iniciar(); } catch (e) { console.error(e); } }
