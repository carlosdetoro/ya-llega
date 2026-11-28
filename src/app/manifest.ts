import type { MetadataRoute } from "next";

// Written once at build time into the static export.
export const dynamic = "force-static";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ya llega · autobuses de Logroño",
    short_name: "Ya llega",
    description: "Autobuses urbanos de Logroño en tiempo real.",
    lang: "es",
    start_url: `${base}/`,
    scope: `${base}/`,
    display: "standalone",
    orientation: "portrait",
    background_color: "#2e47e8",
    theme_color: "#f8f9f6",
    categories: ["travel", "navigation"],
    icons: [
      { src: `${base}/icon-192.png`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `${base}/icon-512.png`, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: `${base}/icon-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Long-press the icon (Android, desktop). iPhone does not show web-app shortcuts.
    shortcuts: [
      {
        name: "Mi parada",
        short_name: "Mi parada",
        description: "Tu parada de inicio o tu primera favorita",
        url: `${base}/?abrir=favorita`,
        icons: [{ src: `${base}/shortcuts/parada.png`, sizes: "96x96", type: "image/png" }],
      },
      {
        name: "Parada más cercana",
        short_name: "Cerca de ti",
        url: `${base}/?abrir=cerca`,
        icons: [{ src: `${base}/shortcuts/cerca.png`, sizes: "96x96", type: "image/png" }],
      },
      {
        name: "Favoritas",
        url: `${base}/favoritas/`,
        icons: [{ src: `${base}/shortcuts/favoritas.png`, sizes: "96x96", type: "image/png" }],
      },
      {
        name: "Líneas",
        url: `${base}/lineas/`,
        icons: [{ src: `${base}/shortcuts/lineas.png`, sizes: "96x96", type: "image/png" }],
      },
    ],
  };
}
