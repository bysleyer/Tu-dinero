# Rinde: cómo continuar

App para manejar el dinero propio: dice cuánto puedes gastar sin fallar en ningún pago. Nació de otra app del mismo dueño, pero va aparte: **no se tocan una a la otra**. Si algo de aquí no coincide con el código, manda el código.

## Lo que ya se decidió
- **Para cualquiera.** Nada en el código es de la vida de una persona: todo lo personal es un dato que escribe quien la usa.
- **Una sola moneda por persona**, a elegir al empezar: peso dominicano (RD$) o dólar.
- **Todas las formas de cobrar:** cada semana, cada 2 semanas, 2 veces al mes, cada mes o variable. Si no cobra por hora, no ve nada de horas.
- **Sin cuentas y sin sincronizar.** Los datos quedan en el teléfono. La página solo puede conectarse al servidor de avisos (CSP `connect-src`), y solo si la persona prende las notificaciones.
- **Notificaciones:** apagadas al empezar. Todo se configura: nombre, tono, dominicano, malas palabras, horas, frecuencia y motivos.
- **Tu IA:** la app arma el texto, la persona lo lee completo, lo copia y lo pega en la IA que use. La app no lo envía.
- **Tutoriales:** guía al empezar, botón "?" en cada pantalla y lecciones cortas con sus números.
- **Personaje neutro:** la cartera azul (`Poses.cartera`).

## Reglas
- En español, claro, corto y con números. Poco texto en pantalla.
- **Una pregunta no es un pedido.** No agregues ni quites funciones sin que lo pida.
- Pasar algo a `main` puede publicarlo: pide permiso cada vez.
- **Este repositorio es público.** Nunca pongas cifras, nombres, capturas ni datos de nadie, tampoco en comentarios.
- Un número, una sola fuente: lo que se ve sale de `Proyeccion`. Las pantallas no calculan.
- Nunca des por hechos pagos o ingresos que la persona no puso.

## Dónde está cada cosa
| Archivo | Qué hace |
|---|---|
| `entrada.js` | Las preguntas al empezar y "Cómo cobro" (en Datos fijos) |
| `cobro.js` | Única fuente de los días de cobro y de cuánto llega |
| `jornadas.js` | Días y horas trabajadas (solo si cobra por hora) |
| `proyeccion.js`, `plan.js` | La cuenta día por día y "Puedes gastar" |
| `motor.js`, `estratega.js`, `consejero.js` | El consejero: Ahora, Estrategia, Oficina y topes |
| `ia.js` | "Pregúntale a tu IA" |
| `ayuda.js` | Guía, "?" y lecciones |
| `avisosfono.js`, `frases.js`, `sw.js` | Notificaciones y lo que el consejero recuerda haber dicho |
| `respaldo.js` | Archivo con contraseña (AES-GCM, PBKDF2), recuperar y borrar todo |
| `piel*.js`, `piel.css` | El diseño. No calculan |
| `local.js` | Reemplaza la sincronización: siempre dice que no hay |

## Para no romperla
- Todo se guarda con el prefijo `rinde:` y la caché empieza con `rinde-`. Puede compartir dirección con otra app: borra solo lo suyo.
- `escala()` agranda redondeos y mínimos en pesos. No escribas cantidades fijas en dólares.
- El pago de la casa se reconoce por el nombre (`Proyeccion.esCasa`). La clave interna del sobre es `renta`.
- Una deuda con pago mensual ya está en la cuenta; lo que sobra solo la termina antes. `Proyeccion.planDeudas` y `Motor.repartir` siguen la misma regla.
- **Al servidor de avisos solo van las horas y la dirección de avisos del teléfono.** Nunca nombre, montos ni textos: el teléfono escribe el aviso y `sw.js` lo muestra al llegar una señal vacía. Es el mismo servidor de la otra app; su código está allá (`servidor/avisos.js`). Si Rinde cambia de dirección web, hay que agregarla en `ORIGENES` de ese servidor.
- El orden de los `<script>` importa: comparten nombres globales.

## Diseño
Negro y azul. Fondo `#070708`, tarjeta `#19191d` a `#0f0f11`, campo `#131316`, texto `#f7f7f9` y `#a6a6b0`, bordes `#2a2a30` y `#3c3c44`. Azul `#1668ff` (texto `#59a0ff`) para lo que se toca. Verde `#56e08d`, amarillo `#ffb84d` y rojo `#ff6b6b` solo hablan de dinero. Letra del sistema, `tabular-nums`, radio 28 px, zonas de toque de 44 px. Se revisa en 320, 390 y 1280 px.

## Cómo sacar una versión
1. Sube el número en `VERSION_APP` (`app.js`) y en `CACHE` (`sw.js`).
2. Si agregas un archivo, ponlo en `index.html` y en `ARCHIVOS` de `sw.js`.
3. Prueba todas las formas de cobro en las dos monedas, y guardar y recuperar un respaldo.
4. Anota aquí qué cambió y por qué.

| Versión | Qué se hizo |
|---|---|
| **1** | Primera versión |
| **2** | Notificaciones en el teléfono, el consejero recuerda lo que mandó, nombre al empezar, ayuda y lección de avisos |
