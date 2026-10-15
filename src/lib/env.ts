// Minimal .env loader for tsx-run scripts (seed, worker). Next.js loads .env
// itself for the app; standalone Node scripts do not, so we parse it here with
// zero dependencies. Existing process.env values always win.

import { existsSync, readFileSync } from "fs";
import { resolve } from "path";

export function loadEnvFile(file = ".env"): void {
  const path = resolve(process.cwd(), file);
  if (!existsSync(path)) return;
  const text = readFileSync(path, "utf8");
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!m) continue;
    const key = m[1];
    let val = m[2].trim();
    // Quoted value: take the quoted span, dropping any trailing inline
    // comment (`KEY="v"  # note` → `v`). Unquoted: cut at ` #`. This matters:
    // a kept comment once turned PRICE_PROVIDER_RIFTBOUND="tcgcsv" into a
    // non-matching value and silently flipped a real-data game back to mock.
    const quoted = val.match(/^"([^"]*)"|^'([^']*)'/);
    if (quoted) {
      val = quoted[1] ?? quoted[2] ?? "";
    } else {
      const hash = val.search(/\s#/);
      if (hash >= 0) val = val.slice(0, hash).trim();
    }
    if (process.env[key] === undefined) process.env[key] = val;
  }
}
