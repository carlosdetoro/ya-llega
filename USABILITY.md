# Ya llega · Evaluación de usabilidad

12 de noviembre de 2026 · versión móvil · enlazada a la [hoja de ruta de las notas técnicas](docs/NOTAS-TECNICAS.md#hoja-de-ruta).

## Cómo se ha hecho

| Método | Alcance |
| --- | --- |
| Revisión heurística (Nielsen, más las tareas propias de una app de transporte) | Abrir la app, saber cuándo llega mi autobús, consultar una parada, seguir un autobús, ver una línea, guardar una favorita, usar la ubicación |
| Auditoría automática de accesibilidad (axe-core, WCAG 2.1 AA) | Mapa, parada, línea, Líneas, Paradas, Sobre la app, Ruta |
| Auditoría de objetivos táctiles (mínimo 44 × 44 px) | Las mismas 7 pantallas, a 390 × 844 |
| Prueba de toque en paradas | 9 toques a 6, 14 y 20 px de la parada, con zoom 13,5, 14,5 y 15,5 |
| Datos de campo anteriores | Precisión de posiciones y llegadas (ver docs/NOTAS-TECNICAS.md) |

No hay pruebas con usuarios reales todavía: es lo siguiente que conviene hacer (ver [U17](#u17)).

## Resumen

Las cifras siguientes corresponden al 12 de noviembre. La [revisión móvil del 18 de diciembre](docs/NOTAS-TECNICAS.md#revision-movil) recoge las prioridades y pruebas actualizadas.

La app es **honesta y rápida**: distingue bien lo que va en directo de lo que es horario, abre al instante con la red guardada y no inventa datos. Los problemas están en **lo que se toca** (paradas y autobuses pequeños en el mapa), en **una pestaña que lleva a una función que no existe** (Ruta) y en **detalles de lectura** (destinos cortados, «≈» en casi todo).

| Gravedad | Hallazgos | Arreglados hoy | En hoja de ruta |
| --- | --- | --- | --- |
| Alta | 3 | 2 | 1 |
| Media | 9 | 4 | 5 |
| Baja | 5 | 2 | 3 |

Lo arreglado hoy va en el mismo commit que este informe.

---

## Hallazgos

Gravedad: **Alta** impide o confunde una tarea principal · **Media** la entorpece · **Baja** pulido.

| ID | Gravedad | Dónde | Problema | Qué se hace | Estado |
| --- | --- | --- | --- | --- | --- |
| <a id="u1"></a>U1 | Alta | Mapa | Las paradas eran puntos de 4–9 px: había que hacer mucho zoom o acertar al píxel | El toque busca la parada más cercana en un radio de 22 px (un dedo). Las paradas aparecen desde el zoom 13. Prueba: 9 de 9 toques fallados por hasta 20 px abren la parada | ✅ Arreglado |
| <a id="u2"></a>U2 | Alta | Pestaña Ruta | La pestaña más destacada (círculo aparte) lleva a «Todavía no disponible». Promete algo que no hay | Sustituida por «Favoritas»: paradas guardadas con sus llegadas (la más cercana primero) y líneas con su estado | ✅ Arreglado |
| <a id="u3"></a>U3 | Alta | Inicio, primera vez | Sin favoritas, el inicio solo ofrecía un botón y la leyenda de líneas | La app abre con las llegadas de la parada más cercana (hoja de ruta 2) | ✅ Arreglado |
| <a id="u4"></a>U4 | Media | Mapa | Los autobuses eran objetivos de 27 × 24 px | Zona táctil invisible de 44 × 44 px alrededor de cada cápsula | ✅ Arreglado |
| <a id="u5"></a>U5 | Media | Mapa | En cabeceras y paradas concurridas los autobuses se solapan y no se puede elegir uno | Agrupar los solapados en un contador que se abre al tocarlo | Descartado |
| <a id="u6"></a>U6 | Media | Fichas | Dos formas de salir con resultado distinto: «‹» arriba vuelve atrás; la X de la hoja vuelve al mapa | Todas las hojas tienen X (también la de explorar, que se oculta) y se quita la flecha «‹» | ✅ Arreglado |
| <a id="u7"></a>U7 | Media | Ubicación | El botón de ubicación del mapa y «¿Me da tiempo?» pedían la ubicación por separado | El botón del mapa activa también «¿Me da tiempo?» y la parada más cercana | ✅ Arreglado |
| <a id="u8"></a>U8 | Media | Mapa | Con los trazados más finos, las líneas claras (2 amarilla, 11) casi desaparecían sobre el fondo | Borde oscuro suave solo en las líneas claras | ✅ Arreglado |
| <a id="u9"></a>U9 | Media | Llegadas | El destino se corta cuando hay chip de minutos («Palacio de Con…») | Destino en dos líneas | ✅ Arreglado |
| <a id="u10"></a>U10 | Media | Buscador | Solo encuentra paradas por nombre o número y líneas por código; no calles ni sitios («Gran Vía», «hospital») | Buscar calles y lugares y mostrar las paradas cercanas | Descartado |
| <a id="u11"></a>U11 | Media | Insignias | B1 y 4 (rojo oficial `#FD0200`) dan 4,1:1 con texto oscuro; con blanco, 4,0:1. Ningún texto llega a 4,5:1 | En el mapa, el rojo oficial; en las insignias, un tono un punto más oscuro (#EE0200) con cifras blancas, que llega a 4,5:1. La 1 pasa igual a #228704 con cifras blancas | ✅ Arreglado |
| <a id="u12"></a>U12 | Media | Cristal | Con el cristal más transparente, la lectura sobre un mapa cargado al sol no está comprobada | Probar en el iPhone en exterior; si falla, subir el velo de la hoja (no el de los controles) | [Hoja de ruta 12](docs/NOTAS-TECNICAS.md#hoja-de-ruta) |
| <a id="u13"></a>U13 | Baja | Llegadas | Casi todas las estimaciones llevan «≈» (la API las marca como poco precisas): el símbolo pierde significado | Medido: la API lo marca en el 100 % de las estimaciones en directo. Se deja de mostrar | ✅ Arreglado |
| <a id="u14"></a>U14 | Baja | Llegadas | La leyenda «Minutos en directo; horas…» se repite debajo de cada parada | Solo en la ficha de parada | ✅ Arreglado |
| <a id="u15"></a>U15 | Baja | Varios | Objetivos pequeños: selector Próximos/Líneas (34 px), «¿Me da tiempo?» (36 px), autobuses en la ficha de línea (26 px) | Todos a 44 px | ✅ Arreglado |
| <a id="u16"></a>U16 | Baja | Favoritas | La estrella solo está arriba en las fichas; guardar no se descubre fácil | Favoritas con nombre y sentido (hecho); queda un aviso tras consultar la misma parada varias veces | Parcial: hoja de ruta 4 ✅ |
| <a id="u17"></a>U17 | Baja | Proceso | Sin pruebas con personas | 5 personas de Logroño, 3 tareas: «¿cuándo llega tu autobús?», «guarda tu parada», «¿te da tiempo?» | [Hoja de ruta 12](docs/NOTAS-TECNICAS.md#hoja-de-ruta) |
| <a id="u18"></a>U18 | Alta | Buscar | Los sitios conocidos no se encuentran: «Gran Vía», «Universidad» o «Espolón» dan «Ninguna parada se llama…»; las paradas tienen nombres de calles o personas | Sinónimos de los sitios más conocidos apuntando a sus paradas; «Ver el mapa» cuando no hay resultado. Aplicado con 34 sitios claros, falta validarlo con personas | [Hoja de ruta 46](docs/NOTAS-TECNICAS.md#hoja-de-ruta) |
| <a id="u19"></a>U19 | Alta | Buscar | 86 de los 147 nombres de parada se repiten («Ayuntamiento» ×4, «Club Deportivo» ×5) y los resultados no dicen hacia dónde van los autobuses de cada una | Línea y destino solo en resultados homónimos. Aplicado, falta validarlo con personas | [Hoja de ruta 47](docs/NOTAS-TECNICAS.md#hoja-de-ruta) |
| <a id="u20"></a>U20 | Media | Lectura | Textos por debajo de 13 px en elementos que se leen siempre: pestañas (11 px), insignias de línea en listas (11–12 px), «min» (12 px); 25 textos de menos de 13 px en la ficha de parada | Ajustar de forma selectiva números de parada, segundas llegadas, leyenda, actualización y opacidad del panel | [Hoja de ruta 48](docs/NOTAS-TECNICAS.md#hoja-de-ruta) |
| <a id="u21"></a>U21 | Baja | Datos | Errata del servicio a la vista: «Palacio de Congresos – Pradoviejoo» | Corregida al leer los datos | [Hoja de ruta 49](docs/NOTAS-TECNICAS.md#hoja-de-ruta) |
| <a id="u22"></a>U22 | Alta | Llegadas | Segundas llegadas sin unidad y horas junto a «ya» | «luego 20 min» debajo de la primera llegada, «min» siempre y reloj en las horas según horario. Aplicado, falta validarlo con personas | [Hoja de ruta 51](docs/NOTAS-TECNICAS.md#revision-movil) |
| <a id="u23"></a>U23 | Alta | Favoritas | «Cancelar» deja guardada la parada | Guardar en un toque, con «Personalizar» y «Deshacer» en una franja; lo mismo al quitarla. Aplicado, falta validarlo con personas | [Hoja de ruta 52](docs/NOTAS-TECNICAS.md#revision-movil) |
| <a id="u24"></a>U24 | Media | Introducción | La bienvenida ocupa casi toda la pantalla | Acortar la primera visita y contextualizar la ayuda | [Hoja de ruta 53](docs/NOTAS-TECNICAS.md#revision-movil) |

![Pestaña Ruta sin función (U2) y destino cortado en las llegadas (U9)](docs/usability/ruta-y-parada.jpg)

---

## Lo que funciona bien

- **Confianza en los datos.** Directo, horario y sin actualizar se distinguen por forma, texto y color. Nunca se muestra una posición inventada.
- **Rapidez.** La red se guarda en el dispositivo: el mapa aparece al instante en la segunda visita.
- **Tareas principales en un toque.** La parada favorita o la más cercana, con sus llegadas, en la pantalla de inicio.
- **Accesibilidad básica.** axe-core no encuentra fallos salvo el contraste de la insignia roja (U11). Botones con nombre, objetivos de 44 px en la interfaz, foco visible, respeto a «reducir movimiento» y «reducir transparencia».
- **Hoja con reglas claras.** Explorar se reduce; las fichas se cierran.

## Accesibilidad: resultado de axe-core

| Pantalla | Fallos |
| --- | --- |
| Mapa, Línea, Líneas, Sobre la app, Ruta | 0 |
| Parada, Paradas | 1: contraste de la insignia B1 (U11) |

El mapa no es navegable con lector de pantalla, pero todo lo que muestra está también en listas (Líneas, Paradas, llegadas).

## Registro

| Fecha | Cambio |
| --- | --- |
| 12 nov 2026 | Primera evaluación. Arreglados U1, U3, U4, U7, U8 y U15. |
| 12 nov 2026 | Arreglado U2: la pestaña «Ruta» pasa a ser «Favoritas». |
| 12 nov 2026 | Arreglados U9, U13 y U14. U6 en parte: todas las hojas se pueden cerrar. |
| 12 nov 2026 | Arreglado U6: fuera la flecha «‹»; se sale con la X. |
| 13 nov 2026 | Arreglado U11: insignias con contraste 4,5:1. Cabecera de parada ordenada, créditos del mapa junto al botón de ubicación y botones de la introducción siempre visibles. |
| 18 dic 2026 | Revisión móvil en navegador. Ampliados U18–U20 y añadidos U22–U24. Pendientes de implementación y validación. |
| 18 dic 2026 | U22 aplicado: segunda llegada debajo («luego 20 min») y reloj en las horas según horario. Comprobado en Chrome con tamaño de móvil (390 y 320 px), no en un teléfono. Pendiente de validar con personas. |
| 18 dic 2026 | U18 y U19 aplicados y U21 corregido: búsqueda por 34 sitios conocidos y destino de cada línea en las paradas de nombre repetido, en Inicio, Paradas y Nuevo trayecto. Probado en Chrome con tamaño de móvil (390 y 320 px): «Hospital», «Espolón» con y sin tilde, «Gran Vía», «Universidad», 133, 10 y búsquedas sin resultado. Pendiente de probar en un teléfono, con lector de pantalla y con personas. |
| 18 dic 2026 | U23 aplicado: guardar una parada en un toque, con «Personalizar» y «Deshacer», y la misma franja al quitarla en su ficha o en Favoritas. Comprobado en Chrome con tamaño de móvil (390 y 320 px): la parada sigue al recargar, «Deshacer» recupera nombre, líneas y puesto en la lista, y «Cancelar» no cambia nada. Pendiente de probar en un teléfono, con lector de pantalla y con personas. |
