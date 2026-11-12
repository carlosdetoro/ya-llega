import type { MetadataRoute } from "next";

// Written once at build time into the static export.
export const dynamic = "force-static";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Logroño Bus",
    short_name: "Logroño Bus",
    description: "Autobuses urbanos de Logroño en tiempo real.",
    lang: "es",
    start_url: `${base}/`,
    scope: `${base}/`,
    display: "standalone",
    orientation: "portrait",
    background_color: "#eef0ec",
    theme_color: "#f8f9f6",
    categories: ["travel", "navigation"],
    icons: [
      { src: `${base}/icon-192.png`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `${base}/icon-512.png`, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: `${base}/icon-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Paradas", url: `${base}/paradas/` },
      { name: "Líneas", url: `${base}/lineas/` },
    ],
  };
}
