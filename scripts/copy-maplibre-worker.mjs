// MapLibre 6 runs its map worker from a separate file next to the library. Bundlers rename and move
// the library, so the worker is served from /maplibre/ instead and the map is told where it is
// (setWorkerUrl in src/components/map-view.tsx). Runs after every install, so it always matches
// the installed version. Saved as .js: every static host serves that with a JavaScript type
// (MapLibre loads it as a module worker either way).
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const dist = dirname(require.resolve("maplibre-gl/package.json")) + "/dist";
const out = join(process.cwd(), "public", "maplibre");
mkdirSync(out, { recursive: true });
copyFileSync(join(dist, "maplibre-gl-worker.mjs"), join(out, "maplibre-gl-worker.js"));
console.log("maplibre worker copied to public/maplibre/");
