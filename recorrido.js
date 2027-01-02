/*
 * RECORRIDO: explica cada pantalla señalando sus partes, una por una.
 * Sale solo la primera vez que se abre cada pantalla. Se repite desde "?" o Más → Aprende, donde también se apaga.
 * Cada paso es [dónde, título, texto]. Si esa parte no está en la pantalla de la persona, el paso no sale.
 * Lo visto se guarda en config (vistos, sinRecorrido): es de este teléfono y no va en el respaldo.
 */
const Recorrido = {
  id: null, paso: -1, pasos: [],
  // Lo que se ve en Más → Aprende: [pantalla, nombre, para qué sirve]
  LISTA: [
    ["pantalla-inicio", "Hoy", "Cuánto tienes y cuánto puedes gastar"],
    ["cu-inicio", "Tu dinero", "Tus cuentas y tarjetas"],
    ["cu-tarjeta", "Tu tarjeta de crédito", "Cuánto te toca pagar y cuándo"],
    ["hoja-registrar", "Anotar", "Un gasto, un cobro o un pago"],
    ["pantalla-futuro", "Futuro", "Cuánto te va a quedar cada día"],
    ["pantalla-calendario", "Días trabajados", "Tus horas y tu próximo cobro"],
    ["pantalla-planeados", "Metas", "Lo que quieres comprar"],
    ["hoja-ysi", "¿Y si…?", "Probar antes de decidir"],
    ["pantalla-deudas", "Deudas", "Lo que debes y cuándo terminas"],
    ["pantalla-pagosfijos", "Pagos fijos", "Casa, luz y lo que se repite"],
    ["hoja-mas", "Más", "Dónde está todo lo demás"],
    ["pantalla-movimientos", "Movimientos", "Buscar y corregir lo anotado"],
    ["pantalla-resumen", "A dónde va", "En qué se va tu dinero"],
    ["pantalla-plan", "Pagos y emergencias", "Lo que separas y lo que guardas"],
    ["plan-emergencias", "Emergencias y aportes", "Guardar para un imprevisto y poco a poco"],
    ["pantalla-consejero", "Tu consejero", "Qué hacer con tu dinero"],
    ["pantalla-datosfijos", "Cobro y presupuesto", "Cambiar cómo cobras y tu súper"],
    ["pantalla-avisosfono", "Notificaciones", "Avisos con la app cerrada"],
    ...(Xp.ACTIVO ? [["pantalla-progreso", "Mi progreso", "Nivel, medallas y colores"]] : []),
    ["pantalla-respaldo", "Respaldo", "Guardar y recuperar tus datos"]
  ],
  CONQUE: ["Con qué pagaste", "Elige de dónde salió. Con <b>efectivo o banco</b>, baja lo que tienes. Con <b>tarjeta de crédito</b> no baja: la app aparta ese pago para su fecha. Recuerda la última que usaste."],
  de(s) { return () => document.querySelector(s); },
  sec(s) { return () => { const e = document.querySelector(s); return e && e.closest("section"); }; },
  con(s, t) { return () => [...document.querySelectorAll(s)].find(x => x.textContent.includes(t)); },

  // La primera vez sale solo lo más importante (como mucho estas, y hasta 3 por pantalla; 5 en Hoy). Lo completo está en "?" y en Aprende.
  // Una pantalla que no está aquí ya es corta y sale entera. Se nombran por su título en TOURS
  PRIMERA: {
    "pantalla-inicio": ["Esto es lo que tienes", "El número más importante", "Lo que viene", "¿Quieres saber más?", "Anota cada gasto"],
    "cu-inicio": ["Sepáralo si quieres", "Lo que no quieres gastar", "Tus tarjetas de crédito", "Pasar dinero", "Agrega las que tengas"],
    "cu-tarjeta": ["Lo que toca pagar", "Cuando la pagues", "Si este mes no puedes"],
    "hoja-registrar": ["A cuál deuda", "Qué te entró", "Con qué pagaste", "En qué lo gastaste"],
    "pantalla-futuro": ["¿Te va a faltar dinero?", "Día por día", "Hay más aquí"],
    "hoja-ysi": ["¿Y si gasto…?", "¿Y si cobro…?", "¿Me conviene un préstamo?"],
    "pantalla-deudas": ["Cada deuda", "Mi aporte", "Día de libertad"],
    "plan-emergencias": ["Para un imprevisto", "Proteger", "Tus aportes"],
    "pantalla-pagosfijos": ["Cada pago", "Agrega lo que falte", "Cuatro partes"],
    "pantalla-resumen": ["En qué se va", "Cierre del mes", "¿Cuadra mi dinero?"],
    "pantalla-avisosfono": ["Prende los avisos", "Pagos y dinero", "Tu privacidad"],
    "pantalla-respaldo": ["Guarda una copia", "Candado", "Recuperar tus datos"]
  },
  // Lo de Hoy que no sale al principio se explica la primera vez que lo tocas, y después hace lo suyo
  AL_TOCAR: { "t-despues": '[data-explica="despues"]', "t-dias": "#piel-semana button", "t-ordenar": "#ordenar-hoy" },

  EMERGENCIAS() {
    const { de } = this;
    return [
      [de("#mx-colchon"), "Para un imprevisto", "Lo que llevas para emergencias. Es parte de lo que tienes: no sale de tu cuenta. Con <b>Poner dinero</b> agregas más."],
      [de("#em-proteger"), "Proteger", "Prendido, lo que llevas para emergencias no cuenta en lo que puedes gastar. Apagado, sí cuenta."],
      [de("#ap-sec"), "Tus aportes", "Elige cuánto guardar y cada cuándo: en cada cobro, cada 2 semanas o cuando quieras. Se resta en Futuro y en Puedes gastar, y ese día Hoy te pregunta si ya lo guardaste. Tócalo para dejar de contarlo. La app no mueve dinero de tu banco."]
    ];
  },

  TOURS() {
    const { de, sec, con } = this;
    return {
      "pantalla-inicio": [
        [de("#dinero-tengo"), "Esto es lo que tienes", "Banco y efectivo, juntos. Baja cuando anotas un gasto y sube cuando cobras. Tócalo para ver cuánto hay en cada cuenta, agregar una tarjeta o corregirlo."],
        [de(".px-globo"), "El número más importante", () => {
          const s = Plan.semanaReal(), t = Dinero.actual();
          return s.libre > 0.005 ? `Tienes ${dinero(t)}, pero parte ya tiene dueño. Puedes gastar <b>${dinero(s.libre)}</b> sin fallar en ningún pago. Un cobro cuenta cuando lo anotas. Tócalo para ver de dónde sale.` : `Tienes ${dinero(t)}, pero ya está comprometido. Por eso dice ${dinero(0)}. Tócalo para ver el motivo.`;
        }],
        [con("#inicio-semana .kpi", "Para después"), "Para después", "Es dinero que tienes hoy, pero hace falta para pagos que vienen. No lo gastes. Tócalo para ver cuáles son."],
        [de("#piel-semana"), "Tus próximos 7 días", "Punto <b>verde</b>: ese día cobras. Punto <b>amarillo</b>: tienes un pago. Aro <b>rojo</b>: ese día te falta dinero. Toca un día para ver qué pasa."],
        [de("#piel-rapidos"), "Lo que más vas a usar", "Un toque para anotar un gasto, un cobro o un pago de deuda. <b>¿Y si…?</b> te deja probar algo antes de hacerlo."],
        [de("#inicio-pagos"), "Lo que viene", "Lo que te toca pagar en 14 días, en orden. Cuando pagues algo, tócalo y elige <b>Ya lo pagué</b>. Así se descuenta y no se cuenta dos veces. Si algo no está claro, la app te pregunta ahí."],
        [de("#inicio-movimientos"), "Últimos movimientos", "Lo último que anotaste. Toca uno para corregirlo o borrarlo. <b>Ver todos</b> abre la lista completa."],
        [de("#ordenar-hoy"), "Ponlo a tu gusto", "Con <b>Ordenar</b> decides qué va primero en esta pantalla."],
        [de("#pantalla-inicio .ay-btn"), "¿Quieres saber más?", "Con el <b>?</b> ves esta pantalla parte por parte. Casi todas las pantallas tienen el suyo."],
        [de(".cabeza-inicio"), "Los botones de arriba", `${Xp.ACTIVO ? "El <b>número</b> es tu nivel. " : ""}La <b>lupa</b> busca lo que anotaste. La <b>campana</b> guarda tus avisos.`],
        [de("#nav"), "Las demás pantallas", "Después de Hoy, en este orden. <b>Futuro:</b> cuánto te va a quedar. <b>Debo:</b> deudas y pagos fijos. <b>Más:</b> todo lo demás. Cada una se explica la primera vez que entras."],
        [de("#nav-registrar"), "Anota cada gasto", "Es lo único que tienes que hacer todos los días. Con eso la app hace las cuentas por ti."]
      ],
      "cu-inicio": [
        [de(".cu .dx-cifra"), "Todo lo que tienes", "Es la suma de tus cuentas. Las tarjetas de crédito no suman aquí: ese dinero no es tuyo."],
        [de(".cu-vacio"), "Sepáralo si quieres", "Puedes decir cuánto está en efectivo, en el banco y en ahorros. Si prefieres verlo todo junto, déjalo así: la app funciona igual."],
        [de(".cu-lista"), "Cada cuenta", "Tócala para ver sus movimientos o corregir su saldo."],
        [con(".cu-h", "Aparte"), "Lo que no quieres gastar", "Los ahorros van aparte. No suman en lo que tienes ni en lo que puedes gastar. Si quieres que sumen, lo cambias en esa cuenta."],
        [con(".cu-h", "Tarjetas"), "Tus tarjetas de crédito", "Aquí ves cuánto debes y cuándo toca pagar. Toca una para ver sus compras."],
        [de('.cu [data-cu="pasar"]'), "Pasar dinero", "Úsalo cuando saques del cajero o guardes en ahorros. No es un gasto: solo cambia de lugar."],
        [de('.cu [data-cu="tipos"]'), "Agrega las que tengas", "Efectivo, banco, ahorros o una tarjeta. Solo pedimos un nombre: nunca el número ni la clave."]
      ],
      "cu-tarjeta": [
        [de(".cu .dx-cifra"), "Lo que toca pagar", "Suma tus compras y la parte de lo que ya debías. Ese dinero ya está apartado: por eso <b>Puedes gastar</b> no lo cuenta."],
        [de('.cu [data-cu="pagar"]'), "Cuando la pagues", "Tócalo y pon cuánto pagaste. Puede ser todo o una parte. Ahí baja lo que tienes, no cuando compras."],
        [de('.cu [data-cu="no-puedo"]'), "Si este mes no puedes", "Ese dinero vuelve a contar para gastar, pero la deuda sigue y pasa al próximo pago."],
        [de(".cu-datos"), "Lo que debes", "El total de la tarjeta y lo que viene después de este pago."],
        [con(".cu-h", "Compras"), "Cada compra, con su fecha", "Si la tarjeta tiene día de corte, lo que compras después se paga el mes siguiente."],
        [de('.cu [data-cu="cargo"]'), "Intereses y cargos", "Si el banco te cobra algo, anótalo aquí para que la deuda sea la de verdad."]
      ],
      "cu-conque": [[de("#cu-hoja"), ...this.CONQUE]],
      "hoja-registrar": [
        [de("#hoja-registrar .hoja-monto"), "Cuánto", "Escribe el monto."],
        [de("#hoja-fecha"), "Qué día fue", "Si se te olvidó anotarlo, elige <b>Ayer</b> u <b>Otro día</b>."],
        [de("#hoja-deudas"), "A cuál deuda", "Elige la deuda que pagaste. Lo que debes baja solo."],
        [de("#hoja-ingreso"), "Qué te entró", "<b>Mi cobro</b> es tu sueldo. <b>Otro ingreso</b> es dinero aparte: una venta o un regalo."],
        [de("#cu-hoja"), ...this.CONQUE],
        [de("#hoja-categorias"), "En qué lo gastaste", "Elige una categoría. Usa <b>Súper</b> para la compra de la casa: baja de tu presupuesto de la semana. <b>Comida</b> es para comer en la calle."],
        [de("#hoja-registrar .hoja-nota"), "Una nota, si quieres", "Te ayuda a acordarte y a buscarlo después."],
        [de("#hoja-continuar"), "Guárdalo", "Si te equivocas, no pasa nada: se corrige o se borra después."]
      ],
      "pantalla-futuro": [
        [de("#pantalla-futuro .fx-graf"), "¿Te va a faltar dinero?", "La respuesta sale aquí primero. Si te va a faltar, dice qué día y cuánto. Lo que gastas sin planear no se resta aquí."],
        [de("#fu-ysi"), "Prueba antes de decidir", "¿Un gasto grande? ¿Un cobro menor? Míralo aquí sin cambiar nada de lo tuyo."],
        [de("#fu-libre"), "Un día sin trabajar", "Dile a la app qué día no vas a trabajar y ajusta tu próximo cobro."],
        [de("#pantalla-futuro .fx-cal"), "Día por día", "El número pequeño es lo que te queda ese día. <b>Verde</b>: bien. <b>Amarillo</b>: casi nada. <b>Rojo</b>: te falta. <b>$</b> es un cobro y las letras son pagos. Toca un día para ver el detalle."],
        [de("#fu-colchon"), "Lo más importante, cubierto", "Aquí ves tu ahorro para emergencias y si el pago de tu casa está seguro."],
        [de("#fu-tarjetas"), "Tus preguntas", "Respuestas hechas con tus números: cuándo sales de deudas y cuánto vas a cobrar."],
        [de("#pantalla-futuro .partes"), "Hay más aquí", "Con estos botones cambias de parte. En <b>Metas</b> planeas lo que quieres comprar."]
      ],
      "pantalla-calendario": [
        [de("#pantalla-calendario .fx-mes"), "Lo que llevas ganado", "Sale de los días y las horas que anotas."],
        [de("#pantalla-calendario .cal-tarjeta"), "Tus días", "Toca un día y di si trabajaste y cuántas horas. Si haces más o menos horas, tu próximo cobro cambia solo."],
        [sec("#cal-libres"), "Días que no vas a trabajar", "Anótalos antes. Así la app no cuenta con dinero que no va a llegar."]
      ],
      "pantalla-planeados": [
        [sec("#pl-lista"), "Tus metas", "Lo que quieres comprar: un teléfono, un viaje, una reparación. Cada una dice si te alcanza y para cuándo."],
        [de("#pl-agregar"), "Agrega una", "Pon el nombre, el monto y la fecha. La app te dice cuánto te toca guardar, pero no lo guarda sola. Cuando guardes algo, toca <b>Aportar</b>: ahí baja lo que puedes gastar."],
        [de("#pl-ysigasto"), "¿Es algo de momento?", "Prueba el gasto aquí. Te dice si puedes hoy o qué día te conviene."]
      ],
      "hoja-ysi": [
        [de("#fu-gasto"), "¿Y si gasto…?", "Escribe lo que quieres comprar y mira si te falta para algo después."],
        [de("#fu-abrir-escenarios"), "¿Y si cobro…?", "Mira qué pasa si te llega menos o más de lo normal."],
        [de("#abrir-alcanza"), "¿Me alcanza?", "Tus próximas 3 semanas, un día detrás del otro."],
        [de("#abrir-prestamo"), "¿Me conviene un préstamo?", "Compara tomarlo y no tomarlo antes de comprometerte. Nada de esto cambia tus datos."]
      ],
      "pantalla-deudas": [
        [de("#dx-total"), "Todo lo que debes", "La barra crece con cada pago que anotas."],
        [sec("#d-lista"), "Cada deuda", "Dice cuánto falta y cuándo toca pagar. Toca una para planear sus pagos o corregirla. Las tarjetas de crédito salen primero."],
        [de("#dx-semana"), "Pagar esta semana", "Cuánto te toca poner ahora, y a cuál."],
        [de("#d-aporte"), "Mi aporte", "Tú decides cuánto quieres poner: todo lo que te sobra o una parte."],
        [de("#dx-fin"), "Día de libertad", "La fecha en que terminas de pagar todo. Se acerca o se aleja según lo que pagues."],
        [de("#pantalla-deudas .partes"), "Pagos fijos", "Aquí al lado están la casa, la luz y lo que pagas siempre."]
      ],
      "pantalla-pagosfijos": [
        [de("#pf-esenciales .pf-cabeza"), "Lo que pagas siempre", "Es lo que necesitas cada mes solo para vivir."],
        [de("#pf-esenciales .pf-lista"), "Cada pago", "Toca uno para cambiar el monto, la fecha o pausarlo un mes. Si dice <b>Llegó el recibo</b>, pon el monto exacto cuando lo tengas."],
        [de("#pf-esenciales .pf-agregar"), "Agrega lo que falte", "Mientras más completo, más real es el número de lo que puedes gastar."],
        [de("#pantalla-pagosfijos .pestanas"), "Cuatro partes", "<b>Esenciales:</b> casa, luz, agua. <b>Suscripciones:</b> Netflix y parecidas. <b>Se repiten:</b> gastos de cada semana. <b>Orden:</b> qué se paga primero si no alcanza."]
      ],
      "hoja-mas": [
        [con("#hoja-mas .hoja-lista", "Movimientos"), "Tu dinero", "En <b>Cuentas y tarjetas</b> ves cuánto hay en cada una. <b>Movimientos</b> es todo lo anotado. <b>A dónde va</b> suma tus gastos. <b>Pagos y emergencias</b> es lo que separas y lo que guardas."],
        [con("#hoja-mas .hoja-lista", "Aprende"), "Ayuda", "<b>Tu consejero</b> te dice qué hacer. En <b>Aprende</b> repites estas explicaciones cuando quieras."],
        [con("#hoja-mas .hoja-lista", "Cobro y presupuesto"), "Ajustes", "Cambia cómo cobras, prende las <b>Notificaciones</b> y guarda un <b>Respaldo</b>. Tus datos solo están en este teléfono."],
        [de("#hoja-mas .apa-caja"), "Apariencia", "<b>Automático</b> pone la app clara u oscura según tu teléfono. También puedes dejar fijo <b>Claro</b> u <b>Oscuro</b>."]
      ],
      "pantalla-movimientos": [
        [de("#pantalla-movimientos .mv-busca"), "Busca", "Escribe un nombre, una nota o un monto."],
        [de("#mv-tipos"), "Filtra", "Mira solo gastos, ingresos o pagos de deudas y tarjetas."],
        [de("#mv-lista"), "Todo lo que anotaste", "Está por día. Toca uno para corregirlo o borrarlo. Lo borrado se puede recuperar por 30 días en Respaldo."]
      ],
      "pantalla-resumen": [
        [de("#pantalla-resumen .selector"), "Elige el tiempo", "Una semana, un mes o las últimas 4 semanas."],
        [de("#mx-salio"), "Lo que salió y lo que entró", "Si sale más de lo que entra, aquí lo ves primero."],
        [sec("#r-categorias"), "En qué se va", "Tus gastos por categoría. Súper y transporte dicen cuánto te queda de lo que apartas por semana."],
        [de("#abrir-cierre"), "Cierre del mes", "Cómo terminó el mes y si fue mejor que el anterior."],
        [de("#pantalla-resumen .mx-cuadra"), "¿Cuadra mi dinero?", "Cuenta lo que tienes de verdad y escríbelo, cuenta por cuenta si las separaste. Si no coincide, la app te ayuda a corregirlo. Hazlo una vez por semana."]
      ],
      "pantalla-plan": [
        [de("#mx-apartar"), "Para después", "Es el mismo número de Hoy: lo que tienes que guardar porque tus próximos cobros no alcanzan solos para esos pagos. Tócalo para ver cuáles son."],
        [de("#p-sobres"), "Lo que llevas para cada pago", "Aquí marcas lo que ya separaste para la casa y los servicios. Es una marca tuya: no sale de tu cuenta ni cambia lo que puedes gastar."],
        [de("#pantalla-plan .pestanas"), "Hay más aquí", "<b>Esta semana</b> explica de dónde sale lo que puedes gastar. <b>Emergencias</b> es lo que guardas para un imprevisto y tus aportes."],
        ...this.EMERGENCIAS()
      ],
      "plan-emergencias": this.EMERGENCIAS(),
      "pantalla-consejero": [
        [de("#es-ya > section"), "Lo urgente primero", "Si te va a faltar dinero, aquí te da caminos con la cuenta hecha y te recomienda uno."],
        [() => { const e = document.querySelector("#es-ya .es-falta"); return e && e.closest("section"); }, "Con qué cuenta", "Al principio sabe poco. Aquí dice cuántos días llevas anotando y qué le falta. Toca un renglón para anotarlo. Se quita cuando tiene 4 semanas de tus gastos."],
        [sec("#cj-preguntar"), "Pregúntale", "Escribe con tus palabras. Lo simple te lo contesta la app. Para lo demás te prepara un texto y tú lo pegas en la IA que uses."],
        [de("#pantalla-consejero .es-tabs"), "Sus tres partes", "<b>Ahora:</b> qué hacer hoy. <b>Estrategia:</b> en qué orden usar lo que te sobra. <b>Sobre ti:</b> lo que sabe de ti, tus decisiones y tus topes de gasto."]
      ],
      "pantalla-datosfijos": [
        [de("#df-cobro"), "Cómo cobras", "¿Cambiaste de trabajo o te subieron el sueldo? Cámbialo aquí."],
        [de("#df-secciones"), "Emergencias, súper y transporte", "Cuánto quieres guardar para emergencias y cuánto apartas cada semana."],
        [con("#pantalla-datosfijos .dx-filas", "Historial"), "Historial de cambios", "Lo que cambiaste y cuándo. Desde ahí también se deshace."]
      ],
      "pantalla-avisosfono": [
        [de("#af-cuerpo .af-top"), "Prende los avisos", "Llegan aunque la app esté cerrada. Nadie los activa por ti y se apagan cuando quieras."],
        [de('[data-af-pl="dinero"]'), "Pagos y dinero", "Pagos, cobros y si te va a faltar. Tócalo para elegir cuáles quieres y con cuántos días antes."],
        [de('[data-af-pl="saludos"]'), "Saludos", "Buenos días y buenas noches, con una frase distinta cada vez."],
        [de('[data-af-pl="consejero"]'), "Tu consejero", "Te escribe cuando fallas y cuando vas bien. Aquí decides por qué y cada cuánto."],
        [de('[data-af-pl="habla"]'), "Cómo te habla", "Suave, directo o sin pelos en la lengua. Adentro, <b>Otra frase</b> te enseña cómo suena y <b>Mándamelo</b> te manda una prueba."],
        [de('[data-af-pl="horas"]'), "Horas y límites", "A qué hora te avisa, cuántos avisos al día y si se ven tus montos."],
        [con("#af-cuerpo .af-sola", "Pausa"), "Pausa", "Calla saludos, consejero y recordatorios por unos días. Los pagos, los cobros y si te va a faltar siguen llegando."],
        [de('[data-af-pl="proximos"]'), "Próximos 14 días", "La lista de lo que te va a llegar. Toca uno para ver cómo se verá."],
        [de("#af-cuerpo .af-priv"), "Tu privacidad", "Tu nombre y tus montos no salen del teléfono. Aquí dice qué sale."]
      ],
      "pantalla-progreso": [
        [con("#pantalla-progreso .tarjeta", "XP para el nivel"), "Tu nivel", "Sube cuando anotas y pagas a tiempo. Es un juego: no cambia tu dinero."],
        [con("#pantalla-progreso .tarjeta", "Anota tus gastos"), "Lo de hoy", "Cosas pequeñas para hacer cada día."],
        [con("#pantalla-progreso .tarjeta", "Temas de color"), "Tus colores", "Con cada nivel se abren colores nuevos para la app."]
      ],
      "pantalla-respaldo": [
        [sec("#descargar-respaldo"), "Guarda una copia", "Tus datos solo están en este teléfono. Pon una contraseña y guarda el archivo en otro lugar, una vez por semana."],
        [de("#candado-tarjeta"), "Candado", "Protege la app con tu cara o tu huella, si tu teléfono lo permite."],
        [de("#papelera"), "Borrados recientes", "¿Borraste algo sin querer? Aquí lo recuperas durante 30 días."],
        [de("#copias"), "Copias automáticas", "Antes de cada actualización la app guarda tus datos aquí. Si algo sale mal, vuelves a como estaban."],
        [con("#pantalla-respaldo .mas-opciones", "cargar"), "Recuperar tus datos", "Si cambias de teléfono, carga aquí el archivo que guardaste."]
      ]
    };
  },

  // Lo visto: 1 = completo, 2 = solo lo corto de la primera vez
  vistos() { return Almacen.leerConfig().vistos || {}; },
  hay(id) { return ["cu-conque", "hoja-categorias"].includes(id) || this.LISTA.some(x => x[0] === id); },
  lista() { return this.LISTA.filter(x => (x[0] !== "pantalla-calendario" || Cobro.porHora()) && (x[0] !== "cu-tarjeta" || Cuentas.tarjetas().length)); },
  ve(e) { return !!e && e.getClientRects().length > 0 && e.getBoundingClientRect().height > 8; },

  // Lo que se está viendo ahora: una hoja o una pantalla. null si no toca explicar nada
  actual() {
    if (document.documentElement.classList.contains("bloqueado") || document.documentElement.classList.contains("con-terminos") || $("ay-velo") || $("af-capa") || Nav.menuAbierto() || document.body.classList.contains("ordenando-hoy")) return null;
    if ([...document.querySelectorAll(".ventana, .xp-subida, .lg-aviso")].some(x => this.ve(x))) return null;
    if (!$("hoja").hidden) { const h = [...$("hoja").querySelectorAll(".hoja-caja > div[id]")].find(x => !x.hidden); if (!h || (h.id === "hoja-registrar" && Nav.editando)) return null;
      if (h.id === "hoja-explica" && h.dataset.cu) return `cu-${h.dataset.cu}`;
      // Si lo primero que anotaste fue un cobro o una deuda, las categorías se explican con tu primer gasto
      if (h.id === "hoja-registrar" && this.vistos()[h.id] === 2 && !this.vistos()["hoja-categorias"] && this.ve($("hoja-categorias"))) return "hoja-categorias";
      return h.id === "hoja-registrar" && this.vistos()[h.id] && this.ve($("cu-hoja")) ? "cu-conque" : h.id; }
    const v = Nav.visible(); if (v === "pantalla-plan" && $(v).dataset.tab === "colchon" && innerWidth < 900) return "plan-emergencias";
    return $("nav").classList.contains("en-oculto") ? null : v;
  },
  mira() {
    clearTimeout(this._t);
    this._t = setTimeout(() => {
      if (this.paso >= 0 || Almacen.leerConfig().sinRecorrido) return;
      const id = this.actual();
      if (id && this.hay(id) && !this.vistos()[id]) this.empezar(id, true);
    }, $("hoja").hidden ? 550 : 950); // con la ventana ya quieta: si no, la luz quedaría corrida
  },
  empezar(id, corto = false, luego = null) {
    let l = this.pasosDe(id).filter(p => this.ve(p[0]())); const todos = l.length, q = corto && this.PRIMERA[id];
    if (q) { const van = q.filter(t => l.some(p => p[1] === t)).slice(0, id === "pantalla-inicio" ? 5 : 3); l = l.filter(p => van.includes(p[1])); }
    this.id = id; this.pasos = l; this.corto = l.length < todos; this.luego = luego;
    if (this.pasos.length) this.va(0);
  },
  pasosDe(id) {
    const T = this.TOURS(), uno = (de, t) => T[de].filter(p => p[1] === t).map(p => [p[0], p[1], p[2].replace(/ (Tócalo|Toca un día) para ver[^.]*\.$/, "")]); // ya lo tocó
    if (id === "hoja-categorias") return uno("hoja-registrar", "En qué lo gastaste");
    if (id === "t-despues") return uno("pantalla-inicio", "Para después");
    if (id === "t-dias") return uno("pantalla-inicio", "Tus próximos 7 días");
    if (id === "t-ordenar") return uno("pantalla-inicio", "Ponlo a tu gusto");
    return T[id];
  },
  alTocar(e) {
    if (this.paso >= 0 || Almacen.leerConfig().sinRecorrido || this.vistos()["pantalla-inicio"] !== 2 || document.body.classList.contains("ordenando-hoy")) return;
    const k = Object.keys(this.AL_TOCAR).find(x => !this.vistos()[x] && e.target.closest(this.AL_TOCAR[x])); if (!k) return;
    const q = this.AL_TOCAR[k], n = [...document.querySelectorAll(q)].indexOf(e.target.closest(q));
    e.preventDefault(); e.stopImmediatePropagation(); clearTimeout(this._t);
    this.empezar(k, false, () => { const b = document.querySelectorAll(q)[n]; if (b) b.click(); });
  },
  // Desde "?" o Aprende: abre la pantalla y la explica, aunque ya se haya visto
  abre(id) {
    clearTimeout(this._t);
    if (id === "pantalla-plan" && $(id).hidden) document.querySelector('#pantalla-plan [data-pestana="sobres"]').click(); // desde Aprende empieza por Pagos
    if (id === "plan-emergencias") { Nav.ir("plan"); document.querySelector('#pantalla-plan [data-pestana="colchon"]').click(); }
    else if (id.startsWith("cu-")) { Nav.ir("inicio"); const t = Cuentas.tarjetas()[0]; Cuentas.abrir(id.slice(3), t && t.id); }
    else if (id.startsWith("hoja-")) { Nav.ir("inicio"); Nav.abrirHoja(id.slice(5)); } else Nav.ir(id.slice(9));
    clearTimeout(this._a); this._a = setTimeout(() => { if (this.paso < 0) this.empezar(id); }, id.startsWith("pantalla-") ? 420 : 950);
  },
  fin() {
    const g = $("ay-guia"); if (g) g.remove();
    if (this.paso < 0) return;
    this.paso = -1; document.body.style.overflow = "";
    const sigue = this.luego; this.luego = null;
    Almacen.guardarConfig({ vistos: { ...this.vistos(), [this.id]: this.corto ? 2 : 1, ...(this.id === "hoja-registrar" && this.ve($("hoja-categorias")) ? { "hoja-categorias": 1 } : {}), ...(this.id === "hoja-registrar" && this.ve($("cu-hoja")) ? { "cu-conque": 1 } : {}) } });
    if (this.id === "pantalla-inicio") window.scrollTo(0, 0);
    if (sigue) sigue();
  },
  va(n) {
    if (n >= this.pasos.length) return this.fin();
    const e = this.pasos[n][0](), [, t, x] = this.pasos[n];
    if (!this.ve(e)) return this.va(n + 1);
    let g = $("ay-guia"); if (g) g.remove();
    this.paso = n; document.body.style.overflow = "";
    const alto = innerHeight, tope = alto * .46, caja = e.closest(".hoja-caja");
    if (e.closest("main") || caja) {
      const r = e.getBoundingClientRect(), y = r.height > tope ? 80 : (alto - Math.min(r.height, tope)) / 2 - alto * .08;
      (caja || window).scrollBy({ top: r.top - y, behavior: "instant" });
    }
    const r = e.getBoundingClientRect(), p = 6, x0 = Math.max(4, r.left - p), x1 = Math.min(innerWidth - 4, r.right + p), y0 = Math.max(6, r.top - p), y1 = Math.min(alto - 4, r.bottom + p, y0 + Math.max(tope, 60));
    const uno = this.pasos.length === 1;
    g = document.createElement("div"); g.id = "ay-guia"; g.className = "ay-guia";
    g.innerHTML = `<div class="ay-luz" style="left:${x0}px;top:${y0}px;width:${x1 - x0}px;height:${y1 - y0}px"></div>
      <div class="ay-tip" role="dialog" aria-modal="true" aria-label="Explicación de la pantalla"><div class="ay-arr"><h2>${t}</h2>${this.luego ? "" : '<button type="button" class="ay-x" data-ay-salta>Saltar</button>'}</div><p>${typeof x === "function" ? x() : x}</p>${this.corto && this.id !== "pantalla-inicio" && this.pasos.length > 1 && n === this.pasos.length - 1 ? `<p class="en-nota">${this.id.startsWith("pantalla-") ? "Lo demás está en el <b>?</b> de esta pantalla." : "Lo demás está en <b>Más</b>, <b>Aprende</b>."}</p>` : ""}
      <div>${uno ? "<span></span>" : `<span class="en-nota">${n + 1} de ${this.pasos.length}</span>`}<span class="ay-dos">${n ? '<button type="button" class="en-b en-w" data-ay-atras>Atrás</button>' : ""}<button type="button" class="en-b" data-ay-sigue>${n === this.pasos.length - 1 ? (this.luego ? "Continuar" : "Listo") : "Seguir"}</button></span></div></div>`;
    document.body.append(g); document.body.style.overflow = "hidden";
    // El texto va donde quepa: debajo, encima o al final de la pantalla
    const tip = g.querySelector(".ay-tip"), h = tip.offsetHeight;
    tip.style.top = `${y1 + 14 + h <= alto - 10 ? y1 + 14 : y0 - 14 - h >= 10 ? y0 - 14 - h : alto - h - 10}px`;
    if (y1 + 14 + h > alto - 10 && y0 - 14 - h < 10) g.querySelector(".ay-luz").style.height = `${Math.max(40, alto - h - 24 - y0)}px`; // pantalla baja: se ilumina lo que cabe
    g.querySelector("[data-ay-sigue]").focus({ preventScroll: true });
  },

  iniciar() {
    document.addEventListener("click", e => this.alTocar(e), true);
    document.addEventListener("click", e => {
      const b = e.target.closest("button"), d = b && b.dataset; if (!d) return;
      if ("aySigue" in d) this.va(this.paso + 1);
      else if ("ayAtras" in d) this.va(this.paso - 1);
      else if ("aySalta" in d) this.fin();
      else if (d.ayRec) { Ayuda.cerrar(); this.abre(d.ayRec); }
      else if ("aySolo" in d) { Almacen.guardarConfig({ sinRecorrido: !Almacen.leerConfig().sinRecorrido }); Ayuda.aprende(); }
    });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && this.paso >= 0) { this.luego = null; this.fin(); } });
    document.querySelector("#pantalla-plan .pestanas").addEventListener("click", () => this.mira());
    window.addEventListener("resize", () => { if (this.paso >= 0) this.va(this.paso); });
    const o = new MutationObserver(() => this.mira()), a = { attributes: true, attributeFilter: ["hidden", "class"] };
    [document.documentElement, $("hoja"), $("menu-reg"), $("nav"), ...document.querySelectorAll("main.contenedor, .hoja-caja > div[id], .xp-subida, .lg-aviso")].forEach(x => o.observe(x, a));
    this.mira();
  }
};
if (Datos.actual) { try { Recorrido.iniciar(); } catch (e) { console.error(e); } }
