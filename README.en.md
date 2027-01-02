# Ya llega

[Español](README.md) · **English**

**Ya llega is a web app for the city buses of Logroño (La Rioja, Spain).** It shows live where your bus is and when it will reach your stop, and is honest about how sure it is. It opens in any phone's browser, with nothing to install.

> **Unofficial** app, made by an individual. To buy tickets, top up the bus card or read official notices, use the Logroño city council's own channels (see [Official channels](#official-channels)).

**[Open the app](https://logrobus-627fc3.gitlab.io)** · works on any phone, installable from the browser · Spanish interface · [case study on my portfolio](https://carlosdetoro.com)

[![Ya llega film: inside the map, a line 1 bus crosses the 10 by the City Hall](docs/images/video.jpg)](docs/video/ya-llega.mp4)

**[Watch the film](docs/video/ya-llega.mp4)** · 18 seconds, no sound · [vertical version](docs/video/ya-llega-vertical.mp4) · the movement of the buses is recreated on the real lines

![Ya llega on a phone: the live map with the nearest stop, a stop's arrivals and a bus with its next stops](docs/images/hero.jpg)

## Why it exists

This project started with my mother. She takes the bus in Logroño, and the city's official website drove her up the wall: slow on her phone, hard to read, and often wrong about when the bus would actually come. I wanted to build her something she could trust: more reliable information, shown more clearly, that opens in a second at the stop and works with one hand.

I live in London, so I built it remotely for her first, and I test it on these buses whenever I go home.

## What it does

- **Arrivals you can trust.** A bus that is actually located shows in minutes, on lime. A time copied from the timetable shows as a clock time, in grey. The two never look alike.
- **Search by place.** Type "Espolón" or "Gran Vía" and it takes you to the right stops. When stops share a name, you see where each line is heading.
- **Opens on your stop.** Your saved stop, or the nearest one, straight away. No account.
- **Will I make it?** Subtracts your walk and tells you to leave now, in 3 minutes, or that you won't make it.
- **Tell me when it's 5 minutes away.** Follows that bus and warns you with vibration and sound.
- **Tell me when we arrive.** On the bus, pick your stop and the phone warns you when it is next.
- **Service notices** on the lines and stops they affect, **last bus of the night**, and **how to pay** with the nearest top-up points.
- **What time do I get there?** Save your journeys ("Home → Centre") and the app tells you when your bus leaves and when you'll arrive. For the way back it finds the stop across the street.
- **Listen.** A button reads a stop's or a journey's arrivals out loud.

![The trip band with real buses: riding, your stop is next, arrived](docs/images/trip.jpg)

## Design decisions

**The data came first.** Before drawing screens I followed buses and compared the city feed with reality. The stop lists left out the imminent bus in 4 of 5 cases, the feed kept ghost buses for months, and it flagged every single estimate as "inaccurate". The app filters ghosts, fills in missing arrivals from buses it can see approaching, and ignores a flag that tells you nothing.

**Measured, not assumed.** A script compares what the app shows with when each bus really passes (961 predictions in the first run). Buses arrive later than announced, more so the further away they are, so the app corrects its minutes where that measurably helps: from 32% to 48% right to the minute at 5 to 10 minutes ahead.

**Accessible by default.** AA contrast, dark mode, reduced motion, 44 px touch targets, screen-reader announcements and three colour-blind modes. Simulation showed lines 5 and 7 turning the same grey for people with deuteranopia; each mode keeps every line close to its official colour while separating all of them, and every line also has its own dash pattern and number on the map.

![Line colours: official, the same seen with deuteranopia, and the colour-blind mode](docs/images/colour-blind.jpg)

**One language on every screen.** Floating glass over the map, a brand drawn from the tilde of the ñ of Logroño turned into a bus route, and a design system that lives inside the app at [/sistema](https://logrobus-627fc3.gitlab.io/sistema/).

![Desktop: the same floating glass panel over a full-screen map](docs/images/desktop.jpg)

## Numbers

| | |
| --- | --- |
| Lines and buses | 13 lines, about 44 buses at peak, positions every 10 s |
| Accuracy | Up to +16 points right to the minute after correction |
| Colour-blind separation | Minimum ΔE from 4 to 22.5 between line colours |
| Accessibility audit | 0 axe violations on mobile light, dark and desktop |
| First load, slow 4G | Arrivals in 3.5 s (from 6.9 s) |

## Built with

Next.js (static export), TypeScript, Tailwind CSS, MapLibre GL on OpenStreetMap, GitLab Pages and CI. No server, no accounts, no analytics: the browser reads the city's public API directly, and your stops and settings stay on your phone.

## Run it

```bash
npm install
npm run dev                                 # http://localhost:3000, live data
NEXT_PUBLIC_DATA_MODE=demo npm run dev      # recorded real responses, marked DEMO
npm run build                               # static site in out/
```

## Documentation (in Spanish)

This README is also available [in Spanish](README.md).

- [CASO.md](CASO.md): the full case study and a dated log of every product, design, data and technical decision.
- [DESIGN.md](DESIGN.md): the design system spec.
- [USABILITY.md](USABILITY.md): usability review and fixes.
- [docs/NOTAS-TECNICAS.md](docs/NOTAS-TECNICAS.md): data sources, field tests, architecture and roadmap.

## Official channels

The city bus service belongs to the Ayuntamiento de Logroño (city council). Its official channels are:

- **"Logroño Bus" app** by the city council: [App Store](https://apps.apple.com/es/app/logro%C3%B1o-bus/id6795094418) · [Google Play](https://play.google.com/store/apps/details?id=com.logrono.logronioapp). QR tickets, bus card top-ups, arrival times and notices.
- **Urban transport website:** [transporteurbano.logrono.es](https://transporteurbano.logrono.es/)

Ya llega uses that service's public data but is not affiliated with the city council.

## About me

I'm **Carlos de Toro**, a type and product designer from Logroño, based in London. I work in the space between type design, UI and design systems.

- **Font developer at a London type foundry** since 2019. I build multi-script type systems for global digital products and international clients.
- **Type designer.** I studied at KABK Type and Media in The Hague and at EINA in Barcelona. My typefaces include Recia (Indian Type Foundry), Azor and Spui, plus a Jannon revival and Arabic type design.
- **Tools.** I write Python scripts and tools to automate font production.
- **Product design.** Personal projects like Ya llega, where I do the whole journey: research, data, design, design system and code.

Links:

- Website and portfolio: [carlosdetoro.com](https://carlosdetoro.com)
- LinkedIn: [carlosdetoro](https://www.linkedin.com/in/carlosdetoro/)
- Instagram: [@carlosdetoro](https://www.instagram.com/carlosdetoro)
- Threads: [@carlosdetoro](https://www.threads.com/@carlosdetoro)

## About

Designed and built by [Carlos de Toro](https://carlosdetoro.com). The case study is on [my portfolio](https://carlosdetoro.com). Unofficial: not affiliated with the Ayuntamiento de Logroño. Data from the city's urban bus service; map © OpenStreetMap contributors.

You can read the code, but not reuse it without my permission.

The main repository is on [GitLab](https://gitlab.com/carlosdetoro/logrobus); [GitHub](https://github.com/carlosdetoro/ya-llega) is a mirror.
