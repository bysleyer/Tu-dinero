/*
 * TÉRMINOS Y CONDICIONES: sin aceptarlos no se entra a la app. Sale una sola vez y no hay forma de cerrarlo sin aceptar.
 * Si cambia lo que se manda (uso.js) o lo que dice este texto, sube VERSION: se vuelve a pedir a todos.
 * El texto está en index.html (#terminos).
 */
const Terminos = {
  VERSION: 1, _luego: null,
  leer() { return Almacen.leerMapa("terminos"); },
  acepto() { return this.leer().v === this.VERSION; },

  // En Safari, antes de instalar, no se pide: el ícono guarda sus datos aparte y habría que aceptar dos veces.
  // Se pide al abrir la app desde el ícono, o aquí mismo si la persona decide seguir sin instalar.
  toca() { return !this.acepto() && (!!Datos.actual || !Entrada.movil() || !!Entrada.S && Entrada.S.paso > 0); },

  // luego: lo que la persona iba a hacer; se hace al aceptar
  pide(luego) {
    if (this.acepto()) return luego && luego();
    this._luego = luego || null;
    const t = $("terminos"); if (!t.hidden) return;
    this.mas(false);
    [...document.body.children].forEach(x => { if (x !== t && !x.matches("script, #candado, .candado")) { x.inert = true; x.dataset.tcFuera = ""; } });
    document.documentElement.classList.add("con-terminos");
    t.hidden = false; $("tc-titulo").focus({ preventScroll: true });
  },
  mas(si) {
    const hacer = () => { $("tc-todo").hidden = !si; $("tc-mas").textContent = si ? "Leer menos" : "Leer más"; $("tc-mas").setAttribute("aria-expanded", String(si)); $("tc-todo").scrollTop = 0; };
    $("terminos").hidden ? hacer() : Suave.cambia($("terminos").querySelector(".hoja-caja"), hacer);
  },
  aceptar() {
    if (!Almacen.guardar("terminos", { v: this.VERSION, cuando: Almacen.ahora(), nuevo: this.leer().nuevo ?? !Datos.actual })) { $("tc-error").textContent = "No se pudo guardar en este teléfono. Revisa que no estés en modo privado."; return; }
    document.querySelectorAll("[data-tc-fuera]").forEach(x => { x.inert = false; delete x.dataset.tcFuera; });
    document.documentElement.classList.remove("con-terminos");
    $("terminos").hidden = true;
    const f = this._luego; this._luego = null; if (f) f();
    if (typeof Uso !== "undefined") Uso.abre();
    if (Datos.actual && typeof Recorrido !== "undefined") Recorrido.mira();
  },
  iniciar() {
    $("tc-mas").addEventListener("click", () => this.mas($("tc-todo").hidden));
    $("tc-si").addEventListener("click", () => this.aceptar());
    if (this.toca()) this.pide();
  }
};
try { Terminos.iniciar(); } catch (e) { console.error(e); }
