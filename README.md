# Ya llega

**Español** · [English](README.en.md)

**Ya llega es una app web para los autobuses urbanos de Logroño (La Rioja, España).** Te dice en directo dónde está tu autobús y cuándo llega a tu parada, y es honesta sobre lo segura que está. Se abre en el navegador de cualquier móvil, sin instalar nada.

> App **no oficial**, hecha por un particular. Para comprar billetes, recargar el bonobús o consultar avisos oficiales, usa los canales del Ayuntamiento de Logroño (ver [Canales oficiales](#canales-oficiales)).

**[Abrir la app](https://logrobus-627fc3.gitlab.io)** · funciona en cualquier móvil y se instala desde el navegador · [caso de estudio en mi portfolio](https://carlosdetoro.com) (en inglés)

[![Vídeo de Ya llega: dentro del mapa, un autobús de la línea 1 se cruza con el 10 junto al Ayuntamiento](docs/images/video.jpg)](docs/video/ya-llega.mp4)

**[Ver el vídeo](docs/video/ya-llega.mp4)** · 18 segundos, sin sonido · [versión vertical](docs/video/ya-llega-vertical.mp4) · el movimiento de los autobuses está recreado sobre las líneas reales

![Ya llega en el móvil: el mapa en directo con la parada más cercana, las llegadas de una parada y un autobús con sus siguientes paradas](docs/images/hero.jpg)

## Por qué existe

Este proyecto empezó por mi madre. Coge el autobús en Logroño y la web oficial del Ayuntamiento la sacaba de quicio: lenta en el móvil, difícil de leer y muchas veces equivocada sobre cuándo llegaba de verdad el autobús. Quería hacerle algo en lo que pudiera confiar: información más fiable, mejor mostrada, que se abriera en un segundo en la parada y se usara con una mano.

Vivo en Londres, así que la hice a distancia, primero para ella, y la pruebo en estos autobuses cada vez que vuelvo.

## Qué hace

- **Llegadas en las que puedes confiar.** Un autobús localizado aparece en minutos, en lima. Una hora sacada del horario aparece como hora, en gris. Nunca se parecen.
- **Busca por sitios.** Escribe «Espolón» o «Gran Vía» y te lleva a sus paradas. Si dos se llaman igual, ves hacia dónde va cada línea.
- **Se abre en tu parada.** La que tengas guardada o la más cercana, al instante. Sin cuentas.
- **¿Me da tiempo?** Resta lo que tardas andando y te dice que salgas ya, en 3 minutos, o que no llegas.
- **Avísame cuando falten 5 minutos.** Sigue a ese autobús y te avisa con vibración y sonido.
- **Avísame al llegar.** En el autobús, eliges tu parada y el móvil te avisa cuando es la siguiente.
- **Avisos del servicio** en las líneas y paradas afectadas, **último autobús de la noche** y **cómo pagar**, con los puntos de recarga más cercanos.
- **¿A qué hora llego?** Guardas tus trayectos («Casa → Centro») y la app te dice cuándo sale tu autobús y a qué hora llegarás. Para la vuelta busca sola la parada de enfrente.
- **Escuchar.** Un botón lee en voz alta las llegadas de la parada o del trayecto.

![La banda de viaje con autobuses reales: en camino, tu parada es la siguiente, has llegado](docs/images/trip.jpg)

## Decisiones de diseño

**Primero, los datos.** Antes de dibujar pantallas seguí autobuses y comparé lo que decía el servicio con lo que pasaba. Las listas de las paradas se dejaban fuera el autobús inminente 4 de cada 5 veces, el servicio mantenía autobuses fantasma durante meses y marcaba todas las estimaciones como «imprecisas». La app filtra los fantasmas, rellena las llegadas que faltan con los autobuses que ve acercarse e ignora una marca que no informa de nada.

**Medido, no supuesto.** Un script compara lo que muestra la app con el momento en que cada autobús pasa de verdad (961 predicciones en la primera medición). Los autobuses llegan más tarde de lo anunciado, y más cuanto más lejos están, así que la app corrige sus minutos donde se demuestra que ayuda: del 32 % al 48 % de aciertos al minuto entre 5 y 10 minutos vista.

**Accesible desde el principio.** Contraste AA, modo oscuro, movimiento reducido, zonas táctiles de 44 px, anuncios para lector de pantalla y tres modos para daltonismo. La simulación mostró que las líneas 5 y 7 se convierten en el mismo gris con deuteranopía; cada modo mantiene cada línea cerca de su color oficial y las separa todas, y además cada línea tiene su propio trazo discontinuo y su número en el mapa.

![Colores de las líneas: oficiales, los mismos vistos con deuteranopía y el modo para daltonismo](docs/images/colour-blind.jpg)

**Un mismo lenguaje en todas las pantallas.** Cristal flotando sobre el mapa, una marca que convierte la virgulilla de la ñ de Logroño en un recorrido de autobús y un sistema de diseño que vive dentro de la app, en [/sistema](https://logrobus-627fc3.gitlab.io/sistema/).

![Escritorio: el mismo panel de cristal flotante sobre un mapa a pantalla completa](docs/images/desktop.jpg)

## Cifras

| | |
| --- | --- |
| Líneas y autobuses | 13 líneas, unos 44 autobuses en hora punta, posiciones cada 10 s |
| Precisión | Hasta 16 puntos más de aciertos al minuto tras la corrección |
| Separación para daltonismo | ΔE mínima entre colores de línea de 4 a 22,5 |
| Auditoría de accesibilidad | 0 fallos de axe en móvil claro, oscuro y escritorio |
| Primera carga, 4G lento | Llegadas en 3,5 s (antes 6,9 s) |

## Con qué está hecha

Next.js (exportación estática), TypeScript, Tailwind CSS, MapLibre GL sobre OpenStreetMap, GitLab Pages y CI. Sin servidor, sin cuentas y sin analítica: el navegador lee directamente la API pública del Ayuntamiento, y tus paradas y ajustes se quedan en tu móvil.

## Arrancar

```bash
npm install
npm run dev                                 # http://localhost:3000, datos en directo
NEXT_PUBLIC_DATA_MODE=demo npm run dev      # respuestas reales grabadas, con etiqueta DEMO
npm run build                               # sitio estático en out/
```

## Documentación

- [CASO.md](CASO.md): el caso de estudio completo y el registro con fecha de cada decisión de producto, diseño, datos y técnica.
- [DESIGN.md](DESIGN.md): la especificación del sistema de diseño.
- [USABILITY.md](USABILITY.md): la evaluación de usabilidad y sus arreglos.
- [docs/NOTAS-TECNICAS.md](docs/NOTAS-TECNICAS.md): fuentes de datos, pruebas de campo, arquitectura y hoja de ruta.

## Canales oficiales

El servicio de autobús urbano es del Ayuntamiento de Logroño. Sus canales oficiales son:

- **App «Logroño Bus»** del Ayuntamiento: [App Store](https://apps.apple.com/es/app/logro%C3%B1o-bus/id6795094418) · [Google Play](https://play.google.com/store/apps/details?id=com.logrono.logronioapp). Billetes con código QR, recarga del bonobús, tiempos de paso y avisos.
- **Web del transporte urbano:** [transporteurbano.logrono.es](https://transporteurbano.logrono.es/)

Ya llega usa los datos públicos de ese servicio, pero no tiene relación con el Ayuntamiento.

## Sobre mí

Soy **Carlos de Toro**, diseñador de tipografías y de producto. Soy de Logroño y vivo en Londres. Trabajo entre el diseño de tipografías, las interfaces y los sistemas de diseño.

- **Font developer en una fundición tipográfica de Londres** desde 2019. Construyo sistemas tipográficos multiescritura para productos digitales globales y clientes internacionales.
- **Diseñador de tipografías.** Estudié en KABK Type and Media, en La Haya, y en EINA, en Barcelona. Entre mis tipografías están Recia (Indian Type Foundry), Azor y Spui, además de un revival de Jannon y trabajo en tipografía árabe.
- **Herramientas.** Escribo scripts y herramientas en Python para automatizar la producción de fuentes.
- **Diseño de producto.** Proyectos propios como Ya llega, donde hago todo el recorrido: investigación, datos, diseño, sistema de diseño y código.

Enlaces:

- Web y portfolio: [carlosdetoro.com](https://carlosdetoro.com)
- LinkedIn: [carlosdetoro](https://www.linkedin.com/in/carlosdetoro/)
- Instagram: [@carlosdetoro](https://www.instagram.com/carlosdetoro)
- Threads: [@carlosdetoro](https://www.threads.com/@carlosdetoro)

## Sobre el proyecto

Diseñada y desarrollada por [Carlos de Toro](https://carlosdetoro.com). El caso de estudio resumido, en inglés, está en [mi portfolio](https://carlosdetoro.com). No oficial: sin relación con el Ayuntamiento de Logroño. Datos del servicio de autobuses urbanos; mapa © colaboradores de OpenStreetMap.

Puedes leer el código, pero no reutilizarlo sin mi permiso.

El repositorio principal está en [GitLab](https://gitlab.com/carlosdetoro/logrobus); [GitHub](https://github.com/carlosdetoro/ya-llega) es un espejo.
