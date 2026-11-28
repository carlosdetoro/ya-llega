// Roboto for Android and other systems. Served from this site and only downloaded where the
// system font is not San Francisco (see --font-sans in globals.css).
import "@fontsource-variable/roboto";
import { ServiceWorker } from "@/components/service-worker";
// Brand face, used only by the wordmark and the about page title.
import "@fontsource-variable/geist";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { TransitProvider } from "@/components/transit-context";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Ya llega · autobuses de Logroño", template: "%s · Ya llega" },
  description: "Autobuses urbanos de Logroño en tiempo real: mapa, líneas, paradas y próximas llegadas.",
  applicationName: "Ya llega",
  // Installed on the home screen it opens full screen, like a native app.
  appleWebApp: { capable: true, title: "Ya llega", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // The keyboard shrinks the layout instead of covering the search results.
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e9ebe6" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1216" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        {/* Open the connections early: the bus data and the map tiles are on other servers. */}
        <link rel="preconnect" href="https://transporteurbano.logrono.es" crossOrigin="" />
        <link rel="preconnect" href="https://tiles.openfreemap.org" crossOrigin="" />
        {/* Lines and stops are needed before anything else: ask for them while the code downloads. */}
        <link rel="preload" as="fetch" href="https://transporteurbano.logrono.es/api/linesDiscovery/lines" crossOrigin="anonymous" />
        <link rel="preload" as="fetch" href="https://transporteurbano.logrono.es/api/linesDiscovery/stops" crossOrigin="anonymous" />
        {/* Theme and colour-blind mode before the first paint, so a chosen theme never flashes. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var s=JSON.parse(localStorage.getItem("logrono-bus:settings:v1")||"{}"),h=document.documentElement;if(s.theme&&s.theme!=="auto")h.dataset.theme=s.theme;var c=s.cvd||(s.colourBlind?"deutan":"");if(c&&c!=="off")h.dataset.cvd=c}catch(e){}`,
          }}
        />
      </head>
      <body>
        <ServiceWorker />
        <TransitProvider>
          <AppShell>{children}</AppShell>
        </TransitProvider>
      </body>
    </html>
  );
}
