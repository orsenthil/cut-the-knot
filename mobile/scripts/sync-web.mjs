#!/usr/bin/env node
"use strict";

/*
 * Copies the static coolmaths web app (home, topics, profile, shared assets,
 * and all 1,276+ puzzle folders) into mobile/www/ so the iOS and Android apps
 * ship with 100% offline play out of the box.
 *
 *   node scripts/sync-web.mjs            # copy into mobile/www/
 *   node scripts/sync-web.mjs --dry-run  # count files & size without writing
 */

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const MOBILE_DIR = join(HERE, "..");
const REPO_DIR = join(MOBILE_DIR, "..");
const OUT_DIR = join(MOBILE_DIR, "www");
const dryRun = process.argv.includes("--dry-run");

/** Top-level entries that belong to development/backend tooling, not the static app. */
const EXCLUDE_TOP = new Set([
  ".git",
  ".github",
  ".gitignore",
  ".DS_Store",
  "AGENTS.md",
  "CLAUDE.md",
  "README.md",
  "classes.zip",
  "classes",
  "docs",
  "explanations",
  "firebase",
  "instructions.md",
  "mcp",
  "mobile",
  "node_modules",
  "porting",
  "tasks",
  "topics.md",
  "xscreensaver",
]);

/** Per-game metadata files not needed at runtime inside the mobile bundle. */
const EXCLUDE_FILES = new Set(["meta.json", ".DS_Store"]);

let fileCount = 0;
let totalBytes = 0;

function walkStats(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (EXCLUDE_FILES.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walkStats(full);
    } else if (entry.isFile()) {
      fileCount++;
      totalBytes += statSync(full).size;
    }
  }
}

if (!dryRun) {
  if (existsSync(OUT_DIR)) rmSync(OUT_DIR, { recursive: true, force: true });
  mkdirSync(OUT_DIR, { recursive: true });
}

for (const entry of readdirSync(REPO_DIR, { withFileTypes: true })) {
  if (EXCLUDE_TOP.has(entry.name)) continue;
  if (entry.name.startsWith(".")) continue;

  const src = join(REPO_DIR, entry.name);
  const dst = join(OUT_DIR, entry.name);

  if (entry.isDirectory()) {
    walkStats(src);
    if (!dryRun) {
      cpSync(src, dst, {
        recursive: true,
        filter: (p) => !EXCLUDE_FILES.has(p.split(/[\\/]/).pop()),
      });
    }
  } else if (entry.isFile()) {
    if (EXCLUDE_FILES.has(entry.name)) continue;
    fileCount++;
    totalBytes += statSync(src).size;
    if (!dryRun) cpSync(src, dst);
  }
}

const mb = (totalBytes / (1024 * 1024)).toFixed(2);
console.log(`${dryRun ? "[dry-run] " : ""}synced ${fileCount.toLocaleString()} files (${mb} MB) -> mobile/www/`);
