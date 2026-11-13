// Before each deploy: if the live site holds more measurement runs than the repository (scheduled
// runs publish without committing), keep the live accuracy files so a push never loses them.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const site = process.env.CI_PAGES_URL;
const runs = (h) => (h && Array.isArray(h.runs) ? h.runs.length : 0);
const local = existsSync("public/accuracy-history.json") ? JSON.parse(readFileSync("public/accuracy-history.json", "utf8")) : null;

try {
  if (!site) throw new Error("sin CI_PAGES_URL");
  const [h, a] = await Promise.all([
    fetch(`${site}/accuracy-history.json`).then((r) => (r.ok ? r.json() : null)),
    fetch(`${site}/accuracy.json`).then((r) => (r.ok ? r.json() : null)),
  ]);
  if (h && a && runs(h) > runs(local)) {
    writeFileSync("public/accuracy-history.json", JSON.stringify(h) + "\n");
    writeFileSync("public/accuracy.json", JSON.stringify(a, null, 2) + "\n");
    console.log(`Mediciones de la web: ${runs(h)} (repositorio: ${runs(local)}).`);
  } else {
    console.log(`Mediciones del repositorio: ${runs(local)} (web: ${runs(h)}).`);
  }
} catch (e) {
  console.log(`No se pudieron leer las mediciones de la web (${e.message}); se usan las del repositorio.`);
}
