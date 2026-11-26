import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, parse, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-frontend.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const projectRoot = resolve(here);
const out = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? "/output");
const projectFromOutput = relative(out, projectRoot);
if (
  out === parse(out).root ||
  !projectFromOutput ||
  (!projectFromOutput.startsWith(`..${sep}`) && projectFromOutput !== "..")
) {
  throw new Error("MAKEFUN_OUTPUT_DIR must be separate from and outside the project root");
}
for (const source of ["app", "screenshots", "vendor"]) {
  const outputFromSource = relative(resolve(here, source), out);
  if (outputFromSource !== ".." && !outputFromSource.startsWith(`..${sep}`)) {
    throw new Error(`MAKEFUN_OUTPUT_DIR must not be inside ${source}/`);
  }
}

mkdirSync(out, { recursive: true });
for (const name of ["app", "screenshots", "dossier.json"]) {
  rmSync(join(out, name), { recursive: true, force: true });
}
cpSync(join(here, "app"), join(out, "app"), { recursive: true });
mkdirSync(join(out, "screenshots"), { recursive: true });
if (!existsSync(join(here, "screenshots"))) {
  throw new Error("screenshots/ is required to build the hand-in");
}
cpSync(join(here, "screenshots"), join(out, "screenshots"), { recursive: true });

const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
});
writeFileSync(join(out, "dossier.json"), dossier, "utf8");
console.log(`Built ${out}: ${Buffer.byteLength(dossier, "utf8").toLocaleString("en-US")} dossier bytes.`);
