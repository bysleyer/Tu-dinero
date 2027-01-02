# Rinde: cómo continuar

App para manejar el dinero propio: dice cuánto puedes gastar sin fallar en ningún pago. Nació de otra app del mismo dueño, pero va aparte: **no se tocan una a la otra**. Si algo de aquí no coincide con el código, manda el código.

**Orden para leer:** 1) Empieza aquí. 2) Lo que ya se decidió y Cómo trabajamos. 3) Para no romperla. 4) Cómo probar y Cómo sacar una versión, antes de publicar.

## Empieza aquí
**La versión publicada es la 29 y ya la usan otras personas.** Un error aquí le llega a gente que no puede preguntarte. Sus datos están solo en su teléfono: nadie puede verlos ni recuperarlos desde aquí.

**Qué es.** HTML, CSS y JavaScript sin librerías ni compilación: lo que está en el repositorio es lo que corre. Se publica con GitHub Pages desde `main`, en https://bysleyer.github.io/Tu-dinero/ (con T mayúscula). El repositorio es `bysleyer/tu-dinero`.

**La otra app es Mi dinero** (`bysleyer/mi-dinero`), la del dueño, con su propio `CLAUDE.md`.
- **Lo que publicas en una no llega a la otra.** Hay que hacerlo y publicarlo en cada una.
- **Un error de una puede estar en la otra**, porque comparten gran parte del código. Es probable en menú, ventanas, cuentas y tarjetas, aportes y notificaciones. Cuando él reporte uno, revisa las dos y díselo; él decide si se arregla en ambas.
- `suave.js`, `barra.js` y `barra.css` son idénticos: si cambias uno, cópialo a la otra. `aportes.js`, `cuentas.js`, `cuentas-pantalla.js`, `avisosfono.js` y `avisosfono.css` son casi iguales: pasa el cambio a mano, sin copiar el archivo entero.
- Ella tiene sincronización, renta atrasada, acuerdo y préstamo semanal. Eso no se trae aquí.

**En qué punto estamos (2 ene 2027).** La v29 corrige ocho formas en que la app podía engañar a la persona; salieron al atacarla y él pidió arreglarlas. No hay nada a medias en el código. Queda esto:

*Falta que lo confirme en un teléfono:*
1. Que la ventana se cierre al guardar una cuenta o tarjeta, y que la fecha no se salga (iPhone).
2. Los pasos para instalar, en un Android de verdad.
3. Que "Términos y condiciones" suba bien, que "Leer más" se deslice (v27). Su página de números ya la abrió y la tiene en su inicio.
4. Modo claro: que cambie sola con el teléfono y que la hora se lea si la app queda fija en un modo y el iPhone en el otro.

*Se le propuso y no ha contestado. No lo hagas hasta que diga que sí:* traer de Mi dinero el promedio que no cuenta las compras de una sola vez (allá v142, `sinEsperar()` en `motor.js`). Aquí una compra grande todavía sube el promedio y puede alejar la fecha de quedar sin deudas.

*Se sabe que falta y no lo ha pedido:* Futuro por cuenta, avisos propios de la tarjeta y anotar una devolución. 

*En pausa por pedido suyo:* **el nivel y los logros** (v23). Los va a rehacer porque están desactualizados. No los prendas ni los rediseñes sin hablarlo con él. Al rehacerlos: hay un texto que dice "registrando gastos" y debe decir "anotando" (`logros.js`), y los colores de la app ya no deberían depender del nivel si para entonces hay temas.

## Lo que ya se decidió
- **Para cualquiera.** Nada en el código es de la vida de una persona: todo lo personal es un dato que escribe quien la usa.
- **Una sola moneda por persona**, a elegir al empezar: peso dominicano (RD$) o dólar.
- **Todas las formas de cobrar:** cada semana, cada 2 semanas, 2 veces al mes, cada mes o variable. Si no cobra por hora, no ve nada de horas.
- **Sin cuentas y sin sincronizar.** Los datos quedan en el teléfono. La página solo puede conectarse a dos servidores (CSP `connect-src`): el de avisos, si la persona prende las notificaciones, y el del conteo de uso, si aceptó los términos.
- **Términos y conteo anónimo (v27):** quien no acepta los términos no entra. Es decisión suya: no hay botón para apagar el conteo ni para verlo en Más, no lo agregues. El conteo es anónimo: sin código de persona, sin montos, nombres ni textos. Los números los ve solo él, en una página privada. Mi dinero no lleva conteo.
- **Notificaciones:** apagadas al empezar. Todo se configura: nombre, tono, dominicano, malas palabras, horas, frecuencia y motivos. La pantalla son cinco renglones que se abren (Pagos y dinero, Saludos, Tu consejero, Cómo te habla, Horas y límites) y la Pausa siempre a la vista. Un ajuste nuevo va dentro del renglón de su tema, no suelto.
- **Tu IA:** la app arma el texto, la persona lo lee completo, lo copia y lo pega en la IA que use. La app no lo envía.
- **Tutoriales:** la app se explica sola para quien nunca la ha usado. La primera vez, cada pantalla señala solo lo más importante: 5 pasos en Hoy, hasta 2 al anotar y hasta 3 en las demás. La explicación completa sigue y se ve desde "?" o Más → Aprende, donde también se apaga. Además hay lecciones cortas con sus números. **Si agregas o cambias una parte de una pantalla, actualiza su recorrido.**
- **Cuentas y tarjetas (v6):** son opcionales, al empezar o después. Sin ellas, la app queda como antes.
  - Tengo suma las cuentas; los ahorros van aparte y cada quien puede cambiarlo.
  - Comprar con crédito es un gasto ese día, pero no baja Tengo: aparta el pago para su fecha. Pagar la tarjeta sí baja Tengo y no es otro gasto. La persona escribe cuánto pagó.
  - Si no la paga, el dinero sigue apartado hasta que toque "Este mes no puedo". Ahí se libera y la deuda pasa al pago siguiente.
  - Nunca se pide el número, la clave ni el código, ni hay conexión con bancos.
- **Personaje neutro:** la cartera azul (`Poses.cartera`).

## Cómo trabajamos (léelo antes de empezar)
Esto lo pidió el dueño para que cualquier sesión se entienda con él igual de bien. Sale de lo que dijo y de cómo respondió.

**Al conversar**
- Primero la respuesta, después el motivo. Frases cortas, sin palabras técnicas. Si hace falta una, se explica.
- Si tienes varias preguntas, numéralas: las contesta por número. No preguntes lo que puedas revisar tú.
- Pide opiniones de verdad: "no tienes por qué estar de acuerdo conmigo". Di lo que ves mal y por qué; él decide.
- Si duda de un número, no lo defiendas. Revísalo desde el principio y enséñale de dónde sale.
- Si manda capturas y dice "antes de hacer nada", solo di lo que ves. Espera su sí para arreglar.
- Separa lo que probaste de lo que no. Lo que solo se ve en su iPhone, dilo.
- Si en medio del trabajo cambia de tema, contesta eso y luego retoma.
- **Cada error corregido se anota aquí.** Cuando ya se probó que el arreglo funciona, su solución va a la tabla de errores: qué se vio, por qué pasó y cómo se evita. Lo pidió el dueño y no hace falta que lo repita. Si falta que lo confirme en su iPhone, dilo en la fila y quítalo cuando confirme.

**Al diseñar (donde más problemas ha tenido con otras sesiones)**
1. Pregunta qué no le gusta de lo que hay antes de proponer.
2. Si manda imágenes, son inspiración. Di qué tomas de cada una y qué no; no las copies.
3. Haz una maqueta que funcione y en privado, sobre la app de verdad. No sirve una imagen. **En Rinde los datos son inventados, pero creíbles:** es para otras personas. Los datos del dueño nunca van aquí.
4. Muestra una pantalla a la vez. Su visto bueno es corto: "me gusta, sigue X". Si no llega, no avances.
5. Deja un punto de retorno antes de publicar.
6. Si dice "no hagas maqueta, hazlo y súbelo", vale para ese pedido: hazlo completo, pruébalo y publícalo.
7. **Si duda entre dos opciones, pon las dos en la misma maqueta,** con un botón para cambiar de una a otra, y di cuál prefieres y por qué. Quita ese botón cuando elija.
8. **El movimiento también es diseño.** Al cambiar algo de sitio o de estado, que se deslice en vez de apagarse y encenderse: rápido (cerca de medio segundo o menos), con poco rebote y sin que se encimen los textos. Con "Reducir movimiento" activado, sin animación. Revísalo cuadro por cuadro; lo suave lo confirma él en su iPhone.

**Qué le gusta en una pantalla**
- Que se entienda sin saber de finanzas, como si fuera la primera vez que la abre.
- Una respuesta grande arriba y su motivo debajo. Un $0 o una alerta sin motivo no sirve.
- Que cada cosa se pueda tocar, corregir, mover, configurar o apagar.
- Que lo parecido esté junto y con un solo nombre.
- Que tenga vida: el personaje, el tono al hablar, los colores del dinero.

**Qué ha rechazado**
- Gráficas que no ayudan a decidir. La misma información dos veces. Dos pantallas con números distintos.
- Nombres que se entienden mal, vistas confusas y botones difíciles de encontrar.
- Que "simplificar" quite funciones, o que una pregunta termine en un cambio.

### Errores de diseño que ya pasaron: que no se repitan
Él los encontró en su iPhone y pidió que no vuelvan a pasar. Ya está corregido en Rinde desde la v3 (`entrada.css`, `entrada.js`). El dueño confirmó que el menú se ve completo y que la franja negra ya no sale; la fecha le falta confirmarla en su iPhone. La ventana que no se cerraba al guardar salió en la v6 y se corrigió en la v7; también falta que lo confirme.

| Qué se vio | Por qué pasó | Cómo se evita |
|---|---|---|
| El campo de la fecha se salía por la derecha | El iPhone le pone su propio ancho a `input type="date"` y no respeta el margen | Una caja propia dibuja el borde y recorta lo que sobre (`.en-fecha`); el campo va adentro, sin borde ni relleno que lo ensanche |
| Toda la pantalla se corría de lado | Algo se salía del ancho, en ese caso la fecha | Nada pasa del ancho de la pantalla. Arregla lo que se sale; no lo escondas solamente |
| Franja negra debajo de las ventanas que suben | En iOS 26, con la app instalada, `100dvh` y `bottom: 0` se quedan cortos | Las ventanas miden `100lvh`. No muevas el menú de abajo por esto sin ver una captura suya |
| La pantalla "Cómo cobro" subía y bajaba, y su botón se veía apagado | El menú estaba escondido, pero su espacio de abajo y su sombra seguían ahí | Si escondes algo fijo, quita también lo que la app reserva para él. Una pantalla solo se desliza si su contenido no cabe |
| La fecha vacía parecía una barra sin uso | El iPhone no muestra nada si no hay fecha | Un texto que diga qué hacer: "Elige el día" |
| "Cerrar" era casi un rectángulo | Tenía un radio distinto a los demás | Todos los botones son píldoras y los campos de una pantalla tienen la misma altura |
| El tutorial solo explicaba lo básico de Hoy | Se dio por hecho que lo demás se entendía | Se explica cada parte de cada pantalla, para alguien que nunca ha usado la app. Si cambias una parte, cambia su explicación. Desde la v12 no sale todo de golpe: ver esa fila |
| Al guardar una cuenta o tarjeta, la ventana se quedaba abierta con el formulario, aunque ya había guardado | Después de guardar se intentaba volver a la vista de antes. La causa exacta no se sabe: no se pudo repetir en computadora | Al guardar: primero se cierra la ventana, después se actualiza la pantalla y al final sale el aviso, igual que al anotar un gasto. En Rinde lo hace `Cuentas.listo()`; úsalo en toda ventana nueva que guarde |
| La ventana pegaba un brinco al subir y al cambiar de vista | Al abrir, empezaba a moverse mientras todavía se dibujaba y se perdían los primeros cuadros; además el borde del fondo se animaba y obligaba a redibujar toda la pantalla. Al cambiar de vista, el alto saltaba de golpe | Primero se dibuja fuera de la pantalla y después sube con un resorte sin rebote (`--resorte` en `estilos.css`, 0.64 s contando lo que tarda en asentarse). Con 0.46 s y arranque brusco al dueño le pareció rápido; con 0.8 s, un poco lento. Al cambiar lo de adentro, se desliza del alto viejo al nuevo. Anima solo `transform` y opacidad; nunca alto, borde ni sombra. En Rinde lo hace `suave.js`: las ventanas `.hoja` y `.ventana` suben solas, y para cambiar lo de adentro se usa `Suave.cambia()`. Confirmado en su iPhone con la v10 de Rinde |
| Al tocar un espacio vacío en una ventana de cuentas se borraba lo escrito y salía "Atrás" | La ventana entera lleva `data-cu` con el nombre de la vista, y el código de los botones la tomaba por un botón: volvía a dibujar la misma vista. Es la causa más probable de que en la v6 la ventana se quedara abierta al guardar | El que escucha los toques descarta la ventana misma (`x.id === "hoja-explica"`). Si una caja y sus botones usan el mismo `data-`, comprueba que tocar la caja no haga nada. Probado en Chrome: antes se borraba, ahora no |
| En un teléfono de 320 px, en Tu consejero el personaje tapaba la cifra que falta | El personaje tenía ancho fijo y la cifra en pesos es más larga | Debajo de 350 px se achican los dos. Revisa siempre 320 px con pesos (RD$), no solo con dólares |
| Al abrir "Cambiar aporte", no salía marcado para qué era | Se buscaba el destino como objeto, y la lista se vuelve a crear cada vez: nunca es el mismo | Compara por tipo e id, nunca el objeto. Abre cada ventana también en modo "cambiar" y mira que lo elegido esté marcado |
| "Ver Pagos y emergencias" salía aplastado en "¿De dónde sale Para después?" | Su clase (`cu-sec`) solo tenía estilo dentro de `.cu`, y esa ventana no lo es: salía con la forma del navegador | El estilo vale también en `#hoja-explica`. Si usas una clase fuera de donde nació, mide el botón: ninguno baja de 44 px |
| En claro, arriba salía una franja gris y entre el menú de abajo y "Anotar" una mancha gris | Se puso una franja negra detrás de la hora suponiendo que el iPhone la escribe en blanco; la escribe en negro y además aclara lo que haya detrás. La mancha era un desenfoque viejo del menú; se quitó primero solo en claro, creyendo que en oscuro no se notaba, y sí se notaba | No pongas nada detrás de la hora y no supongas cómo pinta el iPhone: pide una captura. El menú va sin desenfoque en los dos modos (`tema.css`). Un arreglo de un modo se mira también en el otro. Confirmado en su iPhone, arriba y abajo |
| El tutorial decía que los sobres evitan gastar de más y que la app aparta sola el dinero de una meta. No era cierto | Se escribió la explicación sin probar en la app qué cambiaba | **Ningún texto promete algo que no se haya probado antes en la app.** Antes de escribirlo, haz la acción y mira qué cambia en Tengo y en Puedes gastar. Si no cambia nada, el texto lo dice |

### Errores de cuentas y de avisos que ya pasaron
| Qué se vio | Por qué pasó | Cómo se evita |
|---|---|---|
| Una deuda podía contarse dos veces al agregar la tarjeta que ya estaba en Debo | Quedaba en los dos lugares | Al agregarla se pregunta si ya está anotada en Debo. Las compras con crédito tampoco se suman como deuda |
| La persona programó un aporte y no lo vio en Futuro | Solo se preguntaba ese día; la cuenta no lo sabía | Lo que la persona programa se ve en Futuro y en Puedes gastar (v17). Quien ya reparte ese dinero usa `sinAportes`, o se resta dos veces |
| Pareció que el aviso de prueba no había llegado | Un modo de concentración del iPhone lo guardó sin sonar | Antes de buscar una falla, pregunta si está en el centro de notificaciones y si tiene un modo puesto |
| Un pago planeado a una deuda se olvidaba al día siguiente y "Puedes gastar" subía | Se descartaba si su fecha ya pasó | Sigue pendiente hasta pagarlo, quitarlo en Debo o planear otro; de uno que se repite, solo la última vez (v28). Prueba cada pago el día antes, el día y el día después |
| Pagar una parte de la casa la daba por pagada y el resto parecía dinero libre | Se miraba si había un pago, no cuánto | `Vencimientos.casaEnPartes` compara lo pagado con el monto. Solo para la casa. En una factura se pregunta si falta el resto (v29) |
| El día de cobro y los días siguientes, "Puedes gastar" incluía el cobro que no se había anotado | La cuenta pone ese cobro hoy para no decir que falta dinero, y la pantalla lo tomaba por dinero que ya está | Lo de hoy sale solo de lo que hay (`sinCheque` en `Plan.semanaReal`) y el cobro se dice aparte. `delCheque` marca la comida y el transporte que paga ese cobro; si no se cobra cada semana, solo cuando caen el mismo día. Pruébalo con las cinco formas de cobrar (v29) |
| Una factura pagada a medias decía "Pagado" | Bastaba con que hubiera un pago | Se pregunta (`faltaResto`) y se guarda `parcial` en el movimiento. No supongas ninguna de las dos (v29) |
| Una compra de la misma categoría daba por pagada una factura vencida | Bastaba con que el monto se pareciera | Solo el mismo monto cuenta solo. Si se parece, se pregunta en la fila y la factura sigue contando; `noEs` guarda el "no" (v29) |
| Un gasto que se repite y no se hizo se dejaba de contar al otro día | Se descartaba al pasar su fecha | Cuenta hasta que la persona diga qué pasó, o hasta que llegue la vez que sigue (v29) |
| Con "Mi aporte" en cero, Futuro decía que la deuda no se alcanzaba | La pantalla no decía que el aporte estaba en cero | Si una cuenta no da resultado por un ajuste de la persona, nombra ese ajuste y lleva a cambiarlo (v29) |
| Una deuda sin pago planeado y lo que se gasta sin planear no se restaban ni se decían | La cuenta solo lleva lo que tiene fecha | No se restan; se dicen al lado (`Plan.sinPlan`, `fx-mas`). Lo gastado va como suma de 4 semanas, no como costumbre, porque aquí las compras únicas no se apartan (v29) |
| Una cuenta quedaba en negativo sin avisar | Nadie miraba el saldo antes de guardar | `Cuentas.seguro(mov)` pregunta antes. Úsalo en toda ventana nueva que saque dinero de una cuenta (v29) |
| En 320 px, una pregunta en "Lo que viene" salía cortada. Se vio antes de publicar | El detalle de las filas se corta a tres renglones | Una fila abierta enseña su texto completo (`piel.css`) |

**Antes de enseñar o publicar una pantalla:**
1. Mírala tú, en captura, en 320, 390 y 1280 px. No basta con que el código corra.
2. Comprueba que nada se sale, se corta ni se tapa, también con textos y montos largos, ventanas abiertas y campos vacíos.
3. Compara botones, campos y espacios con los de las otras pantallas: mismo tipo, misma forma.
4. **Chrome no muestra las fallas del iPhone.** Si hay fechas, ventanas que suben o algo pegado abajo, dile qué revisar en su teléfono y no lo des por bueno hasta que lo confirme.
5. Los avisos solo funcionan desde el ícono de inicio, y borrar ese ícono borra los datos de ese aparato: nunca le pidas borrarlo.
6. Guarda algo en cada ventana y comprueba tres cosas: que se cerró, que el dato quedó guardado una sola vez y que el número de atrás cambió. Pide que lo confirme en su iPhone.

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
| `entrada.js` | Las preguntas al empezar y "Cómo cobro" (en Cobro y presupuesto) |
| `cobro.js` | Única fuente de los días de cobro y de cuánto llega |
| `jornadas.js` | Días y horas trabajadas (solo si cobra por hora) |
| `proyeccion.js`, `plan.js` | La cuenta día por día y "Puedes gastar" |
| `cuentas.js` | Saldos y tarjetas: cuánto hay, cuánto toca pagar y cuándo. No dibuja |
| `cuentas-pantalla.js`, `cuentas.css` | Las ventanas de cuentas, "¿Con qué pagaste?" y ¿Cuadra? por cuenta |
| `suave.js` | Cómo suben y cambian de alto las ventanas de abajo. Solo movimiento |
| `motor.js`, `estratega.js`, `consejero.js` | El consejero: Ahora, Estrategia, Sobre ti y topes |
| `ia.js` | "Pregúntale a tu IA" |
| `recorrido.js` | La explicación de cada pantalla, parte por parte. Los textos están en `TOURS` |
| `ayuda.js` | "?", Aprende y lecciones |
| `avisosfono.js`, `frases.js`, `sw.js` | Notificaciones y lo que el consejero recuerda haber dicho |
| `respaldo.js` | Archivo con contraseña (AES-GCM, PBKDF2), recuperar y borrar todo |
| `piel*.js`, `piel.css` | El diseño. No calculan |
| `local.js` | Reemplaza la sincronización: siempre dice que no hay |

## Para no romperla
- Todo se guarda con el prefijo `rinde:` y la caché empieza con `rinde-`. Puede compartir dirección con otra app: borra solo lo suyo.
- `escala()` agranda redondeos y mínimos en pesos. No escribas cantidades fijas en dólares.
- El pago de la casa se reconoce por el nombre (`Proyeccion.esCasa`). La clave interna del sobre es `renta`. Por dentro, Emergencias sigue siendo `colchon`, y Pagos, `sobres`.
- **Aportes:** se guardan en `plan.aportes` y van en el respaldo con el plan. No se guarda nada hasta que la persona dice que sí, pero en Futuro y en Puedes gastar se resta desde que se programa (`Aportes.proyecta()`, que `Proyeccion` agrega como líneas `tipo: "aporte"`). **Solo se resta si cabe:** si en los 3 meses que siguen a ese día algún día quedaría bajo cero, no se resta y dice "no te cabe" (`pr.noCaben`), así un aporte nunca inventa un pago que falla. No se proyectan los de "Cuando yo quiera", los pausados, los que tienen apagado "Contarlo en Futuro" (`fuera`) ni los que no sacan dinero de Tengo. Quien ya reparte lo que sobra (`Motor`, `Cubrir`, metas, `planDeudas`) pide la cuenta con `sinAportes`, para no restarlos dos veces. "Cada vez que cobro" pregunta cuando se anota un cobro, no en la fecha esperada. Si dejaste pasar varias fechas, solo pregunta por la última. Una meta con aporte programado no saca además su aporte sugerido en Hoy.
- **"Para después" y lo marcado para casa y servicios no son la misma cuenta:** lo primero mira después del domingo; lo segundo incluye lo que se paga esta semana. Por eso solo lo primero se enseña como número grande.
- Una deuda con pago mensual ya está en la cuenta; lo que sobra solo la termina antes. `Proyeccion.planDeudas` y `Motor.repartir` siguen la misma regla.
- **Tarjetas:** `Datos.deudas()` no las trae; `Datos.todoLoQueDebes()` sí, solo por lo que ya se debía al agregarlas. Las compras se pagan completas en su fecha y ya están en la cuenta: si las sumas como deuda, se cuentan dos veces.
- Un movimiento sin cuenta es de la principal, nunca de una tarjeta. Los de una cuenta borrada siguen siendo de ella.
- `cuentas.js` va antes de `app.js` porque hace falta al arrancar; no uses ahí archivos que cargan después para el saldo ni para la fecha de pago.
- **Al servidor de avisos solo van las horas y la dirección de avisos del teléfono.** Nunca nombre, montos ni textos: el teléfono escribe el aviso y `sw.js` lo muestra al llegar una señal vacía. Es el mismo servidor de la otra app; su código está allá (`servidor/avisos.js`). Si Rinde cambia de dirección web, hay que agregarla en `ORIGENES` de ese servidor.
- El orden de los `<script>` importa: comparten nombres globales.

## Diseño
Negro y azul. Fondo `#070708`, tarjeta `#19191d` a `#0f0f11`, campo `#131316`, texto `#f7f7f9` y `#a6a6b0`, bordes `#2a2a30` y `#3c3c44`. Azul `#1668ff` (texto `#59a0ff`) para lo que se toca. Verde `#56e08d`, amarillo `#ffb84d` y rojo `#ff6b6b` solo hablan de dinero. Letra del sistema, `tabular-nums`, radio 28 px, zonas de toque de 44 px. Se revisa en 320, 390 y 1280 px.

## Cómo tocar algo
- **Un texto:** búscalo en todos los archivos, también en `recorrido.js` y `ayuda.js`. Cambia lo que se lee, no el identificador ni la clave guardada.
- **Un número:** cambia la cuenta (`proyeccion.js`, `plan.js`, `cuentas.js`, `cobro.js`, `motor.js`), nunca la pantalla. Después mira Hoy, Futuro, Pagos y emergencias, Metas y Consejero: deben decir lo mismo.
- **Una ventana que guarda:** al guardar llama a `Cuentas.listo()`.
- **Un dato nuevo:** guárdalo con `Almacen` y agrégalo al respaldo (`respaldo.js` y `reemplazarTodo` en `almacen.js`).

## Cómo probar
Con datos inventados. En una página de Playwright, así se entra sin contestar las preguntas y sin tutorial (`"DOP"` o `"USD"`):

```js
await p.goto("file:///home/user/tu-dinero/index.html");
await p.evaluate(() => { Entrada.guardar(Entrada.ejemplo("DOP")); Almacen.guardarConfig({ sinRecorrido: true }); });
await p.reload();
await p.evaluate(() => Nav.ir("futuro")); // inicio, futuro, deudas, plan, consejero, avisosfono...
```

- Hazlo en 320, 390 y 1280 px, en las dos monedas, y comprueba que `document.documentElement.scrollWidth` no pase de `innerWidth` y que no haya errores (`pageerror`).
- Hay una prueba guardada, con datos inventados, en el repositorio privado de datos: `pruebas/p-rinde-ocho.js`. Con `GRUPO=0` a `GRUPO=3` a la vez termina en medio minuto. En la v29 da 117 de 117. Para lo demás, compara con la versión anterior, que sacas con `git archive origin/main | tar x -C CARPETA`. Si no ibas a cambiar una cuenta, no debe cambiar ningún número.
- Prueba también entrar desde cero, contestando las preguntas como una persona nueva.

## Términos y conteo de uso (v27)
- **Si cambia lo que se manda o lo que dice el texto, sube `Terminos.VERSION`:** se vuelve a pedir a todos. El texto debe decir siempre la verdad de lo que se manda.
- En Safari, antes de instalar, no se pide ni se cuenta: el ícono guarda sus datos aparte y saldría dos veces. Se pide al abrir el ícono o al tocar "Seguir aquí sin instalar".
- **Cómo se cuentan teléfonos sin reconocerlos:** cada teléfono dice cuántos días hacía que no usaba esa cosa, y el servidor suma solo la primera vez dentro del tiempo que se mira. No le pongas un código al teléfono: dejaría de ser anónimo.
- `uso` y `terminos` son de cada teléfono: no van en el respaldo ni en las copias. `uso` se guarda con `Almacen.guardarUso`, que no sube `version`; con `guardar` se harían de nuevo todas las cuentas en cada cambio de pantalla.
- **Una pantalla, función o ventana nueva** se agrega en tres lugares: `uso.js`, `SIRVEN` en `servidor/uso.js` y los nombres en `servidor/numeros.html`. Si falta en `SIRVEN`, el servidor rechaza el resumen completo: **sube primero el servidor y después la app.**
- De un error solo viaja el archivo, la línea y el tipo. El mensaje no, porque podría llevar algo de la persona.
- Un grupo de menos de 5 teléfonos sale sin número desde el servidor. Con pocos amigos, casi todo dirá "menos de 5".
- **En Cloudflare son dos programas,** aparte del de avisos, y pasarlos a `main` no los actualiza: `rinde-uso` recibe y guarda las sumas; `rinde-numeros` es la página, usa los datos del otro y va detrás de Cloudflare Access. Su correo está en `DUENO`, en la configuración del programa, nunca aquí. Sin Access o sin `DUENO` la página dice que es privada. Access ya está puesto (30 dic 2026): protege solo `rinde-numeros`, entra con su cuenta de Cloudflare y dura 30 días. No lo actives para todos los programas: el conteo y los avisos dejarían de recibir.
- Desde otra dirección que no sea la publicada, la app no manda nada: las pruebas no ensucian los números.

## Cómo sacar una versión
1. Sube el número en `VERSION_APP` (`version.js`) y en `CACHE` (`sw.js`), y escribe en `NOVEDADES` (`version.js`) de 1 a 3 renglones cortos de lo que la persona va a notar. Si no va a notar nada, no pongas nada y no sale el aviso.
   - **La dirección no se cambia:** los datos de cada persona están atados a ella. El dueño decidió dejar la que tiene.
   - Si cambias la forma de guardar algo, conviértelo en `migrar()` y prueba abrir con la versión nueva datos hechos con las anteriores (están en las ramas `respaldo/vNN`).
   - Para probar una actualización con Playwright usa `serviceWorkers: "block"`: con el service worker activo se cuelga la segunda apertura. Es del programa; en Chrome solo abre bien.
2. Si agregas un archivo, ponlo en `index.html` y en `ARCHIVOS` de `sw.js`.
3. Prueba todas las formas de cobro en las dos monedas, y guardar y recuperar un respaldo.
4. Anota aquí qué cambió y por qué, y corrige la versión publicada en "Empieza aquí".
5. Guarda el cambio en tu rama y súbela. **Pide permiso para pasarlo a `main`**, salvo que en ese mismo pedido ya haya dicho que lo publiques.
6. Con su permiso, guarda primero el punto de retorno (`VIEJA` es la versión que está publicada):

```bash
git fetch origin main && git push origin FETCH_HEAD:refs/heads/respaldo/vVIEJA
```

7. Publica. Si lo rechaza, no lo fuerces: `main` tiene algo que tu rama no. Tráelo a tu rama, vuelve a probar y repite.

```bash
git push origin HEAD:main
```

8. Espera 1 o 2 minutos y comprueba que salió tu número:

```bash
curl -s "https://bysleyer.github.io/Tu-dinero/sw.js?$RANDOM" | grep "CACHE ="
```

9. Compara lo publicado con lo tuyo. No debe imprimir nada:

```bash
for f in $(git ls-files | grep -v "^\."); do curl -s "https://bysleyer.github.io/Tu-dinero/$f?$RANDOM" | cmp -s - "$f" || echo "DISTINTO $f"; done
```

**Si una versión sale mal:** no bajes el número. Trae los archivos de la versión buena, sube a un número nuevo en `version.js` y `sw.js`, prueba y publica igual. Este comando conserva este archivo:

```bash
git restore --source origin/respaldo/vNN --staged --worktree . && git restore --source HEAD --staged --worktree CLAUDE.md
```

## Qué se hizo en cada versión

| Versión | Qué se hizo |
|---|---|
| **1** | Primera versión |
| **2** | Notificaciones en el teléfono, el consejero recuerda lo que mandó, nombre al empezar, ayuda y lección de avisos |
| **3** | Recorrido por todas las pantallas (antes solo Hoy), rutina y palabras de la app en Aprende. En iPhone: la fecha ya no se sale, la pantalla no se corre y se corrige la franja negra de abajo (al final de `entrada.css`) |
| **4** | Menú de abajo: solo la pantalla abierta dice su nombre, al lado del ícono, y el fondo se desliza de una a otra (`barra.css`, `barra.js`; van iguales en Mi dinero) |
| **5** | "Cómo cobro" ya no se mueve ni oscurece su botón: con el menú escondido se quitan también su espacio y su sombra (principio de `entrada.css`). Los dos campos de "Por hora" quedan a la misma altura |
| **6** | Cuentas y tarjetas: separar el dinero por cuenta, tarjetas de crédito con corte y día de pago, pagar o abonar, pasar dinero, corregir cuenta por cuenta. Salen al empezar, en Tengo, Debo, Más, el consejero, el respaldo y los tutoriales. Falta: Futuro por cuenta, avisos propios de la tarjeta y anotar una devolución (por ahora se borra o corrige la compra) |
| **7** | Al agregar o cambiar una cuenta o tarjeta, pagar o pasar dinero, la ventana se cierra sola. En el iPhone se quedaba abierta aunque ya había guardado (`listo()` en `cuentas-pantalla.js`; no se pudo repetir en Chrome ni en WebKit de escritorio) |
| **8** | Las ventanas suben sin brinco y se deslizan al cambiar de vista (`suave.js`) |
| **9** | Las ventanas suben, bajan y cambian de vista más despacio y natural: el dueño sintió rápida la v8 |
| **10** | Las ventanas, un poco más rápidas que en la v9, con el mismo movimiento |
| **11** | El tutorial de Sobres y el de Metas ya dicen lo que la app hace de verdad (`recorrido.js`) |
| **12** | La primera vez sale una explicación corta; antes eran unos 16 pasos hasta guardar el primer gasto. No se quitó ninguna: lo completo está en "?" y en Aprende. "Para después", los 7 días y "Ordenar" se explican la primera vez que se tocan y luego hacen lo suyo. Qué sale primero está en `PRIMERA` y `AL_TOCAR` (`recorrido.js`), por el título del paso: si cambias un título, cámbialo también ahí. No se esconden pantallas al principio |
| **13** | Notificaciones ordenada: de 44 cosas a la vista a 14, y de casi 4 pantallas de largo a 1.5 (medido en 390 px con los avisos prendidos). Son los mismos 67 controles, juntos por tema. Con los avisos apagados cada renglón se abre para leer, pero no se cambia. Se abren con `desliza()` (`avisosfono.js`), que solo anima `transform` y `clip-path` y espera dos cuadros antes de moverse: sin esa espera pegaba un brinco en WebKit. Confirmado en su iPhone que abre suave. Mi dinero tiene el mismo orden desde su v146 |
| **14** | Nombres que dicen qué hay adentro: "Datos fijos" es **Cobro y presupuesto**, "Oficina" es **Sobre ti**, el consejero se llama **Tu consejero** también al entrar, y ya no se dice "Mi futuro" ni "Mis deudas", sino **Futuro** y **Debo**. Solo cambió lo que se lee: por dentro siguen `datosfijos` y `oficina`. "Plan y sobres" se cambió en la v15 |
| **15** | "Plan y sobres" es **Pagos y emergencias**. Pagos: el número grande es "Para después", el mismo de Hoy; al tocarlo dice de dónde sale y lo que llevas marcado para casa y servicios. "Colchón" se llama **Emergencias** y "Proteger" viene prendido para quien empieza. A quien ya la usaba se le prende solo si no tenía nada guardado ahí, para no cambiarle ningún número. **Aportes** (`aportes.js`): cuánto, para qué (Emergencias, una meta o una cuenta de ahorros) y cada cuándo; ese día sale en Hoy y pregunta. También se arregló tocar un espacio vacío en las ventanas de cuentas |
| **16** | El primer día no habla de lo que la persona no tiene, y no se escondió ni se quitó ninguna pantalla. **Tu consejero** dice cuántos días lleva anotando y qué falta (`cuentaCon()` en `estratega.js`); se quita con 4 semanas completas de gastos. Sin deudas, sus preguntas y su estrategia hablan de emergencias y metas. **Logros:** si no hay jefes, lo de jefes va al final. **A dónde va:** sin gastos, dice qué hacer, con su botón |
| **17** | Los **aportes programados salen en Futuro**, en su día y con su nombre, y se restan también en Puedes gastar. Lo pidió porque programó uno y no lo vio ahí. Cada aporte tiene su interruptor "Contarlo en Futuro". Antes de programarlo, la ventana dice cómo queda Puedes gastar y si no cabe. Al guardarlo no baja otra vez, porque ya estaba restado. La cuenta está en `aportes.js` (`proyecta`) y `proyeccion.js` |
| **18** | El botón "Ver Pagos y emergencias" en "¿De dónde sale Para después?" tiene la misma forma y altura que los demás. En esa lista, el monto se queda al lado del nombre aunque el nombre sea largo |
| **19** | "Registrar" es **Anotar** en toda la app: el botón de computadora, los avisos, los logros y los textos. En el teléfono ya decía "Anotar". Por dentro siguen `registrar` y `hoja-registrar` |
| **20** | La bienvenida dice en qué ayuda la app (`Entrada.AYUDA`: solo cosas que hace de verdad) y, en el teléfono, antes de pedir datos enseña a **ponerla en la pantalla de inicio** (`Entrada.instala()`), porque en iPhone lo que se llena en Safari no pasa al ícono. Distingue Safari, un navegador dentro de otra app y Android (con botón "Instalar Rinde" si Chrome lo permite). No sale en computadora ni si ya está instalada. El nombre se pide junto con la moneda. Falta verlo en un iPhone y un Android de verdad |
| **21** | Los pasos para instalar en iPhone van con **dibujos de los menús de Safari y un anillo azul en lo que se toca** (`Entrada.pasosSafari()`), porque hay gente que se pierde con solo texto. Mandó tres capturas de su Safari como guía: son dibujos hechos en la app, no las capturas. En Safari anterior al 26, Compartir sale en la barra. En iPad y otros navegadores quedan los pasos con texto |
| **22** | Para compartirla sin miedo a las actualizaciones. **Copia automática:** al abrir una versión nueva se guardan los datos como estaban, antes de tocarlos (`Almacen.alActualizar`). Quedan las 3 últimas en Más, Respaldo, Copias automáticas; al volver a una se guarda antes lo de ahora, y si falta espacio se suelta la más vieja para que siempre se pueda anotar. No van en el respaldo. **Aviso en Hoy** con lo que cambió, una sola vez (`NOVEDADES` en `version.js`). A quien empieza no le sale |
| **23** | **Nivel y logros en pausa**, porque están desactualizados y se van a rehacer. Un solo interruptor: `Xp.ACTIVO` en `xp.js`. Apagado, no salen el círculo de Hoy, "Mi progreso", los carteles, los colores que se ganan ni su tutorial. No se borra nada: lo ganado sigue guardado y en el respaldo, y al prenderlo se cuenta lo anotado en la pausa. "7 días seguidos anotando" es del personaje y sigue: ahora sale de los movimientos (`poses.js`). En Mi dinero no se tocó |
| **24** | **Modo claro y oscuro**, pedido para las dos apps. Automático (sigue al teléfono), Claro u Oscuro en Más, Apariencia. El oscuro no cambió. Cómo funciona: los colores están todos en `tema.css`, cada uno en una variable con su valor oscuro y su valor claro. La letra dice para qué es: `--f` fondo, `--t` texto, `--b` borde, `--s` letra sobre un botón de color. **No escribas colores fijos en otro archivo:** en el otro modo no se leerían. `arranque.js` pone la clase `claro` antes de dibujar, para que no haya destello; `tema.js` la cambia. La elección es de cada aparato (`apariencia`): no se sincroniza ni va en el respaldo. En claro, el iPhone escribe solo la hora y la batería en negro (visto en una captura suya): no pongas nada detrás. No cambies el tipo de barra de estado: mueve toda la pantalla. **Toda pantalla nueva se mira en los dos modos**, también con dinero faltando. `tema.js` es idéntico en las dos apps. |
| **25** | En claro, sin la franja de arriba ni la mancha gris junto al menú de abajo (`tema.css`). El oscuro no cambió |
| **26** | La mancha gris junto al menú de abajo, quitada también en oscuro (`tema.css`) |
| **27** | **Términos y condiciones** que hay que aceptar para entrar (`terminos.js`, texto en `index.html`) y **conteo anónimo de uso** (`uso.js`). Los números se ven en una página privada en Cloudflare (`servidor/`). Lo pidió para saber cuántas personas la usan, qué usan más, dónde se pierden y qué falla |
| **28** | Un pago planeado a una deuda que no se hizo sigue pendiente, con "Cambiarlo o quitarlo". Si se paga una parte de la casa, dice cuánto falta (`pagos.js`, `piel-debo.js`, `avisos.js`, `poses.js`). Son dos de las fallas que se encontraron en la renta de Mi dinero; pidió revisarlas aquí |
