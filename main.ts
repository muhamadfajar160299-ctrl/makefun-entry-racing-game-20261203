// main.ts — Terrace GP entrypoint for make.fun ("Make the best racing game").
// Copies game/ and screenshots/ into the output directory, then writes
// dossier.json with buildDossier from the vendored kit helper.
//
// Rules this entrypoint obeys (grader contract):
// - outDir is created with mkdir only — never rmSync'd (the grader mounts
//   /output read-only-ish; deleting it fails with EACCES).
// - Every path is resolved from this script's own location, never from cwd,
//   because the grader runs with cwd "/".
// - dossier.json is written AFTER game/ and screenshots/ are copied, because
//   buildDossier reads the finished output directory.

import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || "/output";

// Guard: the output directory must be absolute — a relative path here would
// silently depend on cwd, which the grader sets to "/".
if (!OUT_DIR.startsWith("/")) {
  throw new Error(`MAKEFUN_OUTPUT_DIR must be an absolute path, got: ${OUT_DIR}`);
}

// Counts files copied, so the run log shows the copy actually happened.
let copiedFiles = 0;

// Caps the scorer applies (from the competition rules / gate).
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Recursively copy a directory of regular files only (no symlinks).
function copyTree(srcDir, dstDir) {
  mkdirSync(dstDir, { recursive: true });
  for (const entry of readdirSync(srcDir, { withFileTypes: true })) {
    const src = join(srcDir, entry.name);
    const dst = join(dstDir, entry.name);
    if (entry.isSymbolicLink()) {
      continue;
    }
    if (entry.isDirectory()) {
      copyTree(src, dst);
    } else if (entry.isFile()) {
      copyFileSync(src, dst);
      copiedFiles += 1;
    }
  }
}

function main() {
  // mkdir-only: never delete the output directory.
  mkdirSync(OUT_DIR, { recursive: true });

  const gameSrc = join(SCRIPT_DIR, "game");
  const shotsSrc = join(SCRIPT_DIR, "screenshots");

  if (!existsSync(gameSrc) || !statSync(gameSrc).isDirectory()) {
    throw new Error(`game/ directory not found next to main.ts: ${gameSrc}`);
  }
  copyTree(gameSrc, join(OUT_DIR, "game"));

  if (existsSync(shotsSrc) && statSync(shotsSrc).isDirectory()) {
    copyTree(shotsSrc, join(OUT_DIR, "screenshots"));
  } else {
    console.warn("warning: screenshots/ not found next to main.ts; continuing without screenshots");
  }

  // Dossier last: buildDossier inspects the finished output directory.
  const dossier = buildDossier(OUT_DIR, CAPS);
  writeFileSync(join(OUT_DIR, "dossier.json"), dossier);
  console.log(`Terrace GP: copied ${copiedFiles} files; wrote ${join(OUT_DIR, "dossier.json")} (${dossier.length} bytes)`);
}

main();
