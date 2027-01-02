# Ya llega · Notas técnicas

Autobuses urbanos de Logroño en tiempo real: mapa con la posición de cada autobús, recorridos reales de las 13 líneas, paradas con próximas llegadas y horarios del día. App no oficial.

Decisiones, objetivos y evolución del proyecto: [CASO.md](../CASO.md) (caso de estudio interno, también en `/caso/`). Cada decisión nueva se registra allí.

## Arrancar

Requisitos: Node 20 o superior.

```bash
npm install
npm run dev                                 # http://localhost:3000, datos en directo
NEXT_PUBLIC_DATA_MODE=demo npm run dev      # respuestas reales grabadas, con etiqueta DEMO
npm run build                               # sitio estático en out/
```

## Despliegue en GitLab Pages

La app es un sitio estático: no tiene servidor. El navegador consulta directamente la API municipal, que lo permite (CORS abierto en todos los endpoints), igual que hace la web oficial.

1. Haz push a la rama principal. El pipeline de `.gitlab-ci.yml` instala, compila y publica.
2. La dirección aparece en **Deploy › Pages** del proyecto: `https://carlosdetoro.gitlab.io/logrobus/`, o un dominio propio `*.gitlab.io` si está activada la opción «Use unique domain».
3. La ruta base se toma de `CI_PAGES_URL`, así que funciona en los dos casos sin tocar nada. Para un dominio personalizado en la raíz, define la variable de CI `NEXT_PUBLIC_BASE_PATH` vacía.

Las fichas usan parámetros (`/parada/?id=61`, `/linea/?id=3`): una sola página por tipo, así que una parada nueva funciona sin recompilar.

Limitación: si el Ayuntamiento cerrara el acceso desde otras webs (CORS), la versión estática dejaría de recibir datos. La alternativa sería volver a un pequeño servidor intermedio (por ejemplo, en Vercel).

## Datos

Origen: la API JSON que usa la web oficial `transporteurbano.logrono.es/api/` (Indra para el Ayuntamiento). Es pública, sin autenticación y con CORS abierto, pero **no está documentada ni tiene licencia publicada**. Antes de lanzarla en abierto conviene pedir permiso al Ayuntamiento.

| Endpoint | Uso | Caché en el navegador |
| --- | --- | --- |
| `linesDiscovery/lines` | Líneas, colores, paradas por sentido y geometría (`onwardShape`) | 6 h |
| `linesDiscovery/stops` | Paradas con coordenadas | 6 h |
| `vehicleMonitoring/all` | Posición de todos los autobuses | 10 s |
| `estimatedTimetable/byStop/{id}?lines=…` | Próximas llegadas | 15 s |
| `productionTimetable/byLine/{id}` | Salidas del día y frecuencias | 1 petición por línea y día |

Reglas de confianza (en `src/lib/providers/normalize.ts`):

- Posición con más de 2 min: **sin actualizar** (STALE). Con más de 30 min o línea desconocida: descartada. La API mantiene autobuses fantasma con meses de antigüedad.
- Llegada con autobús asignado: **en directo**. Sin autobús: **según horario**. La API marca `predictionInaccurate` en todas las estimaciones en directo (42 de 42 en una muestra de 30 paradas, 12 nov 2026), así que no se muestra: no distingue nada, y el error medido con autobús localizado es de unos ±30 s.
- El sentido de una llegada se deduce por la posición de la parada en el recorrido; si hay duda, se dice «sentido desconocido».
- Ida = lista `asc` de la API, Vuelta = `desc` (comprobado con las posiciones en vivo).
- Los campos `nextStop*ArrivalTime` de las posiciones vienen en hora de Logroño etiquetada como UTC; se corrigen (`madridWallClockToIso`, probado también en los cambios de hora).
- Un autobús a más de 150 m de su recorrido se marca como fuera de recorrido (desvío o cocheras) y no se le estima llegada.

### Prueba de campo (1 nov 2026)

Siguiendo 5 autobuses hasta que pasaban por su próxima parada:

| Fuente | Error frente a la realidad |
| --- | --- |
| Hora de llegada en la posición del autobús (corregida) | entre −30 y +25 s |
| Lista de llegadas de la parada | omitía el autobús inminente en 4 de 5 casos (mostraba el siguiente, a 20–30 min) |

Por eso las llegadas de cada parada se completan con los autobuses que el mapa ve acercarse (`mergeApproachingVehicles`), sin peticiones extra: comparten la caché de posiciones de la pestaña.

Posiciones ese día: antigüedad de 2 a 6 s; distancia al recorrido, mediana 3 m y p90 11 m.

### Avance entre lecturas (2 nov 2026, hora punta, 44 autobuses)

Cada autobús avanza por su recorrido a la velocidad medida entre sus dos últimas lecturas, con tope en la siguiente parada del trazado y 20 s como máximo (`src/lib/motion.ts`). Distancia entre el autobús dibujado y su posición real en la lectura siguiente:

| Método | Mediana | p90 |
| --- | --- | --- |
| Última lectura, sin estimar | 34 m | 98 m |
| Avance estimado (el que se usa) | 22 m | 63 m |

Se probaron y descartaron: velocidad suavizada, velocidad derivada de la hora de llegada y tope en la «próxima parada» del servicio (ese dato va con retraso respecto a la posición; con él la estimación no mejoraba nada). En uno de cada cinco casos el estimado queda algo peor (sobre todo al frenar ante un semáforo). No se aplica en modo demo ni con movimiento reducido.

### ¿Acierta la app? (medición continua)

`scripts/measure-accuracy.ts` observa la red en directo y compara lo que la app habría dicho con lo que pasó de verdad. Usa el mismo código que la app (proveedor, normalización y la fusión con los autobuses que se acercan), así que mide exactamente lo que ve la gente.

```
NODE_USE_ENV_PROXY=1 npx tsx scripts/measure-accuracy.ts --minutes 60 --stops 30 --out public/accuracy.json
```

- **Predicciones**: cada minuto, en 30 paradas repartidas por todas las líneas y sentidos, la lista que muestra la app y, aparte, la lista municipal sola. Solo se comprueban las entradas en directo (con autobús detrás).
- **Realidad**: el GPS de cada autobús. Pasa por la parada en su punto más cercano (a menos de 50 m), interpolado entre lecturas.
- **Error**: paso real menos hora predicha, por antelación (0–2, 2–5, 5–10, 10–20 min): porcentaje que acierta al minuto, error típico (mediana) y el peor 10 %.
- **Cobertura**: de los autobuses vistos pasar, cuántos mostraba la lista entre 2 y 5 minutos antes.
- Carga: una petición de posiciones cada 10 s y cada parada una vez por minuto, lo que harían unas pocas personas usando la app.

- **Dos numeraciones**: la lista de la parada nombra cada autobús por su número de flota («38») y las posiciones por su unidad GPS («0841»). El script aprende la pareja (un número de flota anunciado en una parada va seguido, una y otra vez, del paso de la misma unidad GPS de esa línea). La app no lo necesita: une por línea y hora.
- Volver a analizar sin medir: `--analyse fichero-bruto.json` (con `--raw` el script guarda los datos en bruto).

El resultado (`public/accuracy.json`) se publica con la web y se muestra en «Estado de la red». Con `--history public/accuracy-history.json` cada tanda se suma a las anteriores y la página muestra el total; `--max-runs N` hace que deje de medir cuando ya hay N tandas.

**Tandas programadas**: un horario de GitLab (Build → Pipeline schedules) lanza el despliegue; en esas ejecuciones mide `MEASURE_MINUTES` (30) antes de construir y publica sin hacer commit. `scripts/keep-live-accuracy.mjs` recupera de la web las mediciones antes de cada despliegue, para que un push no las pierda. Al llegar a `MAX_RUNS` (8) deja de medir: entonces conviene borrar el horario.

**Primera medición** (viernes 13 nov 2026, 12:34–13:34, 30 paradas, 44 autobuses, 961 predicciones comprobadas):

| Antelación | Acierta al minuto | Error típico | Sesgo | Con corrección |
| --- | --- | --- | --- | --- |
| 0–2 min | 65 % | 35 s | +14 s | 66 % (no se corrige) |
| 2–5 min | 45 % | 1 min 09 s | +48 s | 47 % (no se corrige) |
| 5–10 min | 32 % | 1 min 34 s | +1 min 13 s | 48 % |
| 10–20 min | 16 % | 2 min 54 s | +2 min 16 s | 29 % |

Los autobuses llegan más tarde de lo anunciado, y más cuanto más lejos están. La app corrige los minutos en directo solo donde la corrección mejora el acierto 5 puntos o más. Es una hora de un viernes a mediodía: conviene repetirla en hora punta, por la tarde y en fin de semana antes de fiarse del todo.

## Arquitectura

```
src/
  lib/
    domain.ts              modelo interno (BusLine, BusStop, BusVehicle, StopArrival…)
    providers/
      types.ts             interfaz TransitProvider
      normalize.ts         API municipal → modelo interno
      logrono.ts           proveedor en directo
      demo.ts              proveedor demo (src/data/demo, respuestas reales grabadas)
    client-data.ts         proveedor activo, caché en la pestaña con single-flight y stale-if-error
    routes.ts              enlaces a fichas (?id=) y ruta base de GitLab Pages
    colour.ts              colores oficiales + variante accesible para texto
    service.ts             estado de la línea (en servicio, terminado…)
    places.ts              sitios conocidos y sus paradas, revisados a mano
    stop-search.ts         búsqueda por nombre, número y sitio; destinos de cada parada
  app/
    page.tsx               mapa: búsqueda, favoritas, cerca de ti, leyenda
    lineas/, paradas/      listados y detalle
    planificar/, avisos/   estados vacíos honestos (ver pendientes)
  components/
    transit-context.tsx    red, posiciones (cada 10 s, pausa con la pestaña oculta), favoritos
    map-view.tsx           MapLibre + teselas OpenFreeMap
```

Un origen nuevo (por ejemplo GTFS-RT si el Ayuntamiento lo publica tras la nueva concesión de 2027) es otro `TransitProvider`; la interfaz no cambia.

## Móvil

- Hoja inferior con tres alturas (asomada, media, completa): se arrastra, se toca o se mueve con las flechas. Tocar el mapa la baja; buscar la sube; tocar un autobús la deja a media altura. Todas tienen X: las fichas vuelven al mapa y el panel de explorar se oculta (también deslizándolo hacia abajo) y vuelve tocando cualquier pestaña.
- El mapa encuadra líneas y paradas en la parte que queda visible sobre la hoja.
- Sin botones +/− ni rotación en móvil: se usa el pellizco.
- Objetivos táctiles de 44 px o más, búsqueda a 16 px (iOS no hace zoom), márgenes seguros para el notch.
- La red se guarda en el dispositivo (7 días) y el mapa aparece al instante en la siguiente visita; las posiciones se piden solo con la app visible.
- Instalable en la pantalla de inicio (manifiesto, iconos, modo pantalla completa en iOS).
- Sin conexión (`public/sw.js`): la app abre igual, con el mapa ya visto, la red y los horarios consultados. Las posiciones y llegadas en directo nunca se sirven de caché. Un aviso ámbar en todas las pantallas dice «Sin conexión · el móvil no está conectado», y al volver la conexión todo se refresca solo.
- Atajos del icono (`?abrir=favorita`, `?abrir=cerca`) y parada de inicio para la app instalada: solo redirige la primera vez que se abre en cada sesión y nunca en la web normal.

## Diseño

El sistema de diseño completo (marca, color, tipografía, cristal, componentes y registro de cambios) está en [DESIGN.md](../DESIGN.md).

Ruta A, «Cristal», elegida entre tres exploraciones. En el móvil todo flota sobre el mapa en un material de cristal claro:

- Buscador en cápsula y botón de ubicación arriba; debajo, el estado en directo.
- Hoja inferior separada de los bordes (radio 34 px), con tres alturas.
- Barra de pestañas en cápsula (Mapa, Líneas, Paradas) con «Ruta» como círculo aparte.
- En las fichas, volver y favorito flotan sobre el mapa.
- Autobuses como cápsulas del color oficial con borde de cristal; los búho llevan un anillo oscuro.

Marca «Trazo» (elegida entre tres rutas): la virgulilla de la ñ dibujada como un recorrido con un autobús en la punta. Logotipo «logroño» en minúsculas con Geist (solo en la marca), azul ruta `#2E47E8` para selección y enlaces, verde lima `#C7F34A` para lo que va en directo (siempre con texto oscuro encima). Piezas en `src/components/brand.tsx`; iconos en `src/app/icon.svg`, `src/app/apple-icon.png` y `public/icon-*.png`.

Estilos de cristal para probar en el móvil: añade `?glass=transparente`, `?glass=lente`, `?glass=iris` o `?glass=cristal` (el de siempre) a la dirección. El dispositivo lo recuerda.

Tokens en `src/app/globals.css` (`--glass`, `--glass-strong`, `--glass-blur`, utilidades `glass` y `glass-strong`). Sin `backdrop-filter`, o con «reducir transparencia», el cristal pasa a ser opaco.

Tipografía: San Francisco en dispositivos Apple (solo puede usarse como fuente del sistema, no se descarga), Roboto en Android (la del sistema) y Roboto servida desde la propia web en el resto (`@fontsource-variable/roboto`, que solo se descarga donde hace falta). Cifras tabulares en tiempos y números. 

## Hoja de ruta

**Prioridad actual: la versión móvil.** [Orden y pruebas de las seis mejoras de usabilidad](#revision-movil). Las funcionalidades se hacen una a una, según la prioridad indicada en cada bloque. Estado: ⏳ en curso · ⬜ pendiente · ✅ hecha.

Cuando una línea ya no pasa, la parada dice a qué hora pasa (aprox.) el primero del día siguiente: horario de ese día (`productionTimetable/byLine/{id}?date=AAAA-MM-DD`, comprobado que cambia en sábado) más el tiempo hasta la parada estimado por distancia. En Líneas, «Terminado por hoy · mañana desde las 06:50» (salida de cabecera, exacta).

La hora del último autobús en cada parada sale de la última salida de cabecera más lo que tarda el autobús en llegar a esa parada, aprendido de las llegadas del día (en la prueba, todas las llegadas de una misma línea daban el mismo tiempo, al minuto). Sin llegadas de las que aprender, se estima por la distancia a 14 km/h y se marca con «≈».

«¿Me da tiempo?» cuenta la distancia en línea recta × 1,3 (las calles no son rectas) a 4,5 km/h, con un minuto de margen. Solo pide la ubicación tras un toque; después la recuerda y la sigue mientras la app está a la vista.

| # | Funcionalidad | Qué hace | Estado |
| --- | --- | --- | --- |
| 1 | ¿Me da tiempo? | Tiempo andando desde tu ubicación hasta la parada frente a cada llegada: «Sal en 4 min», «Sal ya», «Vas justo», «No llegas» | ✅ |
| 2 | Parada más cercana al abrir | Sin favoritas, o lejos de ellas, la app abre con las llegadas de la parada que tienes al lado (entre las que están a dos minutos, la que tiene más líneas) y las de enfrente | ✅ |
| 3 | Aviso del último autobús | En las llegadas, desde 90 min antes: «Último: 22:53», «Último del día» o «El siguiente es el último». Debajo, «Ya no pasan hoy» con las líneas terminadas | ✅ |
| 4 | Favoritas con nombre y sentido | Al guardar una parada: nombre («Casa», «Trabajo»…) y qué líneas y sentidos te interesan. Inicio y Favoritas muestran solo esos autobuses | ✅ |
| 5 | Accesos directos desde el icono | Android: al mantener pulsado el icono, «Mi parada», «Parada más cercana», «Favoritas» y «Líneas». iPhone (no admite atajos en apps web): «Abrir la app en esta parada» en el editor de favorita | ✅ |
| 6 | Mapa más fino | Trazados de línea más finos y elegantes, mapa base más sobrio, y el mapa no deja salir del área de la red | ✅ |

Del [informe de usabilidad](../USABILITY.md) (los arreglos rápidos, U1, U3, U4, U7, U8 y U15, ya están hechos):

| # | Mejora | Hallazgo | Estado |
| --- | --- | --- | --- |
| 7 | Sustituir la pestaña «Ruta» por «Favoritas» (paradas con llegadas, más cercana primero, y líneas con su estado) | [U2](../USABILITY.md#u2) | ✅ |
| 8 | Agrupar autobuses solapados en el mapa | [U5](../USABILITY.md#u5) | Descartado |
| 9 | Una sola forma de cerrar las fichas: la X de la hoja (sin flecha «‹» en el móvil) | [U6](../USABILITY.md#u6) | ✅ |
| 10 | Llegadas más legibles: destino en dos líneas, sin el «≈» que la API pone a todo, leyenda solo en la ficha de parada | [U9](../USABILITY.md#u9), [U13](../USABILITY.md#u13), [U14](../USABILITY.md#u14) | ✅ |
| 11 | Buscar calles y lugares | [U10](../USABILITY.md#u10) | Descartado |
| 12 | Probar en el iPhone al sol y con 5 personas | [U12](../USABILITY.md#u12), [U17](../USABILITY.md#u17) | ⬜ |

| 13 | Modo oscuro (sigue el ajuste del móvil) | Petición | ✅ |
| 14 | Funcionar sin conexión, avisando claramente de que el móvil no está conectado | Petición | ✅ |
| 15 | Página del sistema de diseño dentro de la app (`/sistema/`, enlazada desde «Sobre la app»), con la marca y los componentes reales | Petición | ✅ |
| 16 | Introducción la primera vez: tiempos, ubicación y favoritas, en tres pasos que se pueden saltar | Petición | ✅ |
| 17 | Modo daltónicos (en «Sobre la app»): cada línea con su trazo, más gruesa y con su número sobre el recorrido; insignias con contorno firme | Petición | ✅ |
| 18 | Estado de la red (`/red/`, tocando el chip «En directo» o desde Líneas): autobuses por línea y sentido, retraso típico, líneas que deberían tener un autobús en marcha y no lo tienen, datos sin actualizar | Petición | ✅ |
| 19 | Medir si la app acierta (`scripts/measure-accuracy.ts`) y publicar el resultado en el estado de la red | Petición | ✅ |
| 20 | La pestaña de la pantalla en la que estás abre y cierra el panel | Petición | ✅ |
| 21 | Corregir los minutos en directo con la medición: si los autobuses llegan siempre antes o después de lo dicho (sesgo de 30 s o más, con 30 muestras o más, y solo si la corrección mejora el acierto), la app lo compensa; la leyenda de la parada dice cuánto acierta | Petición | ✅ |
| 22 | Horario de hoy discreto: una fila plegada al final de la ficha de línea (primera y última salida, número de salidas) | Petición | ✅ |
| 23 | Aviso, una vez, para añadir la app a la pantalla de inicio (en iPhone explica Compartir; en Android, botón «Instalar») | Petición | ✅ |
| 24 | La introducción explica cómo añadirla a la pantalla de inicio (paso 4, solo si no está instalada); el aviso suelto queda para quien ya la pasó | Petición | ✅ |
| 25 | Paradas más grandes y visibles en el mapa (radio ×1,5–1,8, borde más grueso) y radio de toque de 26 px | Petición | ✅ |
| 26 | Mediciones programadas durante unos días: el despliegue de GitLab mide 30 min en cada ejecución programada, suma el resultado y deja de medir a las 8 tandas | Petición | ✅ |
| 27 | Modos para daltónicos 1, 2 y 3 (deuteranopía, protanopía, tritanopía): paleta propia para cada tipo, buscada por simulación (Machado et al. 2009) para separar todas las líneas ΔE ≥ 22 con el menor cambio sobre el color oficial; trazos y números siempre. Página `/daltonismo/` con el estudio y las decisiones | Petición | ✅ |
| 28 | Ajustes en el botón del logo (`/ajustes/`): tema automático, claro u oscuro; modo daltónicos; introducción. La introducción explica el botón | Petición | ✅ |
| 29 | Favoritas: botón «Guardar» junto al nombre en las fichas de parada y línea (antes, una estrella suelta arriba a la derecha) | Petición | ✅ |
| 30 | «De dónde salen los datos» en «Sobre la app»: fuente, frecuencia de cada dato, qué hace la app con ellos, privacidad | Petición | ✅ |
| 31 | «Guardar» debajo del nombre, a la derecha (el nombre ocupa su propia línea). Botón de volver en Ajustes, Sobre la app, Daltonismo y Estado de la red (vuelve a la pantalla anterior; si se abrió directamente, a su sitio lógico) | Petición | ✅ |
| 32 | Texturas de la marca (inspiradas en las telas de los asientos del metro de Londres) en el sistema de diseño, para decidir después dónde usarlas | Petición | ✅ |
| 33 | Texturas en uso: portada de la introducción (Trazo) y franja sobre la portada del sistema de diseño (Trazo). Compartir una parada: botón junto a «Guardar» que genera una imagen 1080 × 1350 con la textura Cruces y el próximo autobús, y la manda con el menú de compartir del móvil (o copia el texto y el enlace) | Petición | ✅ |
| 34 | Pulido: cabecera de parada en dos filas (número / líneas) con Compartir y Guardar a la derecha; créditos del mapa en un círculo de cristal bajo el botón de ubicación; insignias con contraste 4,5:1 (rojo de 4 y B1, verde de 1); introducción con botones fijos abajo; escritorio con pestaña activa en azul suave | Revisión | ✅ |
| 35 | Escritorio con el lenguaje del móvil: panel de cristal flotante sobre el mapa, pestañas en cápsula, buscador en pastilla | Revisión | ✅ |
| 36 | Avisos reales del servicio (`api/cms/news`): página de avisos, banda en la ficha de la línea y en sus paradas mientras están vigentes, fila en el estado de la red | Análisis F1 | ✅ |
| 37 | Carga más rápida: precompresión brotli/gzip al publicar (`scripts/precompress.mjs`), precarga de líneas y paradas, mapa diferido | Análisis A4 | ✅ |
| 38 | En el autobús: paradas siguientes con hora aproximada y «Avísame al llegar» (banda de viaje, vibración, sonido, notificación, pantalla encendida) | Análisis F2 y F3 | ✅ |
| 39 | «Avísame cuando falten 3 / 5 / 10 min» desde la ficha de la parada | Análisis F4 | ✅ |
| 40 | Pagar y recargar (`/pagar/`): formas de pago y puntos de recarga de `api/tscs/recharge-points` | Análisis F5 y F9 | ✅ |
| 41 | Paradas vistas hace poco en el buscador | Análisis F6 | ✅ |
| 42 | Llevar las favoritas a otro móvil con un enlace | Análisis F7 | ✅ |
| 43 | Llegadas anunciadas al lector de pantalla | Análisis F8 | ✅ |
| 44 | «A qué hora llego»: trayectos directos guardados, llegada estimada, vuelta por las paradas de enfrente (`src/lib/journey.ts`, `/trayecto/`) | Petición | ✅ |
| 45 | «Escuchar»: llegadas en voz alta con Web Speech API, solo al tocar (`src/components/speak.tsx`) | Petición | ✅ |
| 46 | Buscar por lugares y ordenar las coincidencias por relevancia. Aplicado con 34 sitios claros (`places.ts`); los dudosos esperan a la revisión (54) y falta validarlo con personas | [U18](../USABILITY.md#u18) | ⏳ |
| 47 | Distinguir el sentido de las paradas con nombre repetido: cada línea con su destino. Aplicado; falta validarlo con personas | [U19](../USABILITY.md#u19) | ⏳ |
| 48 | Mejorar la lectura de datos secundarios sobre el mapa | [U20](../USABILITY.md#u20) | ⬜ |
| 49 | Corregir la errata «Pradoviejoo» de los datos del servicio | [U21](../USABILITY.md#u21) | ✅ |
| 50 | Que un fallo del mapa no tumbe la app: sin WebGL2 se veía el error del navegador en todas las pantallas. Comprobación de WebGL2 y barrera de errores alrededor del mapa (`app-shell.tsx`) | Revisión externa 16 dic | ✅ |
| 51 | Aclarar el orden, la unidad y el origen de las llegadas: «luego 20 min» debajo de la primera y reloj en las horas. Aplicado; falta validarlo con personas | [U22](../USABILITY.md#u22) | ⏳ |
| 52 | Guardar una favorita en un toque y separar la personalización: franja con «Personalizar» y «Deshacer», también al quitarla en su ficha o en Favoritas. Aplicado; falta validarlo con personas | [U23](../USABILITY.md#u23) | ⏳ |
| 53 | Acortar la primera visita y contextualizar la ayuda | [U24](../USABILITY.md#u24) | ⬜ |
| 54 | [Fase de revisión de sitios y paradas](#fase-de-revisión-sitios-y-paradas): resolver las dudas antes de añadir los sitios dudosos a la búsqueda (46) | [U18](../USABILITY.md#u18) | ⬜ |
| 55 | Pantallas bajas y móviles plegables: la primera llegada a la vista con 700 px de alto o menos (a 320 px de ancho se tapa mientras dura el aviso de parada guardada), y cambio de disposición sin recargar al abrir o cerrar. Aplicado; falta probarlo en un teléfono real y con personas | Simulador de iPhone Duo, 28 dic | ⏳ |

### Fase de revisión: sitios y paradas

La 46 ya funciona con 34 sitios (`src/lib/places.ts`). Antes de añadir los dudosos hay que cerrar qué paradas les corresponden. Universidad (R7) y Villamediana (R10) están aplicadas con la propuesta provisional. El borrador cruza sitios de OpenStreetMap con las 254 paradas del servicio (18 dic 2026), con distancias en línea recta. La fase termina cuando todas las dudas tienen respuesta y Carlos da por buena la lista.

| # | Duda | Propuesta mientras tanto | Estado |
| --- | --- | --- | --- |
| R1 | Valvanera: las paradas Clínica Valvanera (14, 109) no están junto al hospital Viamed Valvanera, que el mapa sitúa en Puente Madre. ¿Se trasladó o existen los dos? | Puente Madre-Hospital (161, 497) | ⬜ |
| R2 | Hospital San Millán (34, 128): ¿sigue habiendo un hospital o solo queda el nombre? | Dejarlas como están | ⬜ |
| R3 | Correos: el mapa solo da dos oficinas. ¿Cuál es la principal y falta alguna? | Hospital San Millán (34, 128) y Pepe Blanco (64, 160) | ⬜ |
| R4 | El Arco, Madre de Dios y La Estrella dan nombre a líneas, pero no a paradas. ¿Cuáles usa la gente? | Sin propuesta | ⬜ |
| R5 | Lobete: ¿el barrio o el centro deportivo y cívico? Están en sitios distintos | Barrio: Eliseo Pinedo (599, 189). Centro: Rectorado (156, 159) | ⬜ |
| R6 | Las Gaunas: ¿el estadio, el polideportivo o el barrio? | Estadio: Las Gaunas (218, 222). Polideportivo: Cosme García (221) y Club Deportivo (227) | ⬜ |
| R7 | Universidad: siete paradas en tres zonas. ¿Cuáles van primero? | Rectorado (91, 92) y después Magisterio (90, 55) | ⬜ |
| R8 | Riojaforum: ¿la parada más cercana, con una línea, o la que tiene más líneas, a unos 400 m? | Paseo del Prior (97, 57) y después Palacio de Congresos (212, 58) | ⬜ |
| R9 | Calle Laurel, mercado y catedral: Plaza de Abastos (809) es la más cercana, pero solo para la 10 y en un sentido. ¿Va primero? | Primero la 809 y después las de Gran Vía o Portales | ⬜ |
| R10 | Villamediana: la parada 86, del mismo nombre, está en el centro de Logroño. ¿Se quita de esa búsqueda o se deja al final? | Doña Ermesinda (597) y Centro de Salud (858) primero; la 86 al final | ⬜ |
| R11 | Vara de Rey: la calle tiene muchas paradas y hoy salen dos. ¿Cuáles se enseñan? | Banco España, Monumento al labrador, Pérez Galdós, Huesca y Vara de Rey | ⬜ |
| R12 | Sitios lejanos: Los Manzanos (410 m) y Las Cañas (780 m de Candado, 799). ¿Se incluyen, diciendo la distancia? | Los Manzanos sí, Las Cañas no | ⬜ |
| R13 | ¿Qué sitios nombra la usuaria de referencia que no están en la lista, y con qué palabras? | Preguntárselo sin enseñarle la lista | ⬜ |

Más adelante:

- **Versión de escritorio**: aparcada hasta cerrar el móvil. Funciona hoy, pero heredará el lenguaje visual nuevo (barra lateral, ficha flotante, atajos de teclado).
- **Notificaciones con la app cerrada** («avísame cuando falten 5 minutos»): necesitan un pequeño servidor aparte; GitLab Pages no puede enviarlas.
- **Avisos del servicio**: no hay fuente legible; la página lo dice en vez de inventar.
- Inglés.


<a id="revision-movil"></a>
### Revisión móvil del 18 de diciembre de 2026

Prueba de la app publicada en navegador a 390 × 844 px. Los tiempos son ejemplos de esa sesión. Quedan por validar el uso en un teléfono físico y la ubicación real en Logroño. Las propuestas son hipótesis de diseño. Las tareas 46, 47, 51 y 52 están aplicadas, a falta de validarlas con personas; las otras dos siguen pendientes.

El orden siguiente indica la prioridad de esta revisión. Los números de la tabla son identificadores estables. El esfuerzo es una estimación inicial. Mantener el mapa, las cuatro pestañas, los colores de línea, el estado de la red, «¿Me da tiempo?», «Escuchar» y la recuperación de búsquedas al volver.

#### 1. Buscar por lugares y ordenar las coincidencias por relevancia

Tarea 46 · [U18](../USABILITY.md#u18) · Impacto muy alto · Esfuerzo medio

**Observación.** «Espolón», «Gran Vía» y «Universidad» no devolvieron paradas. «Hospital» dio nueve resultados, con dos de Puente Madre-Hospital en cabeza. Quien conoce el destino puede desconocer el nombre del poste.

**Propuesta.** Preparar un listado local de lugares, variantes y paradas verificadas. Distinguir las coincidencias por lugar de los nombres oficiales. Priorizar el nombre exacto y el comienzo del nombre frente a coincidencias interiores.

**Prueba de aceptación.** Probar los tres lugares con y sin tilde. Cada uno debe devolver paradas pertinentes y explicar su relación con el lugar. Con «Hospital», mostrar los hospitales antes de Puente Madre-Hospital. Comprobar también el número 133, la línea 10 y una búsqueda inexistente con salida al mapa o a paradas cercanas.

#### 2. Distinguir el sentido de las paradas con nombre repetido

Tarea 47 · [U19](../USABILITY.md#u19) · Impacto muy alto · Esfuerzo bajo

**Observación.** Hospital San Pedro 133 y 35 muestran las líneas 3 y 10. Para saber en qué acera esperar hubo que abrir ambas fichas.

**Propuesta.** Mostrar solo en los resultados homónimos una referencia breve por línea y destino. Probar también referencias físicas si están verificadas. Evitar repetir «Hacia» en todas las filas.

**Prueba de aceptación.** Desde «Hospital», elegir sin abrir fichas la 133 para ir en la 10 a Manuel de Falla y la 35 para ir a Artesanos. Contrastar la 3 con Casa de las Ciencias y Centro de Salud respectivamente. Leer el sentido con lector de pantalla y conservar la consulta al volver atrás.

#### 3. Aclarar el orden, la unidad y el origen de las llegadas

Tarea 51 · [U22](../USABILITY.md#u22) · Impacto alto · Esfuerzo bajo

**Observación.** En la parada 35 se veían «9 min» y «20», o «10 min» y «28». En la 133 aparecían «ya» y «10:05». La leyenda puede quedar fuera del panel a media altura.

**Propuesta.** Probar «Próximo» y «Después» como cabeceras compartidas. Repetir «min» en las duraciones y distinguir las horas programadas con una indicación accesible independiente del color. Mantener el verde para las estimaciones en directo.

**Prueba de aceptación.** Con datos de prueba, distinguir dos duraciones, una llegada inmediata seguida de una hora programada y una única salida por horario. Comprobar que se entiende cuál llega primero y cuál está localizado sin ampliar el panel. Si falta el segundo dato, evitar que parezca un cero.

#### 4. Guardar una favorita en un toque y separar la personalización

Tarea 52 · [U23](../USABILITY.md#u23) · Impacto alto · Esfuerzo bajo

**Observación.** Al guardar la 133 apareció «Guardada» junto a un formulario con «Guardar» y «Cancelar». Al cancelar, la parada seguía en Favoritas.

**Propuesta.** Confirmar el guardado con «Parada guardada» y ofrecer «Personalizar» y «Deshacer». Mantener accesibles el nombre, las líneas y la apertura al iniciar desde la edición.

**Prueba de aceptación.** Guardar sin abrir un formulario y comprobar que la parada persiste al recargar. Deshacer una nueva alta y comprobar que desaparece. Cancelar una edición debe conservar la favorita y sus ajustes previos. Verificar que la confirmación se anuncia con lector de pantalla.

#### 5. Acortar la primera visita y contextualizar la ayuda

Tarea 53 · [U24](../USABILITY.md#u24) · Impacto medio · Esfuerzo bajo

**Observación.** El primer paso de tres ocupaba casi toda la pantalla y dejaba poco mapa visible antes de consultar una parada.

**Propuesta.** Probar una bienvenida breve con «Buscar una parada» y «Ver paradas cercanas». Explicar minutos y horas al consultar las primeras llegadas. Conservar una forma de omitir y recuperar la ayuda.

**Prueba de aceptación.** En una primera visita, poder empezar a buscar o pedir paradas cercanas sin recorrer el tutorial ni desplazarse. Si se rechaza la ubicación, mantener disponible la búsqueda manual. Al volver, respetar la ayuda omitida.

#### 6. Mejorar la lectura de datos secundarios sobre el mapa

Tarea 48 · [U20](../USABILITY.md#u20) · Impacto medio · Esfuerzo bajo

**Observación.** Los números de parada, las segundas llegadas, la leyenda de fiabilidad y la actualización tienen poco peso visual. En la búsqueda se transparentan los trazados de colores.

**Propuesta.** Ajustar tamaño, peso y contraste por elemento. Probar un fondo más opaco en los resultados. El mínimo general de 13 px se revirtió el 18 de diciembre.

**Prueba de aceptación.** Comparar las mismas vistas sobre zonas con muchas y pocas líneas. Revisar contraste de texto pequeño (objetivo 4,5:1), ampliación de texto al 200 %, destinos largos y ausencia de solapamientos. Mantener visibles las cuatro pestañas a tamaño normal.

Antes de cerrar cada tarea, registrar el dispositivo, el resultado y el enlace al cambio en el [registro de usabilidad](../USABILITY.md#registro). Como prueba conjunta, medir si una persona puede identificar en diez segundos la parada, el sentido y cuánto falta en una consulta habitual. Es un objetivo por validar.
