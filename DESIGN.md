# Ya llega · Sistema de diseño

![Marca Trazo: icono, símbolo y logotipo](docs/design/brand.png)

Versión visual en la propia app: **/sistema/** (enlazada desde «Sobre la app»), hecha con los tokens y componentes reales, en claro y oscuro.

Documento vivo. Cuando cambie un token, un componente o una regla, se actualiza aquí y se apunta en el [registro de cambios](#registro-de-cambios). La fuente de verdad es el código: `src/app/globals.css` (tokens y materiales) y `src/components/` (componentes). Las imágenes viven en `docs/design/` y se regeneran a partir de la app.

**Prioridad actual: móvil.** El escritorio funciona, pero aún no tiene este lenguaje.

---

## Principios

| | |
| --- | --- |
| **El mapa manda** | Todo flota sobre él en cristal. Nada lo tapa entero. |
| **Honestidad con los datos** | Directo, horario y sin actualizar se distinguen por forma, texto y color. Nunca se finge una posición. |
| **La marca habla en los momentos grandes** | Titulares, minutos y logotipo en Geist. El texto corrido, en la letra del sistema. |
| **Un solo momento azul** | El tinte azul se reserva para seguir un autobús. Si todo es azul, nada destaca. |
| **Un gesto, una idea** | Todo se cierra: las fichas vuelven al mapa; explorar se oculta y vuelve tocando una pestaña. |

---

## Pantallas

![Mapa, parada, línea, autobús y Sobre la app](docs/design/screens.jpg)

---

## Marca: Trazo

La virgulilla de la ñ dibujada como un recorrido, con el autobús (el punto lima) en la punta.

| Pieza | Uso | Componente |
| --- | --- | --- |
| Icono | Pantalla de inicio, favicon, «Sobre la app» | `AppIcon` · `src/app/icon.svg` · `apple-icon.png` · `public/icon-*.png` |
| Símbolo | Botón «Sobre la app», carga | `TrazoMark` · `TrazoLoader` |
| Logotipo | «logroño» en Geist, minúsculas; «bus» en gris | `Wordmark` |

Geometría (rejilla 100 × 100): `M20 56 C 30 36, 44 36, 50 50 S 70 64, 80 44`, punto en (80, 44). Constante `TRAZO` en `src/components/brand.tsx`.

- ✅ Icono: trazo blanco sobre azul ruta. Símbolo sobre claro: azul, punto lima con borde de tinta.
- ✅ PNG de icono cuadrados a sangre (el sistema redondea); el trazo cabe en la zona segura del 80 %.
- ✅ El nombre accesible del logotipo es «logroño».
- ❌ Estirar el trazo, cambiar el color del punto, logotipo en mayúsculas.

---

## Color

![Paleta de marca, interfaz y líneas](docs/design/colors.png)

| Token | Valor | Uso |
| --- | --- | --- |
| `--accent` | `#2E47E8` | Selección, pestaña activa, enlaces, favorito, tinte del panel del autobús |
| `--accent-soft` | `#E4E8FF` | Fondos suaves del acento |
| `--live` | `#C7F34A` | Lo que va en directo. **Nunca como texto**; siempre con tinta encima (`--on-live`) |
| `--ink` · `--ink-2` · `--ink-3` | `#1C2023` · `#4A5056` · `#63696F` | Texto: principal, secundario, etiquetas (4,8:1 sobre papel) |
| `--paper` · `--paper-raised` · `--surface` | `#EEF0EC` · `#F8F9F6` · `#FFFFFF` | Fondos |
| `--rule` · `--rule-strong` | `#D6D9D3` · `#B9BDB6` | Separadores |
| `--amber` · `--amber-soft` | `#8A5A00` · `#F6ECD6` | Sin actualizar, avisos, demo |
| `--on-live` · `--on-ink` | `#1C2023` · `#FFFFFF` | Texto fijo sobre lima y sobre botones de tinta |

### Modo oscuro

Sigue el ajuste del móvil (`prefers-color-scheme`), también en directo. Misma estructura: papel `#0F1216`, superficie `#1B2127`, tinta `#EEF1F4` / `#B9C1C9` / `#959DA6`, azul ruta más claro `#8C9BFF` (con texto oscuro encima: `--on-accent`), lima igual. El cristal pasa a velo oscuro con borde tenue, los realces «blancos» (pestaña activa, selectores) son una superficie elevada oscura, y el mapa usa la misma base recoloreada en casi negro.

Los colores de línea vienen del operador y no se tocan en los rellenos (`src/lib/colour.ts` calcula el texto que se lee encima).

---

## Tipografía

![Geist para marca y titulares, SF y Roboto para la interfaz](docs/design/type.png)

| Papel | Familia | Cómo |
| --- | --- | --- |
| Marca, titulares, minutos | Geist | `brand-title`: 650, tracking −0,02 em |
| Interfaz | San Francisco (Apple) · Roboto (resto) | `--font-sans`; SF no se descarga |

Cifras tabulares (`tnum`) en tiempos y contadores. El buscador nunca baja de 16 px (iOS hace zoom).

---

## Cristal

![Los cuatro estilos de cristal](docs/design/glass.jpg)

| Utilidad | Para | Velo · desenfoque |
| --- | --- | --- |
| `glass` | Controles sobre el mapa | `--glass-tint` · `--glass-blur` |
| `glass-strong` | La hoja, que lleva texto | `--glass-tint-regular` · `--glass-blur-regular` |
| `.sheet[data-tone="brand"]` | El panel del autobús | Cristal claro con un lavado azul del 7 al 16 % y borde azulado; texto en tinta |

Capas: reflejo (`--glass-sheen`), velo, borde iluminado (`--glass-rim`), sombras (`--glass-shadow`).

Para probar en el móvil: `?glass=cristal` · `transparente` · `lente` · `iris`. El dispositivo lo recuerda. Sin `backdrop-filter` o con «reducir transparencia», el cristal pasa a ser casi opaco.

### El panel del autobús

Al tocar un autobús, la hoja toma un tinte azul ruta muy suave, con el borde iluminado en azul y el mapa visible a través. El texto sigue en tinta, como en cualquier otro panel; el botón «Ver línea» va en azul ruta. Es el único panel tintado, para que seguir un autobús se sienta distinto de explorar.

---

## Mapa

El mapa base se calma para que las líneas manden (`refineBaseMap` en `map-view.tsx`): suelo papel `#EEF0EC`, calles blancas, agua `#CDD8E1`, parques `#E2E8DE`, nombres en español («Río Ebro») y sin escudos de carretera.

| Elemento | Estilo |
| --- | --- |
| Trazado de línea | Color oficial, 1 px (zoom 11) a 3,2 px (zoom 16), opacidad 85 %; borde papel fino para separar cruces; las líneas claras (2, 11) llevan borde oscuro suave |
| Búho | Discontinuo 2,2 · 1,8 |
| Línea seleccionada | Hasta 5,5 px; el resto al 10 % |
| Parada | Punto blanco con borde de tinta al 70 %, desde zoom 13. Se abre con un toque a menos de 22 px (la más cercana) |
| Parada seleccionada | Anillo azul ruta de 3,5 px |
| Límites | El mapa no sale del área de la red más ~1 km, ni se aleja más allá de verla entera |

---

## Componentes

![Llegadas, estados, cerrar, carga y pestañas](docs/design/components.jpg)

| Componente | Archivo | Regla |
| --- | --- | --- |
| Barra superior | `app-shell.tsx` · `TopBar` | Explorar: Trazo, buscador, ubicación. Ficha: solo favorito (se sale con la X de la hoja) |
| Estado en directo | `app-shell.tsx` · `LiveChip` | Punto lima con borde; late una vez por actualización |
| Hoja | `bottom-sheet.tsx` | 3 alturas: 148 px, media, completa. Con `onClose`: X y cerrar deslizando |
| Pestañas | `app-shell.tsx` · `TabBar` | Una sola cápsula: Mapa, Líneas, Paradas, Favoritas, alineada con los bordes de la hoja (10 px). Activa: blanco y azul ruta; la estrella se rellena |
| Llegadas | `arrivals.tsx` | Primera de cada línea grande: directo en chip lima (`live-chip`), horario en gris con un reloj delante. La segunda, debajo, en 13 px: «luego 20 min» o «luego» con reloj y hora. Los minutos llevan siempre «min». Destino hasta en dos líneas. Sin «≈» (la API lo marca en todo); leyenda solo en la ficha de parada. Con ubicación: tiempo andando arriba y consejo por línea («Sal ya» en azul, «Vas justo» en ámbar). Último autobús en ámbar seminegrita («Último: 22:53»), antes que el consejo; «Ya no pasan hoy» con insignias debajo |
| Insignia de línea | `ui.tsx` · `LineBadge` | Radio 0,5 em; búho en cápsula con anillo |
| Estados | `ui.tsx` · `StatusPill` | Directo, programado, sin actualizar, no disponible |
| Autobús | `vehicle-panel.tsx` | Panel con tinte azul; próxima parada con minutos en Geist; «Ver línea» en azul ruta |
| Franja de favorita | `favourite-notice.tsx` | Bajo la cabecera de la parada, al guardar («Parada guardada», con «Personalizar» y «Deshacer») o al quitar («Parada quitada», con «Deshacer»). Fondo bruma, texto de 14 px, acciones de 44 px de alto; a 320 px las acciones bajan a una segunda línea. En la pestaña Favoritas ocupa el hueco de la parada quitada y dice su nombre («Has quitado Casa»). Sin límite de tiempo: se va al salir de la pantalla |
| Editor de favorita | `favourite-editor.tsx` | Se abre con «Personalizar» (recién guardada) o «Editar». Nombre con sugerencias (Casa, Trabajo…) y líneas y sentidos como filas marcables de 44 px; elegidas en bruma con borde azul ruta |
| Carga | `brand.tsx` · `TrazoLoader` | El trazo se dibuja; estático con movimiento reducido |
| Marcador | `globals.css` · `.bus-marker` | Cápsula del color de la línea; seleccionado con anillo azul; zona táctil de 44 px |

### La hoja: reducir o cerrar

| Contenido | Comportamiento | Al cerrar |
| --- | --- | --- |
| Mapa, Líneas, Paradas, Favoritas | X o deslizar abajo: se oculta | Tocar cualquier pestaña (también la actual) |
| Parada, línea | X o deslizar abajo | Vuelve al mapa |
| Autobús (tinte azul) | X o deslizar abajo | Vuelve a lo de debajo |

---

## Forma y espacio

| Elemento | Radio |
| --- | --- |
| Hoja | 34 px, a 10 px de los bordes y 14 px por encima de las pestañas |
| Tarjetas (`.list-card`) | 22 px |
| Avisos (`--radius-m`) | 16 px |
| Insignia de línea | 0,5 em |
| Botones, buscador, pestañas, chips | Cápsula |

Objetivos táctiles de 44 px o más. Márgenes seguros con `env(safe-area-inset-*)`.

---

## Voz

- Español, frases cortas, tuteo.
- Decir lo que se sabe y lo que no: «Sin autobuses en los próximos 90 minutos».
- «ya» cuando llega; minutos con «min».
- Sin rayas largas para unir frases.

---

## Registro de cambios

| Fecha | Cambio |
| --- | --- |
| 1 ene 2027 | Pantallas bajas: variante `short:` (`max-height: 700px`) en `globals.css`. Ficha de parada: nombre a 26 px, número y botones en una fila y las líneas debajo; panel a media altura al 58 % (46 % en el resto). Guardada: «Favorita · Editar» a la izquierda de los botones, y número y líneas debajo. Introducción: portada de 26 px (antes 60), sin icono por paso, barra de botones opaca. Panel ancho: los enlaces del pie pasan al final del contenido. En todos los tamaños, la introducción ya no desplaza el panel y su X se ve entera. |
| 18 dic 2026 | Favoritas: guardar una parada ya no abre el editor ni sube el panel; sale una franja de una línea con «Personalizar» y «Deshacer». La misma franja, al quitarla en su ficha o en Favoritas, permite recuperarla con su nombre y sus líneas. El resultado se anuncia al lector de pantalla y el foco vuelve a la estrella al deshacer. |
| 18 dic 2026 | Búsqueda: encabezado de 14 px sobre las paradas de cada sitio («Cerca del Espolón»), con la distancia a la derecha. Paradas de nombre repetido: una fila por destino con sus insignias (11 px) y el destino en 13 px; las demás siguen con las insignias seguidas. Sin resultados: «Ver el mapa» y «Ver las paradas cerca de mí». Igual en Inicio, Paradas y Nuevo trayecto. |
| 18 dic 2026 | Llegadas: la segunda pasa de la derecha a debajo de la primera («luego 20 min», 13 px, alineada a la derecha); reloj de trazo delante de las horas según horario y de su leyenda, también en la introducción y en `/sistema/`; margen vertical de la fila de 10 a 4 px para que la lista no crezca. Texto completo para lector de pantalla («Después: 20 minutos, estimado en directo»). |
| 30 nov 2026 | Texto de la sección Texturas del sistema actualizado: decía «todavía sin uso en la app» y ya se usan en la portada de la introducción, la imagen para compartir y la portada del sistema. |
| 10 dic 2026 | Tarjeta de trayecto: misma tarjeta de lista que las paradas; antetítulo «Trayecto» (o «Trayecto · vuelta»), nombre en titular; primera fila con «Llegas hacia las 20:00» en 19 px seminegra y la salida en cápsula lima; dos filas secundarias en 14 px; flechas de vuelta en azul ruta arriba a la derecha (44 px). Botón «Escuchar» en cápsula azul suave con icono de altavoz; mientras habla, azul lleno con «Parar». Página «Nuevo trayecto» con campos «Desde» y «Hasta» en tarjeta, sugerencias (favoritas y cercanas) antes de escribir, y las líneas directas como insignias. |
| 30 nov 2026 | Logotipo revisado a tres tamaños con cuatro ajustes de peso y espaciado; se confirma Geist 600 a −0,055 em, sin abrir la doble «l». |
| 28 nov 2026 | Nombre «Ya llega»: el logotipo pasa a «ya llega» en Geist seminegra, minúscula, −0,055 em; desaparece el «bus» gris. Icono, símbolo y cargador sin cambios (ñ-recorrido). |
| 27 nov 2026 | Banda de espera («Llega en 8 min · te aviso a 5 min») con el mismo material que la de viaje y apilada debajo (8 px); lima «Sal ya» al llegar el momento. Fila de llegada desplegable en la ficha de la parada: toda la fila es el botón (`aria-expanded`), abre tres cápsulas de 44 px en azul suave (3 / 5 / 10 min); campana pequeña en azul ruta delante del destino cuando hay aviso. «Vistas hace poco» con icono de reloj en gris y «Borrar» en gris. Fila de enlace «Pagar y recargar» (tarjeta de lista con flecha), reutilizada en tres pantallas. |
| 23 nov 2026 | Banda de viaje bajo la barra superior (móvil) o junto al panel (escritorio): cristal fuerte mientras se viaja; lima con texto oscuro y titular Geist cuando tu parada es la siguiente (`role="alert"`); ámbar si se pierde la señal. Campana de 44 px en cada parada siguiente de la ficha del autobús, rellena en azul ruta cuando está activa. |
| 18 nov 2026 | Escritorio: panel lateral en `glass-strong`, flotante (16 px de los bordes, radio 28 px) sobre el mapa a pantalla completa; pestañas en cápsula (`bg-ink/5`, activa en azul suave); buscador en pastilla con foco azul ruta; tarjeta del autobús desplazada a la derecha del panel; encuadre del mapa con margen izquierdo del ancho del panel. |
| 13 nov 2026 | Texturas aplicadas solo en momentos de marca: portada de la introducción (Trazo, 84 px), franja sobre la portada de `/sistema/` (Trazo) e imagen para compartir (Cruces, tarjeta blanca al 94 % con insignia, titular en Geist 600 y firma). Probadas y descartadas: aviso de «sin autobuses» y banda de Ajustes. Regla: una textura por pantalla como mucho y nunca detrás de información que haya que leer rápido. |
| 13 nov 2026 | Texturas (`src/components/textures.tsx`, sección «Texturas» en `/sistema/`), inspiradas en el sistema de telas de los asientos del metro de Londres: Cruce de líneas, Trazo (virgulilla a 1,5×, filas alternas desplazadas), Cruces, Rombos y Cápsulas. Patrones SVG sobre rejilla con huecos iguales y sin cortes en las juntas. Aprobadas, todavía sin uso en la app. |
| 13 nov 2026 | Ajustes (`/ajustes/`) tras el botón del logo: tema en control segmentado, modos daltónicos como lista de opciones con muestras de su paleta. Tema forzado con `html[data-theme]` (los tokens oscuros se aplican con la preferencia del sistema salvo `data-theme="light"`, o siempre con `data-theme="dark"`), aplicado antes del primer pintado. Modos con `html[data-cvd="deutan|protan|tritan"]`; las líneas se recolorean una vez en la red. Favorita: pastilla «Guardar / Guardada» junto al título. |
| 13 nov 2026 | Paradas del mapa más grandes (3 → 8 px de radio según zoom, borde 1,4–2,4 px) y parada seleccionada a juego. Paso 4 de la introducción: instalar, con los pasos numerados en azul ruta. |
| 13 nov 2026 | Horario de hoy plegado en una fila (`details`) con primera y última salida y número de salidas. Aviso de instalación como tarjeta de lista con X, solo fuera de la app instalada. La leyenda de la parada cita el acierto medido. |
| 13 nov 2026 | Estado de la red (`/red/`): cuatro cifras en tarjetas (directo, líneas con autobuses, retraso típico, sin actualizar), líneas con autobuses por sentido y aviso ámbar si debería haber uno en marcha y no se localiza, y «¿Acierta la app?» con la última medición. El chip «En directo» lleva una flecha y abre esta página. La pestaña activa abre y cierra el panel. |
| 13 nov 2026 | Modo daltónicos: patrón de trazo por línea (10 patrones), líneas ×1,6 y número sobre el recorrido; insignias con contorno de 2 px. Introducción de tres pasos la primera vez. Los paneles cerrados ya no dejan píldora: se reabren desde cualquier pestaña. |
| 13 nov 2026 | Introducción de tres pasos la primera vez (ubicación con su motivo). Al cerrar el panel de explorar queda solo el mapa, sin botón: lo reabre cualquier pestaña. |
| 13 nov 2026 | Página del sistema de diseño en la app (`/sistema/`): portada con la marca Trazo, principios, marca, color en vivo, tipografía, cristal, componentes y estados. |
| 12 nov 2026 | Sin conexión: aviso ámbar sólido (no cristal, para que se vea) en todas las pantallas con icono de wifi tachado; mensajes de error que dicen que el móvil no está conectado. |
| 12 nov 2026 | Modo oscuro completo: tokens, cristal, tarjetas, panel del autobús, mapa base y capas propias; cambia en directo con el ajuste del móvil. Tokens `--on-accent`, `--on-amber`, `--halo`, `--marker-ring`. |
| 12 nov 2026 | Buscador: al enfocarlo, la hoja muestra una vista de búsqueda (pista, favoritas y líneas) en vez de la página de debajo. Sin autobuses: «Otras formas de ir» con dos centralitas de taxi y Google Maps. |
| 12 nov 2026 | Primer autobús del día siguiente en paradas y líneas terminadas. Mapa limitado al área de la red (más ~1 km) y sin alejarse más allá de verla entera. |
| 12 nov 2026 | Cristal más transparente: velo 6 % y 14 %, desenfoque 8 y 14 px, reflejo más suave, tarjetas al 26 %, halo blanco suave en el texto de la hoja. Titulares a −0,02 em (antes −0,045, demasiado apretados). |
| 12 nov 2026 | Barra de pestañas unificada en una cápsula. Hueco fijo de 14 px entre hoja y pestañas (en CSS, no medido). |
| 12 nov 2026 | Fichas sin flecha «‹» en el móvil: una sola salida, la X. |
| 12 nov 2026 | Todas las hojas se cierran (explorar se oculta, con «Mostrar panel»). Llegadas sin «≈», destino en dos líneas, leyenda solo en la parada. |
| 12 nov 2026 | «Favoritas» con texto bajo la estrella, como el resto de pestañas. Controles del mapa en español. |
| 12 nov 2026 | Atajos del icono con iconos propios (azul ruta, glifo blanco; 96 px en `public/shortcuts/`). Interruptor «Abrir la app en esta parada» en el editor de favorita. |
| 12 nov 2026 | Favoritas con nombre y sentido: editor al guardar, chip «★ Casa · Editar» en la parada, títulos con nombre y filtro de líneas en Inicio y Favoritas. |
| 12 nov 2026 | Pestaña «Favoritas» en el círculo que ocupaba «Ruta». |
| 12 nov 2026 | Aviso del último autobús en las llegadas y nota «Ya no pasan hoy». |
| 12 nov 2026 | Usabilidad ([informe](USABILITY.md)): paradas que se abren con un toque cercano, zona táctil de 44 px en autobuses y controles, borde oscuro en líneas claras. Inicio con la parada más cercana. Lámina de color con los colores reales de las líneas. |
| 12 nov 2026 | Mapa más fino: base más sobria (papel, calles blancas, agua y parques suaves, nombres en español, sin escudos) y trazados más finos. «¿Me da tiempo?» en las llegadas: tiempo andando y «Sal en N min», «Sal ya», «Vas justo», «No llegas». |
| 12 nov 2026 | Panel del autobús: de azul sólido a cristal claro con tinte azul sutil; texto en tinta, «Ver línea» en azul ruta. Cristal por defecto más transparente (velo 10 % y 26 %, desenfoque 10 y 18 px). |
| 12 nov 2026 | Panel azul para el autobús seleccionado (`data-tone="brand"`), con tokens `--on-live` y `--on-ink`. Documento con imágenes en `docs/design/`. |
| 12 nov 2026 | Marca Trazo: icono, logotipo, azul ruta y lima. Geist en titulares y minutos. Chip lima para minutos en directo. Cargador Trazo. Radios más suaves. Las fichas se cierran; explorar solo se reduce. Estilos de cristal para probar. Página «Sobre la app». Tinta 3 a `#63696F` (4,8:1). |
| 12 nov 2026 | Ruta de diseño A «Cristal»: todo flota sobre el mapa, hoja separada de los bordes, pestañas en cápsula. San Francisco en Apple, Roboto en el resto. |
