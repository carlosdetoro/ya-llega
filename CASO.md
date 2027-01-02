# Ya llega · Caso de estudio

Documento interno y vivo. Recoge qué es la app, por qué existe, cómo se ha hecho, cada decisión con su motivo y las pruebas que la respaldan. Es la base para el caso de estudio del portfolio.

**Cómo se mantiene:** cada decisión nueva (de producto, diseño, datos o técnica) se añade al [registro de decisiones](#17-registro-de-decisiones) con fecha, motivo y alternativas, y se actualiza la sección correspondiente si cambia algo de fondo. Las cifras salen de las mediciones de las notas técnicas (docs/NOTAS-TECNICAS.md), del informe de usabilidad y del estudio de daltonismo; si estos cambian, se actualizan aquí.

Se lee también dentro de la app, en `/caso/` (fuera de buscadores).

---

## Índice

1. [Resumen](#1-resumen)
2. [Contexto y problema](#2-contexto-y-problema)
3. [Objetivos y principios](#3-objetivos-y-principios)
4. [Rol, alcance y herramientas](#4-rol-alcance-y-herramientas)
5. [Los datos: fuente, pruebas y reglas de confianza](#5-los-datos-fuente-pruebas-y-reglas-de-confianza)
6. [Arquitectura](#6-arquitectura)
7. [Producto: funcionalidades y por qué](#7-producto-funcionalidades-y-por-qué)
8. [Interfaz y navegación](#8-interfaz-y-navegación)
9. [Marca: Trazo](#9-marca-trazo)
10. [Sistema de diseño y texturas](#10-sistema-de-diseño-y-texturas)
11. [Usabilidad](#11-usabilidad)
12. [Accesibilidad y daltonismo](#12-accesibilidad-y-daltonismo)
13. [¿Acierta la app? Medición de precisión](#13-acierta-la-app-medición-de-precisión)
14. [Privacidad y ética de datos](#14-privacidad-y-ética-de-datos)
15. [Ideas descartadas y por qué](#15-ideas-descartadas-y-por-qué)
16. [Resultados, aprendizajes y próximos pasos](#16-resultados-aprendizajes-y-próximos-pasos)
17. [Registro de decisiones](#17-registro-de-decisiones)

---

## 1. Resumen

Ya llega (antes «Logroño Bus») es una app web móvil, instalable y sin servidor, para saber dónde están los autobuses urbanos de Logroño y cuándo llegan a cada parada. Su rasgo distintivo es la honestidad con los datos: separa con claridad lo que se ve en directo de lo que viene del horario, descarta datos falsos que envía el servicio municipal, completa lo que este omite y corrige los tiempos con lo que se ha medido sobre el terreno.

Proyecto personal de Carlos de Toro (diseño de producto, marca, UX, investigación con datos y desarrollo), desde noviembre de 2026. Última revisión del caso: 19 de diciembre de 2026.

![Mapa en directo](public/caso/mapa.jpg)

## 2. Contexto y problema

**Cómo nació.** El proyecto empezó por mi madre. Coge el autobús en Logroño y la web oficial del Ayuntamiento la sacaba de quicio: lenta en el móvil, difícil de leer y poco fiable sobre cuándo llegaba de verdad el autobús. Quería hacerle una herramienta en la que pudiera confiar: información más fiable y mejor mostrada, que se abriera en un segundo en la parada y se usara con una mano.

- Logroño tiene 13 líneas de autobús urbano (10 diurnas y 3 búhos nocturnos), unos 44 autobuses en circulación en hora punta.
- La forma habitual de consultar llegadas era la web municipal: pensada para escritorio, lenta en el móvil, poco fiable y sin distinguir un autobús localizado de una hora de horario.
- Soy de Logroño y vivo en Londres: la hice a distancia, primero para mi madre, y la pruebo en estos autobuses cuando vuelvo.
- Problema de fondo descubierto al investigar (sección 5): los datos del servicio tienen fallos sistemáticos (autobuses fantasma, llegadas omitidas, marcas de precisión que no informan) que una app tiene que tratar, no solo mostrar.

## 3. Objetivos y principios

| Objetivo | Cómo se concreta |
| --- | --- |
| Abrir y saber | Al abrir, la parada favorita o la más cercana con sus llegadas. Sin cuentas ni pasos previos. |
| No inventar | Minutos solo con un autobús localizado; si no, la hora del horario. Si algo no se sabe, se dice. |
| Hecha para el pulgar | Todo flota sobre el mapa y se alcanza abajo. Objetivos táctiles de 44 px como mínimo. |
| Accesible | Contraste AA, modo oscuro, movimiento reducido, modos para daltónicos basados en un estudio, el color nunca como única pista. |
| Ligera y privada | Sin servidor propio, sin cuentas, sin analítica. La ubicación y las favoritas no salen del móvil. |
| Con identidad | Una marca propia que se reconozca, aplicada con contención. |

Principios de interfaz (también en `DESIGN.md`): mapa primero; directo frente a horario siempre distinguible por forma, color y texto; una sola salida por panel; la marca habla en los momentos de marca, no encima de la información.

## 4. Rol, alcance y herramientas

- **Rol:** todo el proyecto: investigación de datos, producto, UX, interfaz, marca, sistema de diseño, accesibilidad, desarrollo y medición.
- **Plataforma:** web móvil instalable (PWA), con versión de escritorio que comparte el mismo lenguaje visual (panel de cristal flotante sobre el mapa).
- **Tecnología:** Next.js 16 (export estático), TypeScript, Tailwind CSS v4, MapLibre GL con teselas de OpenFreeMap (datos de OpenStreetMap), service worker propio.
- **Publicación:** GitLab Pages; integración continua de GitLab (que además ejecuta las mediciones programadas).
- **Forma de trabajo:** iteración rápida con publicación continua; capturas reales de cada cambio antes de darlo por bueno; documentación en `docs/NOTAS-TECNICAS.md` (datos y técnica), `README.md` (presentación en inglés), `DESIGN.md` (diseño), `USABILITY.md` (usabilidad) y este documento.

## 5. Los datos: fuente, pruebas y reglas de confianza

### Fuente

La API JSON que usa la web oficial `transporteurbano.logrono.es/api/` (del Ayuntamiento de Logroño). Pública, sin autenticación y con CORS abierto, lo que permite consultarla directamente desde el navegador. No está documentada ni tiene licencia publicada: antes de un lanzamiento en abierto conviene pedir permiso al Ayuntamiento.

| Dato | Frecuencia en la app |
| --- | --- |
| Posición de cada autobús (GPS) | cada 10 s |
| Llegadas a una parada | cada 15–20 s mientras se mira |
| Horario del día por línea | una vez al día |
| Líneas, paradas y recorridos | cada 6 h, guardados en el móvil |
| Avisos del servicio (`api/cms/news`, el gestor de contenidos de la web oficial) | cada 15 min |

### Pruebas sobre el terreno

- **1 nov 2026, prueba de campo siguiendo 5 autobuses:** la hora de llegada que trae la posición del propio autobús acierta entre −30 y +25 s. La lista de llegadas de la parada **omitía el autobús inminente en 4 de 5 casos** (mostraba el siguiente, a 20–30 min). Antigüedad de las posiciones: 2–6 s; distancia al recorrido: mediana 3 m, p90 11 m.
- **2 nov 2026, hora punta, 44 autobuses:** para dibujar el autobús entre lecturas se probó estimar su avance. Distancia al real en la lectura siguiente: sin estimar, mediana 34 m (p90 98 m); con avance estimado, 22 m (p90 63 m). Se probaron y descartaron velocidad suavizada, velocidad derivada de la hora de llegada y tope en la «próxima parada» del servicio (ese dato va con retraso).
- **12 nov 2026, 30 paradas:** el servicio marca `predictionInaccurate` en el 100 % de las estimaciones en directo (42 de 42). No distingue nada.

### Reglas de confianza (decisiones de datos)

- Posición con más de 2 min: «sin actualizar». Más de 30 min o línea desconocida: descartada (el servicio mantiene autobuses fantasma con meses de antigüedad).
- Llegada con autobús asignado: «en directo» (minutos). Sin autobús: «según horario» (hora).
- La marca de «estimación poco precisa» no se muestra, porque viene en todo.
- La lista de la parada se completa con los autobuses que el mapa ve acercarse (sin peticiones extra), porque omite el inminente.
- Un autobús a más de 150 m de su recorrido se marca como fuera de recorrido y no se le estima llegada.
- Corrección de horas: los campos de llegada de las posiciones vienen en hora de Logroño etiquetada como UTC; se corrigen (probado también en cambios de hora).
- Dos numeraciones: la lista de la parada nombra el autobús por número de flota («38») y las posiciones por unidad GPS («0841»). La app une por línea y hora; el medidor aprende la pareja.

## 6. Arquitectura

- **Sitio estático sin servidor:** el navegador consulta la API municipal directamente. Ventaja: coste cero, sin datos personales en ningún servidor. Riesgo asumido: si el Ayuntamiento cerrase el acceso desde otras webs, haría falta un pequeño servidor intermedio.
- **Una página por tipo de ficha** (`/parada/?id=61`, `/linea/?id=3`): una parada nueva funciona sin recompilar.
- **Service worker:** páginas con red primero; recursos de la app con caché primero; teselas del mapa con «servir y revalidar» (máx. 800); red y horarios con red primero; posiciones y llegadas **nunca** desde caché.
- **Estado en el cliente:** pequeños almacenes compartidos (ubicación, ajustes, favoritas, panel). Ajustes y favoritas en el almacenamiento del navegador.
- **Carga:** al publicar se generan versiones comprimidas de cada archivo (GitLab Pages no comprime al vuelo, pero sirve las que encuentra); líneas y paradas se piden desde la cabecera de la página, en paralelo con el código; el mapa espera a que la red esté lista y el navegador libre.
- **Tema y modo daltónicos aplicados antes del primer pintado** (script en la cabecera) para que no haya parpadeos.

## 7. Producto: funcionalidades y por qué

| Función | Qué hace | Por qué |
| --- | --- | --- |
| Mapa en directo | Cada autobús con su línea y sentido, avanzando entre lecturas | Es la pregunta principal: ¿dónde está? |
| Llegadas por parada | Minutos (en directo) u hora con un reloj (horario), agrupadas por línea; la siguiente va debajo: «luego 20 min» | Directo y horario no deben confundirse, y tiene que quedar claro cuál llega primero |
| Parada más cercana al abrir | Con ubicación, la app abre en la parada más cercana | Ahorra el paso de buscar |
| ¿Me da tiempo? | Resta el paseo hasta la parada (1,3 × línea recta a 4,5 km/h, 1 min de margen): «sal en 3 min», «sal ya», «no llegas» | Responde a la decisión real en la calle |
| Último autobús y primero de mañana | Aprende el tiempo de viaje hasta tu parada con las llegadas del día; avisa antes del último; si no hay más, dice la hora del primero | El horario municipal solo da salidas de cabecera |
| Alternativas | Sin autobuses: taxis de Logroño y enlace a Google Maps | No dejar a nadie sin salida |
| Favoritas | Se guardan en un toque; después, si se quiere, nombre propio («Casa») y filtro de líneas y sentido. Guardar o quitar una parada se puede deshacer. También líneas favoritas | Lo que de verdad se consulta cada día, sin miedo a tocar donde no es |
| Atajos del icono | Mantener pulsado el icono: favorita o parada más cercana; parada de inicio | Llegar en un toque |
| Buscador | Paradas por nombre o número, líneas por código y 34 sitios conocidos («Espolón», «Gran Vía», «Renfe») que llevan a sus paradas. Si el nombre de la parada se repite, cada línea lleva su destino | Quien sabe adónde va no suele saber cómo se llama la parada, ni cuál de las dos aceras es la suya |
| Sin conexión | Red, horarios y mapa guardados; aviso claro si no hay red | No mostrar datos viejos como actuales |
| Modo oscuro | Tema completo, mapa incluido; automático, claro u oscuro en Ajustes | Uso nocturno y preferencia |
| Avisos del servicio | Los avisos oficiales (desvíos, cambios, información); banda en la línea y sus paradas mientras están vigentes | Que un desvío no te pille en la parada |
| Estado de la red | Autobuses por línea y sentido, retraso típico, líneas que deberían tener un autobús en marcha y no lo tienen, precisión medida | Transparencia sobre el servicio y sobre la app |
| Horario de hoy | Plegado en una fila discreta en la ficha de línea | Útil, pero secundario al directo |
| Paradas siguientes del autobús | En la ficha del autobús, sus próximas paradas con hora aproximada | «¿A qué hora llego?» |
| Avísame al llegar | Campana en cada parada siguiente; banda que sigue el viaje y aviso con vibración, sonido y notificación cuando tu parada es la siguiente | Bajarse a tiempo sin conocer la zona |
| Avísame cuando falten X min | En la ficha de la parada, tocar una fila abre «Avísame cuando falten 3 / 5 / 10 min»; la app sigue a ese autobús aunque su hora se mueva y avisa una vez | Esperar en casa o en un bar sin mirar el móvil |
| Vistas hace poco | Las 5 últimas paradas abiertas, al tocar el buscador (las favoritas no se repiten); se pueden borrar | Volver a la parada de ayer sin guardarla |
| Llevar favoritas a otro móvil | Un enlace que lleva paradas, nombres, filtros y parada de inicio; al abrirlo dice qué trae y solo las añade si aceptas | Cambiar de móvil sin cuentas ni servidor |
| A qué hora llego | Trayectos guardados con nombre («Casa → Trabajo»): cuándo sale tu autobús y a qué hora llegas, con los dos siguientes; arriba en Inicio, gestión en Favoritas; flechas para la vuelta | La pregunta real de quien va a algún sitio no es «cuándo pasa», es «a qué hora llego» |
| Escuchar | Botón que lee en voz alta las llegadas de la parada o del trayecto, con la voz del móvil; solo al tocarlo | Sol de frente, manos ocupadas, vista cansada |
| Pagar y recargar | Formas de pago al subir (tarjeta bancaria, bonobús, QR de la app oficial) y los puntos de recarga de Logroño, los más cercanos primero | Visitantes y quien se queda sin viajes |
| Llegadas para lector de pantalla | En la ficha de la parada, una región que VoiceOver lee cuando cambia el próximo autobús (minutos exactos desde 5, de cinco en cinco antes) | Quien no ve la pantalla no se enteraba de que el tiempo cambiaba |
| Compartir | Imagen con el próximo autobús (textura Cruces) + texto y enlace, por el menú del sistema | Quedar con alguien, avisar |
| Introducción | Cuatro pasos la primera vez: tiempos, ubicación (pidiendo permiso con su motivo), favoritas y ajustes, instalar | Que se entienda sin manual |
| Añadir a pantalla de inicio | Explicado en la introducción; aviso suelto para quien ya la pasó | En iPhone no hay botón de instalar |
| Modos daltónicos | Tres modos con paleta propia, trazos y números | Ver sección 12 |

![Parada](public/caso/parada.jpg) ![Línea](public/caso/linea.jpg)

## 8. Interfaz y navegación

- **Ruta de diseño A, «Cristal»** (elegida entre tres exploraciones): todo flota sobre el mapa en un cristal claro; panel inferior separado de los bordes; pestañas en una cápsula.
- **Tipografía:** fuente del sistema (San Francisco en Apple, Roboto en Android) para leer; Geist para titulares y minutos, con el espaciado ajustado (−0,02 em, se corrigió tras verlo demasiado apretado).
- **Cristal más transparente** tras revisión: velo 6 % y 14 %, desenfoque 8 y 14 px, para no tapar la ciudad.
- **Panel del autobús:** se probó azul sólido de marca; se cambió a cristal claro con tinte azul sutil (más ligero, mismo vínculo con la marca).
- **Mapa más fino:** base sobria (papel, calles blancas, agua y parques suaves, nombres en español), trazados más finos, límites del mapa al área de la red (no se puede salir de Logroño).
- **Paradas:** primero puntos de 4–9 px difíciles de tocar; ahora se abre la parada más cercana en un radio de 26 px y los puntos son más grandes (3–8 px de radio según zoom, borde más grueso).
- **Paneles:** todos se cierran con la X o deslizando. Se quitó la flecha «‹» de las fichas (dos salidas con destino distinto confundían). Al cerrar, solo queda el mapa; cualquier pestaña reabre el panel. La pestaña de la pantalla en la que estás abre y cierra el panel.
- **Páginas secundarias** (Ajustes, Sobre la app, Daltonismo, Estado de la red): botón de volver redondo en la esquina superior izquierda, simétrico a la X, en la misma fila que el tirador.
- **Barra de pestañas** unificada en una cápsula con hueco fijo de 14 px respecto al panel. La pestaña «Ruta» (que llevaba a una función inexistente) pasó a ser «Favoritas».
- **Ajustes tras el botón del logo** (arriba a la izquierda), explicado en la introducción; en escritorio, botón en la barra lateral y enlace en el pie.
- **Cabecera de parada:** nombre en su propia línea; debajo, número y líneas a la izquierda y «Compartir» y «Guardar» a la derecha. La estrella suelta arriba a la derecha pasaba desapercibida.
- **Escritorio:** mismo lenguaje que el móvil. El panel lateral flota sobre el mapa en cristal, separado 16 px de los bordes y redondeado; pestañas en una cápsula; buscador en pastilla; al encuadrar una parada o línea, el mapa reserva el ancho del panel para que nada quede debajo. Antes era una columna blanca y plana pegada al borde.
- **Créditos del mapa** (obligatorios por OpenStreetMap): un círculo de cristal pequeño bajo el botón de ubicación, en vez de flotar sueltos.

![Inicio](public/caso/inicio.jpg) ![Modo oscuro](public/caso/oscuro.jpg)

## 9. Marca: Trazo

- **Proceso:** tres rutas de marca; se eligió la 2, «Trazo».
- **Idea:** la virgulilla de la ñ de Logroño es ya una línea con curvas; se convierte en un recorrido con una parada al final.
- **Color:** azul ruta `#2E47E8` (marca, acciones) y lima `#C7F34A` (lo que está en directo). La lima tiñe el chip de minutos en directo: el color de marca tiene una función.
- **Logotipo:** «ya llega» en minúscula (hasta el 28 nov, «logroño» con la virgulilla-recorrido); icono azul con el trazo blanco y la parada lima.
- **Aplicación a la interfaz:** chip lima de minutos, cargador con el trazo, azul ruta en acciones.
- **Sobre la app:** habla de la app, de mí («soy de Logroño, aunque vivo en Londres») y de dónde salen los datos; no explica la marca.

## 10. Sistema de diseño y texturas

- **Sistema de diseño en la propia app** (`/sistema/`), hecho con los componentes reales: principios, marca, color en vivo, tipografía, cristal, texturas, componentes y estados, también en modo oscuro. `DESIGN.md` lo documenta con láminas.
- **Texturas:** inspiradas en el sistema de telas de los asientos del metro de Londres (tramas pequeñas, densas y de muchos colores), con los colores de las líneas y motivos propios.
  - Iteraciones: seis propuestas → aprobadas Trazo, Cruces, Rombos y Cápsulas; descartadas Paradas y Recorridos; después Ebro, Ida y vuelta y Racimos, también descartadas. Trazo se rehízo dos veces (circulitos cortados en la junta de la tesela; luego elementos más grandes y juntos). «Cruce de líneas» se refinó a franjas iguales de 8 px con paso de 36 px.
  - Regla de uso: una textura por pantalla como mucho, solo en momentos de marca, nunca detrás de información que haya que leer deprisa.
  - Aplicadas: portada de la introducción (Trazo), imagen para compartir (Cruces), portada del sistema de diseño (Trazo). Probadas y retiradas: aviso de «sin autobuses» y banda de Ajustes.

![Introducción con textura](public/caso/introduccion.jpg) ![Imagen para compartir](public/caso/compartir.jpg)

## 11. Usabilidad

Evaluación del 12 nov 2026 (informe completo en `USABILITY.md`):

- **Métodos:** revisión heurística con tareas de transporte; auditoría automática WCAG 2.1 AA (axe-core) en 7 pantallas; auditoría de objetivos táctiles (44 × 44 px) a 390 × 844; prueba de toque en paradas (9 toques a 6, 14 y 20 px de la parada a tres niveles de zoom).
- **Hallazgos:** 17 (3 altos, 9 medios, 5 bajos). **Resueltos: 12.** Descartados a conciencia: 2 (agrupar autobuses solapados; buscar calles y lugares, que volvió en parte en diciembre). Pendientes: prueba del cristal al sol (U12) y pruebas con personas (U17).
- **Ejemplos:** paradas imposibles de acertar (resuelto con radio de toque: 9 de 9 toques fallidos por hasta 20 px abren la parada); pestaña «Ruta» sin función (pasa a Favoritas); dos salidas distintas en las fichas (una sola, la X); símbolo «≈» en el 100 % de los tiempos (quitado); contraste del rojo de la 4 y la B1 (insignia un punto más oscura, 4,5:1).

### Segunda vuelta, diciembre de 2026

Después de la evaluación de noviembre se añadieron siete hallazgos (U18 a U24) entre la evaluación del 10 de diciembre y la revisión móvil del 18. Cinco están aplicados; quedan dos: los textos pequeños (U20) y acortar la primera visita (U24).

- **Una decisión corregida.** En noviembre se descartó buscar por calles y lugares. En diciembre se vio el coste: las paradas llevan nombres de calles y personas, así que «Espolón» no daba ningún resultado, y 86 de los 147 nombres de parada se repiten. Vuelve en pequeño: 34 sitios elegidos a mano, dentro de la app, y el destino de cada línea en las paradas con el mismo nombre. Los sitios dudosos esperan a revisarse; mandar a alguien a la parada equivocada es peor que no dar resultado.
- **Cuatro cambios probados y deshechos (16 dic).** Etiquetas en cada llegada, «Hacia» bajo las paradas, texto mínimo de 13 px y Ajustes como quinta pestaña. Resolvían problemas reales, pero hacían las filas más altas y dejaban menos llegadas por pantalla. Se deshicieron y los problemas se abordaron de otra forma, uno a uno.
- **Comparar antes de aplicar.** Las llegadas, las paradas con el mismo nombre y guardar una favorita se decidieron con tres opciones cada una, montadas en la app real con los mismos datos. Se eligió la que no alargaba la lista (llegadas), la que se leía sin dudas aunque ocupara más (paradas) y la que no tapaba los autobuses (favoritas).
- **Un «Cancelar» que no cancelaba.** Al guardar una parada se abría un formulario, y cancelarlo la dejaba guardada. Ahora un toque guarda, y «Deshacer» queda a la vista hasta salir de la parada.

**Lo que falta por saber:** nada de esto se ha probado todavía con personas. La primera prueba será con mi madre.

![Buscar por un sitio](public/caso/sitios.jpg) ![Paradas con el mismo nombre](public/caso/mismo-nombre.jpg) ![Guardar una parada en un toque](public/caso/guardar.jpg)

## 12. Accesibilidad y daltonismo

- **Contraste:** todas las insignias de línea llegan a 4,5:1. Donde el color oficial no lo permitía (rojo de 4 y B1, verde de 1) la insignia usa un tono un punto más oscuro con cifras blancas; en el mapa se mantiene el oficial.
- **Movimiento y transparencia:** se respetan «reducir movimiento» y «reducir transparencia».
- **Daltonismo, estudio (13 nov 2026):**
  - Prevalencia: daltonismo rojo-verde en el 8 % de los hombres y el 0,5 % de las mujeres; deuteranomalía la más común (≈5 % de hombres); protanopia, protanomalía y deuteranopia ≈1 % cada una; tritanopía muy rara (Colour Blind Awareness).
  - Método: simulación con el modelo de Machado, Oliveira y Fernandes (2009) sobre RGB lineal y diferencia de color ΔE (CIELAB) entre cada par de líneas; umbral práctico de 20 para elementos pequeños sobre un mapa.
  - Hallazgo con los colores oficiales: deuteranopía, 1/4 (ΔE 14), 5/7 (4), B3/2 (≈20); protanopía, B3/2 y 3/9; tritanopía, 11/2 y B3/10. Mínimos: 4, 8,3 y 13,7.
  - Decisión: no depender solo del color (WCAG 1.4.1): en cualquier modo, trazo distinto por línea (10 patrones), líneas más gruesas (×1,6), número sobre el recorrido e insignias con borde.
  - Decisión: tres modos con paleta propia, buscada por cálculo para que todas las líneas queden a ΔE ≥ 20 bajo esa simulación y bajo visión común, moviendo lo mínimo cada color oficial. Resultado: mínimos de 22,5 (modo 1, deuteranopía), 22,6 (modo 2, protanopía) y 22,9 (modo 3, tritanopía). Una primera búsqueda sin tope separaba más (ΔE 27–32) pero cambiaba la identidad de líneas (la 2 dejaba de ser amarilla); se añadió el criterio de «suficiente y lo más parecido posible».
  - Explicado en la página `/daltonismo/` con las paletas normales y simuladas y un botón para probar cada modo.

![Modo daltónicos 1](public/caso/daltonismo.jpg) ![Ajustes](public/caso/ajustes.jpg)

## 13. ¿Acierta la app? Medición de precisión

- **Método** (`scripts/measure-accuracy.ts`): durante una hora, cada minuto se guarda lo que la app muestra en 30 paradas (una por línea y sentido) y, aparte, lo que da la lista municipal sola. La realidad sale del GPS de cada autobús: el paso por la parada es su punto más cercano (a menos de 50 m), interpolado entre lecturas. Error = paso real menos hora predicha, por antelación. Usa el mismo código que la app.
- **Primer intento perdido:** el entorno se reinició a los 20 minutos y el script solo guardaba al final; desde entonces guarda un resultado parcial cada 5 minutos.
- **Fallo encontrado:** casi nada cuadraba porque la lista de la parada usa número de flota y las posiciones unidad GPS; el script aprende la pareja (27 de 44 autobuses emparejados en la primera medición).
- **Primera medición (13 nov 2026, 12:34–13:34, 961 predicciones):**

| Antelación | Acierta al minuto | Error típico | Sesgo | Con corrección |
| --- | --- | --- | --- | --- |
| 0–2 min | 65 % | 35 s | +14 s | 66 % (no se corrige) |
| 2–5 min | 45 % | 1 min 09 s | +48 s | 47 % (no se corrige) |
| 5–10 min | 32 % | 1 min 34 s | +1 min 13 s | 48 % |
| 10–20 min | 16 % | 2 min 54 s | +2 min 16 s | 29 % |

- **Hallazgo:** los autobuses llegan más tarde de lo anunciado, y más cuanto más lejos están.
- **Decisión:** corregir los minutos en directo solo donde la corrección mejora el acierto al menos 5 puntos, con 30 muestras o más y sesgo de 30 s o más. Hoy: a partir de 5 minutos vista. La leyenda de la parada dice «suele fallar ±1 min». El dato de «cobertura» se retiró de la página porque con autobuses sin emparejar no era fiable.
- **Mediciones programadas:** el despliegue de GitLab mide 30 minutos en cada ejecución programada (8:00, 14:00 y 19:00, de lunes a sábado), suma el resultado a las anteriores y deja de medir a las 8 tandas. Se descartó medir para siempre (no tiene sentido y gasta minutos de CI). **Estado a 19 dic 2026:** todavía no se ha sumado ninguna tanda; la app publicada usa solo la medición del 13 de noviembre. Falta crear el horario en GitLab.
- **Webcams (descartado):** se planteó verificar con webcams públicas; hay pocas, casi ninguna enfoca calles con autobuses, se actualizan cada varios minutos y su licencia es dudosa. El GPS propio del autobús es mejor verdad.

## 14. Privacidad y ética de datos

- Sin cuentas, sin analítica, sin servidor propio: la ubicación y las favoritas se quedan en el móvil.
- La ubicación se pide solo tras un toque y con su motivo al lado.
- Proyecto no oficial; se dice en Sobre la app, con la fuente de los datos y su frecuencia.
- Pendiente: pedir permiso al Ayuntamiento antes de un lanzamiento en abierto (la API no tiene licencia publicada).
- Repositorio preparado para hacerse público: historial con la identidad personal del autor y sin referencias a otras apps o webs de inspiración.

## 15. Ideas descartadas y por qué

| Idea | Motivo |
| --- | --- |
| «Cuánto se retrasa» (puntualidad por línea y hora) | Se diseñó y se programó (10 dic 2026), pero para que la cifra siga siendo cierta habría que volver a medir cada pocos meses, cuando cambian horarios u obras. Carlos no quiere mediciones continuas: si hay que medir a menudo, la función no compensa. |
| Colores de línea en pastel | Se planteó y no se hizo: se perdería el vínculo con los colores reales de los autobuses; la accesibilidad se resolvió con los modos daltónicos. |
| Agrupar autobuses solapados en el mapa | Descartado por decisión de producto. |
| Buscar cualquier calle o dirección | Descartado por decisión de producto en noviembre. En diciembre volvió una versión acotada: 34 sitios conocidos, elegidos a mano (sección 11). |
| Parada agrupada por línea (exploración visual) | Explorada y descartada. |
| Suavizar colores chillones del mapa | Descartado. |
| Webcams para verificar | Ver sección 13. |
| Un único modo daltónicos | La simulación mostró que cada tipo necesita su paleta. |
| Texturas en «sin autobuses» y en Ajustes | Probadas con capturas antes/después; no aportaban. |
| Texturas Paradas, Recorridos, Ebro, Ida y vuelta, Racimos | No convencían. |
| Medir la precisión de forma permanente | Unos días bastan; luego se para sola. |
| Panel minimizado al cerrar («Mostrar panel») | Redundante: las pestañas ya dan acceso. |

## 16. Resultados, aprendizajes y próximos pasos

**Resultados**

- 13 líneas con su recorrido real; unos 44 autobuses en directo en hora punta.
- 12 de los 17 problemas de usabilidad de noviembre resueltos (2 descartados a conciencia) y 5 de los 7 añadidos en diciembre aplicados, a falta de validarlos con personas.
- 34 sitios conocidos en el buscador, y los 86 nombres de parada que se repiten se distinguen por el destino de sus líneas.
- 961 predicciones comprobadas contra el paso real; corrección activa donde mejora el acierto hasta 16 puntos.
- Separación mínima entre líneas para daltónicos: de ΔE 4 a 22,5 (modo 1).
- Cero servidores, cuentas o analítica.

**Aprendizajes**

- Los datos son material de diseño: la decisión central de la interfaz (directo frente a horario) salió de medir.
- Medir cambia lo que se muestra: el «≈» se quitó porque estaba en el 100 % de los casos; los minutos se corrigen porque se comprobó que llegaban tarde.
- La accesibilidad necesita evidencia: la simulación cambió un modo único por tres.
- La marca en su sitio: las texturas funcionan en la portada y en lo que se comparte; en listas y mapa estorbaban.
- Descartar también se revisa: buscar por sitios se descartó en noviembre y volvió en diciembre, más pequeño, cuando se vio lo que costaba no tenerlo.
- Una buena crítica no trae siempre la solución: cuatro cambios con motivos ciertos empeoraban la pantalla. Comparar opciones en la app real antes de aplicarlas evitó repetirlo.
- Probar en el dispositivo real: compartir fallaba en Safari porque el menú solo se abre dentro del toque; se arregló preparando la imagen antes.

**Próximos pasos**

- Probar con mi madre los cambios de diciembre: buscar un sitio, leer las dos llegadas, guardar una parada y quitarla.
- Con lo que se vea, acortar la primera visita (53) y ajustar los textos pequeños (48).
- Resolver las dudas sobre qué paradas corresponden a los sitios que faltan (54).
- Pruebas con 5 personas de Logroño (tres tareas: cuándo llega tu autobús, guardar tu parada, si te da tiempo).
- Probar el cristal al sol en exterior.
- Crear en GitLab el horario de las mediciones, repasarlas cuando terminen (8 tandas) y ajustar la corrección.
- Pedir permiso al Ayuntamiento antes de difundirla.

## 17. Registro de decisiones

Formato: fecha · decisión · motivo (y alternativas si las hubo). Lo más reciente, arriba.

| Fecha | Decisión | Motivo / alternativas |
| --- | --- | --- |
| 1 ene 2027 | Pantallas bajas (55): con 700 px de alto o menos, la cabecera de la parada se compacta (nombre de 30 a 26 px, líneas en una fila) y el panel a media altura sube del 46 al 58 % para que se vea al menos la primera llegada. En una parada guardada, la etiqueta «Favorita · Editar» pasa junto a los botones, y al guardar, la franja ocupa el sitio de las líneas. La introducción lleva una portada más fina y se ve más texto antes del botón; en las pantallas más bajas, los pasos largos se leen enteros deslizando un poco. En ancho, los enlaces del pie van al final de la lista. Al abrir o cerrar un móvil plegable, el mapa vuelve a encuadrar la parada y aparecen los botones de zoom sin recargar | Salió de probar la app en un simulador de iPhone Duo, pero el problema es la altura, no el pliegue: con el móvil cerrado (382 × 580 px útiles en Safari) la parada no enseñaba ningún autobús, y a 375 × 667 y 390 × 664 tampoco había ninguna llegada entera. Parecía que no venía nada. Se arregla para cualquier pantalla baja, sin versión especial para un modelo. A cambio se ve menos mapa. Falta probarlo en un teléfono real y con personas |
| 19 dic 2026 | El caso recoge la segunda vuelta de diciembre (sección 11): la búsqueda por sitios que vuelve, los cambios deshechos y las mejoras aplicadas sin validar. Se corrige el estado de las mediciones: solo hay una, la del 13 de noviembre. Captura de la parada renovada y tres capturas nuevas de diciembre, con datos en directo | El caso decía que buscar lugares estaba descartado y daba a entender que las mediciones programadas ya habían corrido. Un caso sobre no inventar datos tiene que contar también lo que falta |
| 18 dic 2026 | Quitar una parada desde la pestaña Favoritas también se puede deshacer (52): en su hueco queda «Has quitado Casa» con «Deshacer», que la devuelve a su sitio con su nombre, sus líneas y la apertura al iniciar. Solo se recupera la última que se ha quitado, y hasta salir de Favoritas | Al tocar la estrella la parada desaparecía y la siguiente ocupaba su sitio: era fácil no saber qué se había borrado. Aquí la franja dice el nombre porque hay varias paradas en la lista. A cambio, mientras está, la siguiente baja unos 70 px. Las líneas favoritas se siguen quitando sin aviso: no llevan nombre ni ajustes, basta con volver a guardarlas |
| 18 dic 2026 | Guardar una favorita en un toque (52): la parada se guarda sin abrir el formulario ni mover el panel, y debajo del botón sale una franja «Parada guardada» con «Personalizar» y «Deshacer». Al quitarla desde su ficha, la misma franja dice «Parada quitada» y «Deshacer» recupera su nombre, sus líneas, su puesto en la lista y la apertura al iniciar. La franja no tiene límite de tiempo: se va al salir de la parada | El formulario tapaba las llegadas y su «Cancelar» dejaba la parada guardada. Quitarla borraba sin avisar el nombre y las líneas elegidas. Comparadas tres opciones en la app real: (A) la elegida, una línea justo debajo de lo que se acaba de tocar; (B) aviso flotante sobre las pestañas, tapa el primer autobús; (C) tarjeta con botones grandes, empuja todas las llegadas fuera del panel a media altura. A cambio, el texto es de 14 px: si en la prueba con personas no se lee bien, los botones pasan a una segunda línea más grande |
| 18 dic 2026 | Búsqueda por sitios (46): 34 sitios conocidos que llevan a sus paradas («Espolón», «Gran Vía», «Renfe»…), con encabezado propio y la distancia en línea recta. Los dudosos esperan a la revisión (54); Universidad y Villamediana entran con la propuesta provisional de R7 y R10. La lista va dentro de la app: lo que se escribe no sale del teléfono | Quien sabe adónde va no suele saber cómo se llama el poste: «Espolón» no daba nada y «Villamediana» llevaba a una parada del centro de Logroño. Ahora van primero las paradas del pueblo y después la del mismo nombre. Se parte de los claros para no mandar a nadie a una parada equivocada |
| 18 dic 2026 | Paradas con el mismo nombre (47): en los resultados, y solo si el nombre se repite, cada línea lleva al lado su destino | 86 de los 147 nombres se repiten y para saber la acera había que abrir las dos fichas. Comparadas tres opciones en la app real: (A) la elegida, se lee línea y destino y cada parada queda separada; (B) una frase «→ Artesanos, Barrio Ballesteros y 1 más», no dice qué línea va a cada sitio y se corta a 320 px; (C) agrupadas bajo un solo nombre, más compacta pero cuesta ver dónde acaba cada parada. Se enseñan todos los destinos, aunque la lista sea más alta. Sin la palabra «Hacia», que se había descartado |
| 18 dic 2026 | Llegadas más claras (51): la segunda llegada va debajo de la primera y se lee «luego 20 min»; los minutos llevan siempre «min» y las horas según horario, un reloj. Vale para la ficha de parada, Inicio y Favoritas | «9 min» junto a «20», o «ya» junto a «20:05», se podían leer mal, y la leyenda queda fuera del panel a media altura. Comparadas tres opciones en la app real: (A) solo unidad y reloj, no dice que el segundo dato es el autobús siguiente; (B) cabeceras «Próximo» y «Después», más alta y corta los destinos en móviles de 320 px; (C) la elegida, que deja más sitio al destino y no alarga la lista (514 px frente a 516 en la parada 21, con 9 líneas). A cambio, el segundo dato pasa de 15 a 13 px. A diferencia del «luego» que se deshizo el 16 dic, no añade una línea bajo el destino. Falta validarlo con personas |
| 18 dic 2026 | Revisión móvil de la app publicada (navegador, 390 × 844 px). Pasan a la hoja de ruta seis mejoras, por este orden: buscar por lugares (46), distinguir las paradas con el mismo nombre (47), aclarar orden, unidad y origen de las llegadas (51), guardar una favorita en un toque (52), acortar la primera visita (53) y mejorar la lectura de datos secundarios (48). Cada una lleva su observación, propuesta y prueba de aceptación en las notas técnicas | Amplía U18–U20 y añade U22–U24. Las propuestas son hipótesis de diseño, pendientes de implementar y de validar en un teléfono físico. La 47 y la 48 se replantean tras deshacer los cambios del 16 dic: línea y destino solo en paradas de nombre repetido, sin «Hacia» en todas las filas, y ajustes por elemento en vez de un mínimo general de 13 px |
| 18 dic 2026 | Antes de programar la búsqueda por sitios conocidos (46) se añade a la hoja de ruta una fase de revisión (54) con 13 dudas sobre qué paradas corresponden a cada sitio | Mandar a alguien a la parada equivocada es peor que no dar resultado, y el mapa no basta para saberlo: hay nombres que engañan («Villamediana» da hoy una parada del centro de Logroño; «Centro de salud», solo la de Villamediana). Las dudas las resuelve Carlos, que conoce la ciudad |
| 16 dic 2026 | Se prueban y se deshacen cuatro cambios de interfaz: (1) llegadas con «Autobús localizado» / «Según horario» y «luego 9 min» en cada fila; (2) «Hacia …» bajo las paradas de nombre repetido; (3) texto mínimo de 13 px en toda la interfaz; (4) Ajustes como quinta pestaña. Se queda solo el arreglo del mapa: si el móvil no tiene WebGL2, aviso en su sitio y el resto de la app funciona | Venían de una revisión externa de la UI y de la evaluación del 10 dic. Vistos en 11 comparativas antes/ahora con los mismos datos, Carlos prefiere la interfaz anterior en todo: filas más altas y menos llegadas por pantalla, la tarjeta de trayecto partida en dos líneas, cinco pestañas apretadas. Los problemas de fondo siguen abiertos en la hoja de ruta (46–49) para buscarles otra forma; el arreglo del mapa no cambia nada en un móvil normal. Lección: enseñar el antes/después de la app real, no maquetas sobre una pantalla, antes de aplicar |
| 10 dic 2026 | Evaluación de usabilidad y de sesgos del proyecto. Pasan a la hoja de ruta solo los problemas comprobables sin pruebas con personas: búsqueda por sitios conocidos (U18), paradas con el mismo nombre (U19), texto de menos de 13 px (U20) y la errata «Pradoviejoo» (U21). El resto (descubrimiento de avisos, acceso a Ajustes, altura de la hoja, modo sencillo) queda pendiente de ver usar la app a la madre de Carlos | Decidido con Carlos: al roadmap solo lo que es seguro al 100 %; las hipótesis se validan antes con personas. Sesgos identificados: diseñador y evaluador son los mismos, maldición del conocimiento, diseñar para uno mismo, sesgo de añadir funciones, sesgo de portfolio, pruebas que confirman en vez de buscar fallos, anclaje en la opción recomendada |
| 10 dic 2026 | Se descarta «Cuánto se retrasa» antes de publicarla | Medirla bien pedía unas 4 semanas de tandas y repetirlas cada pocos meses para que no se quedara vieja; Carlos prefiere no tener mediciones constantes. Queda en ideas descartadas |
| 10 dic 2026 | «A qué hora llego»: trayectos guardados, **solo directos**, varios y con nombre, arriba en Inicio y en Favoritas. Hora de llegada desde el propio autobús cuando se ve en el mapa (sus paradas siguientes) o, si no, salida más el recorrido a velocidad media con el sesgo medido. Se crean en `/trayecto/` («Desde», «Hasta» solo con paradas con autobús directo, nombre) o desde la ficha de la parada | Decidido con Carlos: sin transbordos (dos estimaciones encadenadas y la espera entre ellas dejarían de ser fiables); varios trayectos con nombre en vez de uno solo que se invierte por la hora |
| 10 dic 2026 | La vuelta busca sola las paradas de enfrente: si el trayecto invertido no tiene autobús directo, prueba las paradas a menos de 300 m de origen y destino y elige la pareja con menos metros a pie, y lo dice («Subes en Portillejo (70), a 25 m») | Al probarlo, la vuelta casi siempre salía «sin autobús directo»: en Logroño el autobús de vuelta para en la acera de enfrente o en otra calle, con otro número de parada. Elegido por Carlos frente a proponer la vuelta al crear el trayecto o quitar las flechas |
| 10 dic 2026 | «Escuchar»: lee las llegadas con la voz del móvil (Web Speech API, sin servidor), **solo al tocar**, en la ficha de la parada y en cada trayecto; frases cortas («El 2 hacia Manresa, en 6 minutos»; horas «las 8 y 3»). Los trayectos viajan también en el enlace para llevar las favoritas a otro móvil | Elegido por Carlos frente a leer al abrir la app (podría sonar en un sitio en silencio). El enlace permite preparar los trayectos de otra persona y pasárselos |
| 10 dic 2026 | Revisión de toda la app: las imágenes de /caso/ no cargaban (la ruta base llegaba como referencia de cliente a una página de servidor), las tablas anchas de /caso/ no se podían desplazar con teclado, la insignia de línea usaba `aria-label` sobre un `span` (no se anuncia en todos los lectores; ahora texto oculto «Línea»), y la insignia roja de 4 y B1 quedaba justo en 4,5:1 (ahora se oscurece hasta 4,6:1 de margen) | axe vuelve a 0 fallos en las 13 páginas; sin errores en consola |
| 2 dic 2026 | Se mantiene el nombre «Ya llega» tras encontrar una app homónima en Google Play | Es de comida a domicilio, de Ecuador (Milagro), con más de 10 descargas y publicada en octubre de 2026: otro país, otra categoría y sin presencia. Pendiente solo comprobar marcas en OEPM y TMview si la app se publica en tiendas; en ese caso, ficha «Ya llega · Logroño» |
| 30 nov 2026 | README nuevo en inglés para GitHub y el portfolio: historia del proyecto, funciones, decisiones de diseño, cifras y cómo ejecutarlo, con cuatro capturas. El README técnico en español pasa a `docs/NOTAS-TECNICAS.md`. Espejo público en GitHub (`carlosdetoro/ya-llega`) desde GitLab | El README es lo primero que ve quien llega desde el portfolio; tiene que contar el porqué y el resultado, no la hoja de trabajo. GitLab sigue siendo el repositorio principal (publicación, mediciones, dirección de la app); GitHub da visibilidad sin cambiar nada de lo que funciona |
| 30 nov 2026 | El origen del proyecto queda explícito en el caso: una herramienta para mi madre, frustrada con la web oficial | Es la razón real del proyecto y explica las prioridades: fiabilidad antes que funciones, lectura clara y uso con una mano |
| 30 nov 2026 | Logotipo «ya llega»: se mantiene el ajuste original (Geist 600, −0,055 em) | Comparados cuatro ajustes a 21, 34 y 56 px junto al icono: el actual, 650 a −0,04 em, el mismo con más aire en la doble «l» y 700 a −0,035 em. Se queda el original: más compacto y coherente con los titulares de la app |
| 28 nov 2026 | Nuevo nombre: «Ya llega» (subtítulo «autobuses de Logroño, en directo»). Logotipo en minúscula en Geist; el icono y el símbolo siguen siendo la ñ-recorrido de Trazo | La app oficial del Ayuntamiento se llama «Logroño Bus» desde el 1 sep 2026. Comparadas cuatro opciones con logotipo e icono en pantalla de inicio: Ya llega con el icono de Trazo, Ya llega con icono lima propio, La Eñe y Logrobús. Elegida la primera: dice lo que responde la app, se entiende sin conocerla y conserva la marca. Descartada Logrobús por sonar casi igual que la oficial; La Eñe, por menos obvia para quien visita la ciudad |
| 27 nov 2026 | Primera calibración de «paradas siguientes» con autobuses reales (25 min a las 18:00, 230 estimaciones comparadas con el paso real): a 6–10 min vista la mediana del error es 5 s y el 65 % cae dentro de ±2 min; a menos de 6 min, en torno al 55 %. No se cambia la velocidad media de 14 km/h | El «paso real» se detecta cuando el autobús ya anuncia la parada siguiente, con hasta un minuto de retraso, así que el error a corta distancia está inflado. Las estimaciones a más de 10 min no son fiables con una sola tanda corta (solo se resuelven las de autobuses que llegaron antes de acabar). Se mantiene el «hacia» delante de la hora y queda pendiente una tanda más larga |
| 27 nov 2026 | «Avísame cuando falten 3 / 5 / 10 min»: en la ficha de la parada cada fila se abre al tocarla; banda en todas las pantallas («Llega en 8 min · te aviso a 5 min»), y al llegar el momento, banda lima «Sal ya: el 3 llega en 5 min» con vibración, sonido y notificación, una sola vez | Esperar sin mirar el móvil. La fila entera se abre (no un botón más) porque la fila ya estaba llena y la campana no cabía con 44 px. Si el primer autobús llega antes del margen elegido, se sigue al siguiente y se dice. El autobús se vuelve a encontrar en cada actualización (misma línea y sentido, la llegada más cercana a la última hora conocida): las estimaciones se mueven. Mismo límite que el viaje en iPhone: con la app abierta |
| 27 nov 2026 | «Vistas hace poco»: últimas 5 paradas al tocar el buscador, sin repetir favoritas, con «Borrar» | Volver a la parada de ayer sin guardarla. Solo en el móvil (localStorage); cinco se reconocen de un vistazo |
| 27 nov 2026 | «Llevar mis favoritas a otro móvil»: enlace con paradas, nombres, filtros y parada de inicio (JSON en base64url, unos 120 caracteres para tres favoritas). Al abrirlo: «Este enlace trae 2 paradas que aún no tienes», Añadir o Ahora no | Sin cuentas ni servidor, coherente con la privacidad de la app. Se añaden, nunca sustituyen: abrir un enlace no puede borrar lo tuyo. Se validan ids y nombres y se ignoran paradas que ya no existen. Descartado: código QR (otro paso más) |
| 27 nov 2026 | «Pagar y recargar» (`/pagar/`): tarjeta bancaria (datáfono en todas las líneas desde 2026), bonobús y QR de la app oficial; 67 puntos de recarga de Logroño de la API pública, los más cercanos primero, cada uno abre el mapa. Acceso desde Líneas, Estado de la red y el buscador | Sin precios a propósito: la API los da solo con sesión y cambian por ordenanza; se enlaza a la web oficial. La lista oficial incluye 120 puntos de toda La Rioja: se filtran los de Logroño |
| 27 nov 2026 | Llegadas para lector de pantalla: región «en vivo» discreta en la ficha de la parada | VoiceOver no anunciaba que el tiempo cambiaba. Para no hablar cada minuto: minutos exactos desde 5, redondeados a cinco antes |
| 27 nov 2026 | Hallazgo: desde el 1 sep 2026 el Ayuntamiento tiene una app oficial que también se llama «Logroño Bus» (iOS y Android: billetes con QR, recarga del bonobús, tiempos de paso) | Coincidencia de nombre a resolver antes de difundir esta app; queda anotado en próximos pasos. La página de pago remite a ella para comprar billetes y recargar |
| 23 nov 2026 | En el autobús: la ficha del autobús lista sus paradas siguientes con hora aproximada, y una campana en cada una («Avísame al llegar»). Una banda en todas las pantallas sigue el viaje («Bajas en Ferial · 3 paradas · hacia las 15:22») y, cuando tu parada es la siguiente, vibra, suena y muestra «Tu parada es la siguiente» (y una notificación si se da permiso); luego «Has llegado» | Ir en un autobús sin conocer la zona, de noche o mirando el móvil. Hora: la estimación del propio autobús para su siguiente parada más el resto del recorrido a 14 km/h con la corrección medida; para la parada de bajada, la predicción oficial de esa parada cuando coincide en línea, sentido y hora. Limitación asumida: en iPhone una web no puede avisar con la app cerrada sin un servidor, así que la pantalla se mantiene encendida durante el viaje y la banda pide dejar la app abierta. Probado con un autobús simulado de madrugada; pendiente calibrar la hora con autobuses reales |
| 19 nov 2026 | Carga más rápida: archivos precomprimidos (brotli y gzip) al publicar, líneas y paradas pedidas desde el primer momento, conexión anticipada con la API y el mapa, y el mapa cargado cuando la red está lista y el navegador libre. Primera visita en móvil modesto con 4G lento: texto de 4,3 a 2,1 s, llegadas de 6,9 a 3,5 s, mapa de 13,5 a 6,1 s | GitLab Pages no comprime al vuelo: la librería del mapa viajaba en 1,1 MB en vez de 243 KB. El mapa competía con las llegadas, que es lo que se viene a buscar |
| 19 nov 2026 | Avisos reales del servicio: la app lee los «Noticias y avisos» del Ayuntamiento, detecta las líneas y los días que nombran y muestra una banda en la ficha de la línea y en sus paradas mientras el aviso está vigente (también si es para los próximos días); página de avisos con los actuales primero; fila en el estado de la red | La página de avisos decía que no había fuente, pero la web oficial publica sus avisos en una fuente abierta. Alternativa descartada: enlazar sin más a la web oficial (no avisa en la parada, que es donde importa). El texto llega en HTML pegado de documentos: se reduce a párrafos y nunca se inserta como HTML |
| 19 nov 2026 | Tanda de arreglos del análisis: posiciones cada 10 s reales; búhos «hoy no circulan» separados de «ya no pasan»; errores del servicio en lenguaje claro con reintento automático; zonas táctiles de 44 px; 0 fallos de accesibilidad automática; fuera la página «Planificar ruta»; buscador sin resultados con pistas; etiqueta de favorita encima del nombre | Problemas A0, A1, A3 y A5–A10 del análisis del 18 nov, todos verificados con pruebas |
| 18 nov 2026 | Análisis a fondo de la app ([informe](docs/ANALISIS-2026-11-18.md)): 13 problemas (4 altos) y 9 funcionalidades nuevas propuestas | Muchos cambios desde la evaluación del 12 nov. Hallazgos clave: las posiciones se renovaban cada 20 s y no cada 10; los búhos salían como «ya no pasan» por la mañana; existe una fuente oficial de avisos sin usar |
| 18 nov 2026 | Escritorio con el lenguaje del móvil: panel de cristal flotante sobre el mapa a pantalla completa, pestañas en cápsula, buscador en pastilla; el mapa encuadra a la derecha del panel | En escritorio la barra lateral era blanca, plana y pegada al borde: parecía otra app |
| 18 nov 2026 | Next.js actualizado de 16.4.3 a 16.4.6 | La compilación se negaba a continuar por una vulnerabilidad de seguridad conocida en 16.4.3; parche dentro de la misma versión, sin cambios de comportamiento |
| 13 nov 2026 | El caso de estudio vive en `CASO.md` y se muestra en `/caso/`; cada decisión nueva se registra aquí | Documento interno, detallado y vivo para el portfolio; prima el detalle sobre la estética |
| 13 nov 2026 | Insignias con contraste 4,5:1 (rojo de 4 y B1, verde de 1 un punto más oscuros); mapa con color oficial | Ningún texto llegaba a 4,5:1 sobre el rojo oficial |
| 13 nov 2026 | Cabecera de parada en dos filas con Compartir y Guardar a la derecha; créditos del mapa bajo el botón de ubicación; botones de la introducción fijos abajo | Las insignias se partían; la «i» flotaba suelta; «Siguiente» quedaba fuera en móviles pequeños |
| 13 nov 2026 | Escritorio: ajustes en la barra lateral y en el pie; pestaña activa en azul suave | En escritorio no había forma de llegar a Ajustes |
| 13 nov 2026 | Compartir: imagen preparada de antemano; el menú se abre dentro del toque | Safari bloquea el menú si antes se espera a dibujar |
| 13 nov 2026 | Texturas aplicadas en introducción, compartir y portada del sistema; retiradas de «sin autobuses» y Ajustes | Comparadas con capturas antes/después |
| 13 nov 2026 | «Cruce de líneas»: franjas iguales de 8 px con paso de 36 px, ángulos del original | Elegida entre cuatro opciones ordenadas |
| 13 nov 2026 | Texturas inspiradas en las telas de los asientos del metro de Londres; aprobadas Trazo, Cruces, Rombos y Cápsulas | Identidad de red; descartadas el resto |
| 13 nov 2026 | Volver como botón redondo en la esquina del panel, simétrico a cerrar | El «‹ Ajustes» se montaba sobre el contenido y no alineaba con la X |
| 13 nov 2026 | «Guardar» debajo del nombre, a la derecha | El nombre en su propia línea; la estrella arriba a la derecha se perdía |
| 13 nov 2026 | Ajustes tras el botón del logo: tema automático/claro/oscuro, modos daltónicos, introducción | Un sitio claro para las preferencias; explicado en la introducción |
| 13 nov 2026 | Tres modos daltónicos con paleta por simulación (ΔE ≥ 22) y página explicativa | Un único modo no separaba las líneas para todos los tipos |
| 13 nov 2026 | «De dónde salen los datos» en Sobre la app | Transparencia sobre fuente, frecuencia y tratamiento |
| 13 nov 2026 | Mediciones programadas: 30 min, 8:00/14:00/19:00 de lunes a sábado, tope de 8 tandas | Cubrir hora punta, tarde y fin de semana sin medir para siempre |
| 13 nov 2026 | Corrección de minutos solo si mejora ≥ 5 puntos (hoy, a partir de 5 min vista); leyenda «suele fallar ±1 min» | Primera medición: los autobuses llegan tarde, más cuanto más lejos |
| 13 nov 2026 | El medidor aprende la pareja número de flota / unidad GPS | Las dos fuentes usan identificadores distintos |
| 13 nov 2026 | Medidor guarda resultados parciales cada 5 min | Se perdió una medición por un reinicio |
| 13 nov 2026 | Paradas del mapa más grandes y radio de toque de 26 px | Más visibles y fáciles de tocar |
| 13 nov 2026 | Introducción con paso de instalar; aviso suelto solo para quien ya la pasó | En iPhone no hay botón de instalar |
| 13 nov 2026 | Horario de hoy plegado en una fila discreta | Ocupaba media ficha; el directo es lo principal |
| 13 nov 2026 | Estado de la red (`/red/`) desde el chip «En directo» | Transparencia sobre el servicio y la precisión |
| 13 nov 2026 | La pestaña de la pantalla actual abre y cierra el panel | Gesto esperado |
| 13 nov 2026 | Descartadas: agrupar solapados, buscar calles, parada agrupada, suavizar colores | Decisión de producto |
| 13 nov 2026 | Historial reescrito con la identidad personal; sin referencias a otras apps ni a la herramienta de desarrollo | Preparar el repositorio para hacerlo público |
| 13 nov 2026 | Introducción la primera vez; paneles cerrados sin píldora | Entender sin manual; las pestañas ya reabren |
| 13 nov 2026 | Primer modo daltónicos: trazo por línea, ×1,6 y número | No depender solo del color |
| 12 nov 2026 | Sistema de diseño dentro de la app (`/sistema/`) | Que crezca con la app y esté siempre al día |
| 12 nov 2026 | Modo oscuro completo y funcionamiento sin conexión con aviso claro | Uso nocturno; no mostrar datos viejos como actuales |
| 12 nov 2026 | Alternativas sin autobuses (taxis, Google Maps) y primer autobús de mañana | No dejar a nadie sin salida |
| 12 nov 2026 | Mapa limitado al área de la red | No perderse fuera de Logroño |
| 12 nov 2026 | Cristal más transparente; titulares a −0,02 em | Ver la ciudad; titulares demasiado apretados |
| 12 nov 2026 | Barra de pestañas unificada; hueco de 14 px con el panel; fuera la flecha «‹» | Coherencia; una sola salida |
| 12 nov 2026 | Favoritas con nombre y sentido; atajos del icono; parada de inicio | Lo que se consulta cada día, en un toque |
| 12 nov 2026 | «Ruta» pasa a «Favoritas» | Prometía una función que no existía |
| 12 nov 2026 | Evaluación de usabilidad y arreglos (radio de toque, 44 px, destino en dos líneas, sin «≈») | Paradas imposibles de tocar; símbolo sin significado |
| 12 nov 2026 | ¿Me da tiempo?, parada más cercana, aviso del último autobús | Responder a la decisión real en la parada |
| 12 nov 2026 | Mapa más fino y sobrio | El mapa base competía con los datos |
| 12 nov 2026 | Panel del autobús en cristal con tinte azul sutil (antes azul sólido) | Más ligero, mismo vínculo con la marca |
| 12 nov 2026 | Marca «Trazo» (ruta 2 de 3) | La ñ de Logroño como recorrido |
| 12 nov 2026 | Ruta de diseño A «Cristal» (de 3) | Todo sobre el mapa, pensado para el pulgar |
| 12 nov 2026 | Publicación en GitLab Pages como sitio estático | Coste cero, sin servidor, sin datos personales |
| 2 nov 2026 | Avance estimado entre lecturas (22 m de mediana frente a 34 m) | Autobuses que se mueven con fluidez y más cerca de la realidad |
| 1 nov 2026 | Completar la lista de la parada con los autobuses que se acercan | La lista omitía el inminente en 4 de 5 casos |
| 1 nov 2026 | Minutos solo con autobús localizado; hora si es horario | Distinguir estimación de promesa |
