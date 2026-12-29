/*
 * SERVICE WORKER - hace que la app funcione sin internet.
 * Guarda una copia de los archivos de la app en el teléfono.
 * Con internet: siempre trae la versión más nueva (y actualiza la copia).
 * Sin internet (o si la red tarda mucho): usa la copia guardada.
 * Solo guarda archivos de la app; nunca tus datos (esos están en el almacén del navegador).
 */
const CACHE = "rinde-v1"; // mismo número que VERSION_APP en app.js
const ESPERA_RED_MS = 4000;     // si la red tarda más, se usa la copia guardada
const ARCHIVOS = [
  "./",
  "./index.html",
  "./estilos.css",
  "./piel.css",
  "./estratega.css",
  "./entrada.css",
  "./arranque.js",
  "./local.js",
  "./almacen.js",
  "./campos.js",
  "./app.js",
  "./plan.js",
  "./proyeccion.js",
  "./jornadas.js",
  "./cobro.js",
  "./patrones.js",
  "./deudas.js",
  "./acuerdos.js",
  "./movimientos.js",
  "./resumen.js",
  "./calendario.js",
  "./planeados.js",
  "./ysigasto.js",
  "./metas.js",
  "./pagos.js",
  "./alcanza.js",
  "./escenarios.js",
  "./mover.js",
  "./futuro.js",
  "./colchon.js",
  "./datosfijos.js",
  "./pagosfijos.js",
  "./prestamo.js",
  "./papelera.js",
  "./poses.js",
  "./entrada.js",
  "./respaldo.js",
  "./candado.js",
  "./nav.js",
  "./ordenhoy.js",
  "./explica.js",
  "./cubrir.js",
  "./avisos.js",
  "./ia.js",
  "./consejero.js",
  "./mensajes.js",
  "./logros.js",
  "./xp.js",
  "./piel.js",
  "./piel-debo.js",
  "./piel-futuro.js",
  "./piel-mas.js",
  "./motor.js",
  "./estratega.js",
  "./ayuda.js",
  "./manifest.json",
  "./iconos/icono-180.png",
  "./iconos/icono-192.png",
  "./iconos/icono-512.png"
];

self.addEventListener("install", e => {
  // "reload": baja los archivos del servidor, no de la memoria del navegador
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(ARCHIVOS.map(u => new Request(u, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(claves => Promise.all(claves.filter(k => k.startsWith("rinde-") && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  // Solo archivos de la propia app; nada de otros sitios.
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const guardado = () => cache.match(req, { ignoreSearch: true });
    // Respuesta buena = ok y, si es código/estilos/datos, que no sea una página HTML
    const esCodigo = /\.(js|css|json)$|manifest/i.test(new URL(req.url).pathname);
    const buena = r => !!r && r.ok && !(esCodigo && /text\/html/i.test(r.headers.get("content-type") || ""));
    try {
      // Primero la red ("no-cache": pregunta al servidor si hay versión nueva)
      const red = fetch(req, { cache: "no-cache" }).then(resp => {
        if (buena(resp)) cache.put(req, resp.clone());
        return resp;
      });
      const tarde = new Promise(resolver => setTimeout(resolver, ESPERA_RED_MS, null));
      const resp = await Promise.race([red, tarde]);
      if (buena(resp)) return resp;
      const copia = await guardado();
      if (copia) return copia;
      return resp || (await red); // sin copia: lo que conteste la red, como último recurso
    } catch (err) {
      const copia = await guardado();
      if (copia) return copia;
      throw err;
    }
  })());
});
