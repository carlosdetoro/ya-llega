# Logroño Bus · Sistema de diseño

Documento vivo. Cada vez que cambie un token, un componente o una regla, se actualiza aquí y se apunta en el registro de cambios del final. La fuente de verdad es el código: `src/app/globals.css` (tokens y materiales) y `src/components/` (componentes). Si este documento y el código no coinciden, manda el código y hay que corregir el documento.

Prioridad actual: móvil. El escritorio funciona pero aún no tiene este lenguaje (ver README, «Pendiente»).

---

## 1. Principios

1. **El mapa manda.** Todo flota sobre él en cristal: buscador, estado, hoja y pestañas. Nada tapa el mapa entero.
2. **Honestidad con los datos.** Directo, horario, sin actualizar y no disponible se distinguen siempre por forma y por texto, no solo por color. Nunca se finge una posición.
3. **La marca habla en los momentos grandes.** Títulos, minutos y logotipo llevan la voz de Trazo. El texto corrido es la letra del sistema y no compite.
4. **Un gesto, una idea.** La hoja de explorar se reduce pero no se cierra. Las fichas (parada, línea, autobús) se cierran y vuelven al mapa, como en Apple Maps.

---

## 2. Marca: Trazo

La virgulilla de la ñ dibujada como un recorrido, con un autobús (el punto lima) en la punta.

| Pieza | Dónde | Componente |
| --- | --- | --- |
| Símbolo | Botón «Sobre la app», cargando | `TrazoMark`, `TrazoLoader` |
| Icono de app | Pantalla de inicio, favicon, cabecera de «Sobre la app» | `AppIcon`, `src/app/icon.svg`, `apple-icon.png`, `public/icon-*.png` |
| Logotipo | «logroño» en minúsculas, Geist, con la virgulilla como trazo; «bus» en gris | `Wordmark` |

Geometría del trazo (rejilla de 100 × 100): `M20 56 C 30 36, 44 36, 50 50 S 70 64, 80 44`, punto en (80, 44). Está en `TRAZO` dentro de `src/components/brand.tsx`.

Reglas:
- El icono va siempre sobre azul ruta con el trazo en blanco. El símbolo suelto, sobre claro, va en azul con el punto lima y borde oscuro.
- Los PNG de icono son cuadrados a sangre (iOS y Android redondean). El SVG lleva radio 23.
- El trazo cabe en la zona segura de iconos adaptables (80 % central).
- El nombre accesible del logotipo es «logroño»; las letras dibujadas se ocultan a lectores de pantalla.
- Lo que no se hace: estirar el trazo, cambiarle el color al punto, poner el logotipo en mayúsculas.

---

## 3. Color

### Marca e interfaz

| Token | Valor | Uso |
| --- | --- | --- |
| `--accent` | `#2E47E8` azul ruta | Selección, pestaña activa, enlaces, parada seleccionada en el mapa, anillo del autobús seleccionado, favorito |
| `--accent-soft` | `#E4E8FF` bruma | Fondos suaves del acento |
| `--live` | `#C7F34A` lima | Lo que va en directo: chip de minutos, punto de «En directo». **Nunca como color de texto**; siempre con tinta encima |
| `--ink` | `#1C2023` | Texto principal |
| `--ink-2` | `#4A5056` | Texto secundario |
| `--ink-3` | `#63696F` | Texto terciario, etiquetas (4,8:1 sobre papel) |
| `--paper` | `#EEF0EC` | Fondo |
| `--paper-raised` | `#F8F9F6` | Fondo elevado (escritorio) |
| `--surface` | `#FFFFFF` | Superficies opacas |
| `--rule`, `--rule-strong` | `#D6D9D3`, `#B9BDB6` | Separadores |
| `--amber`, `--amber-soft` | `#8A5A00`, `#F6ECD6` | Sin actualizar, avisos, cancelaciones, modo demo |
| `--focus` | `#1F5FBF` | Anillo de foco |

### Colores de línea

Vienen del operador y no se tocan en los rellenos. El color del texto sobre cada línea se calcula para que se lea (`src/lib/colour.ts`). Las líneas búho se distinguen por forma (cápsula y anillo oscuro), no solo por color.

---

## 4. Tipografía

| Papel | Familia | Notas |
| --- | --- | --- |
| Marca y titulares | Geist (`--font-brand`, `@fontsource-variable/geist`) | Utilidad `brand-title`: peso 650, tracking −0,045 em |
| Interfaz | San Francisco en Apple, Roboto en Android y el resto (`--font-sans`) | SF no se descarga; Roboto solo donde falta |

Escala en uso (móvil):

| Elemento | Tamaño | Estilo |
| --- | --- | --- |
| Título de ficha (parada) | 30 px | `brand-title`, interlínea 1,05 |
| Título de pantalla (Líneas, Paradas) | 28 px | `brand-title` |
| Título de ficha (línea) | 24 px | `brand-title`, interlínea 1,1 |
| Parada favorita en el mapa | 22 px | `brand-title` |
| Minutos en el chip | 20 px | `brand-title` |
| Título de sección | 17 px | `brand-title` |
| Buscador | 17 px | Nunca menos de 16 px (iOS hace zoom) |
| Texto de fila | 15–17 px | Sistema, medio |
| Secundario | 13–14 px | Sistema |
| Leyendas y tiempos pequeños | 12 px | Sistema |

Cifras tabulares (`tnum`) en todos los tiempos, minutos y contadores.

---

## 5. Material: cristal

Inspirado en Liquid Glass de iOS 26. Dos grosores:

| Utilidad | Para | Velo | Desenfoque |
| --- | --- | --- | --- |
| `glass` | Controles sobre el mapa (buscador, botones redondos, estado, pestañas) | `--glass-tint` | `--glass-blur` |
| `glass-strong` | La hoja, que lleva texto | `--glass-tint-regular` | `--glass-blur-regular` |

Capas, de arriba abajo: reflejo (`--glass-sheen`), velo, borde iluminado (`--glass-rim`) y sombras (`--glass-shadow`). Filtro común `--glass-filter` (saturación y brillo).

Estilos para probar (se eligen con `?glass=` en la dirección y el dispositivo los recuerda):

| Estilo | Carácter |
| --- | --- |
| `cristal` | Por defecto |
| `transparente` | Casi sin velo; halo blanco en el texto para que se lea |
| `lente` | Centro claro, bordes más luminosos |
| `iris` | Velo frío y borde irisado |

Accesibilidad: sin `backdrop-filter` o con «reducir transparencia», el cristal pasa a ser casi opaco.

---

## 6. Forma y espacio

| Token | Valor | Uso |
| --- | --- | --- |
| `--radius-s` | 6 px | Pequeños |
| `--radius-m` | 16 px | Avisos, vacíos |
| `--radius-l` | 20 px | |
| `.list-card` | 22 px | Grupos de filas dentro de la hoja |
| Hoja | 34 px | Separada 10 px de los bordes |
| Botones redondos, buscador, pestañas | cápsula | 50 px de alto |
| Insignia de línea | 0,5 em | Búho: cápsula |

Objetivos táctiles de 44 px o más. Márgenes seguros del notch con `env(safe-area-inset-*)`.

---

## 7. Componentes

| Componente | Archivo | Notas |
| --- | --- | --- |
| Barra superior | `app-shell.tsx` (`TopBar`) | Explorar: Trazo (abre «Sobre la app»), buscador, ubicación. Ficha: volver y favorito |
| Estado en directo | `app-shell.tsx` (`LiveChip`) | Punto lima con borde de tinta; late una vez por actualización, nunca en bucle |
| Hoja inferior | `bottom-sheet.tsx` | Tres alturas: asomada 148 px, media, completa. Arrastrar, tocar o flechas. Con `onClose` muestra la X y se cierra al bajarla del todo |
| Barra de pestañas | `app-shell.tsx` (`TabBar`) | Cápsula Mapa / Líneas / Paradas y «Ruta» en círculo aparte. Activa: blanco y texto en azul ruta |
| Insignia de línea | `ui.tsx` (`LineBadge`) | Color oficial |
| Chip de estado | `ui.tsx` (`StatusPill`) | Directo: lima con tinta. Horario: anillo. Sin actualizar: guion ámbar |
| Llegadas | `arrivals.tsx` | La primera de cada línea en grande: en directo, chip lima con minutos (`live-chip`); según horario, hora en gris. Las siguientes, discretas. «≈» marca lo aproximado |
| Ficha de autobús | `vehicle-panel.tsx` | Próxima parada con minutos en `brand-title` |
| Cargando | `brand.tsx` (`TrazoLoader`) | El trazo se dibuja y aparece el autobús. Estático con movimiento reducido |
| Marcador de autobús | `globals.css` (`.bus-marker`) | Cápsula del color de la línea con borde de cristal; búho con anillo oscuro; seleccionado con anillo azul ruta |

### Hoja: cuándo se cierra y cuándo no

| Contenido | ¿Se cierra? | Al cerrar |
| --- | --- | --- |
| Mapa, Líneas, Paradas (explorar) | No, solo se reduce | |
| Parada, línea | Sí: X o deslizar hacia abajo | Vuelve al mapa |
| Autobús | Sí: X o deslizar hacia abajo | Vuelve a lo que había debajo |

---

## 8. Estados de los datos

| Estado | Forma | Texto | Color |
| --- | --- | --- | --- |
| En directo | Punto relleno | «En directo» | Lima con tinta |
| Según horario | Anillo | «Programado» / hora | Gris |
| Sin actualizar (> 2 min) | Guion | «Sin actualizar» | Ámbar |
| No disponible | | «No disponible» | Gris claro |
| Demo | Etiqueta «DEMO» | Banda superior | Ámbar |

---

## 9. Voz

- Español, frases cortas, tuteo.
- Decir lo que se sabe y lo que no: «Sin autobuses en los próximos 90 minutos», no «No hay datos».
- Minutos con «min»; «ya» cuando llega.
- Sin rayas largas para unir frases.

---

## 10. Registro de cambios

| Fecha | Cambio |
| --- | --- |
| 12 nov 2026 | Marca Trazo: icono, logotipo, azul ruta y lima. Geist en titulares y minutos. Chip lima para minutos en directo. Cargador Trazo. Radios más suaves (tarjetas 22 px, insignias 0,5 em). Las fichas se cierran; la hoja de explorar solo se reduce. Estilos de cristal para probar. Página «Sobre la app». Tinta terciaria oscurecida a `#63696F` para cumplir 4,5:1 sobre papel. |
| 12 nov 2026 | Ruta de diseño A «Cristal»: todo flota sobre el mapa en cristal, hoja separada de los bordes, pestañas en cápsula. San Francisco en Apple, Roboto en el resto. |
