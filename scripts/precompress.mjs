// GitLab Pages does not compress on the fly: it serves "file.br" or "file.gz" when they sit next
// to "file" and the browser accepts them. Without this the map library alone travelled as 1.1 MB
// instead of ≈290 KB. Run on the published folder after the build: node scripts/precompress.mjs public
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";

const root = process.argv[2] ?? "public";
const TYPES = /\.(js|mjs|css|html|json|svg|txt|webmanifest|xml)$/i;
let before = 0;
let after = 0;
let files = 0;

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const s = statSync(p);
    if (s.isDirectory()) walk(p);
    else if (TYPES.test(name) && s.size > 1024) {
      const raw = readFileSync(p);
      const br = brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } });
      const gz = gzipSync(raw, { level: 9 });
      if (br.length < raw.length) writeFileSync(`${p}.br`, br);
      if (gz.length < raw.length) writeFileSync(`${p}.gz`, gz);
      before += raw.length;
      after += Math.min(br.length, raw.length);
      files++;
    }
  }
}

walk(root);
console.log(`Precomprimidos ${files} archivos: ${Math.round(before / 1024)} KB → ${Math.round(after / 1024)} KB con brotli.`);
