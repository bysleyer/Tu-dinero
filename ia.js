/*
 * PREGÚNTALE A TU IA: la app arma el texto, la persona lo LEE completo, y ella decide si lo copia y lo pega en la IA que usa.
 * La app no manda nada: no tiene conexión con ninguna IA. La elección se guarda en este teléfono (config.ia).
 */
const Ia = {
  LISTA: { chatgpt: ["ChatGPT", "https://chatgpt.com/"], claude: ["Claude", "https://claude.ai/new"], gemini: ["Gemini", "https://gemini.google.com/app"], otra: ["Otra", ""] },
  texto: "",
  elegida() { const k = Almacen.leerConfig().ia; return this.LISTA[k] ? k : null; },

  html() {
    const k = this.elegida(), [nombre, url] = this.LISTA[k] || [];
    return `<h2>Pregúntale a tu IA</h2>
      <p>Rinde no manda nada. Tú copias este texto y lo pegas en la IA que uses. Léelo antes: es todo lo que esa IA va a saber de ti.</p>
      <p class="en-nota">¿Cuál usas?</p>
      <div class="en-ch" role="group" aria-label="¿Cuál usas?">${Object.entries(this.LISTA).map(([id, [n]]) => `<button type="button" data-ia="${id}" aria-pressed="${id === k}">${n}</button>`).join("")}</div>
      <pre id="ia-texto" class="ay-texto" tabindex="0" aria-label="Texto que vas a copiar">${escapar(this.texto)}</pre>
      ${k ? `<button type="button" class="en-b" data-ia-copiar>${url ? `Copiar y abrir ${nombre}` : "Copiar el texto"}</button>` : `<button type="button" class="en-b" disabled>Elige cuál usas</button>`}
      <p id="ia-estado" class="en-nota" role="status">${url ? `Cuando abra ${nombre}, mantén el dedo en el cuadro y toca Pegar.` : ""}</p>
      <p class="en-nota">Al pegarlo, tus montos quedan en esa IA y aplican sus reglas de privacidad. No pongas contraseñas ni números de cuenta. Y una IA se puede equivocar: compara lo que te diga con la app.</p>
      <button type="button" class="en-b en-l" data-ay-cerrar>Cerrar</button>`;
  },
  abrir(texto) { this.texto = texto; Ayuda.hoja(this.html(), "Pregúntale a tu IA"); },

  copiar() {
    const [nombre, url] = this.LISTA[this.elegida()] || ["", ""], est = $("ia-estado");
    const listo = () => { est.textContent = url ? `Copiado. Pégalo en ${nombre}.` : "Copiado. Abre tu IA y pégalo."; };
    const mal = () => {
      const r = document.createRange(), s = getSelection(); r.selectNodeContents($("ia-texto")); s.removeAllRanges(); s.addRange(r);
      est.textContent = "Tu teléfono no dejó copiar solo. Ya está seleccionado: mantén el dedo, toca Copiar y pégalo en tu IA.";
    };
    if (!navigator.clipboard) return mal();
    const p = navigator.clipboard.writeText(this.texto);
    p.then(listo, mal);
    if (url) p.then(() => window.open(url, "_blank", "noopener"), () => {});
  }
};
document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.ia) { Almacen.guardarConfig({ ia: b.dataset.ia }); Ayuda.hoja(Ia.html(), "Pregúntale a tu IA"); const x = document.querySelector(`[data-ia="${b.dataset.ia}"]`); if (x) x.focus(); }
  else if ("iaCopiar" in b.dataset) Ia.copiar();
});
