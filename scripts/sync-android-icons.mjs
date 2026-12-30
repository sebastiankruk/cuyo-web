#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Syncs Cuyo Android mipmap launcher icons into `android/app/src/main/res/mipmap-*`.
 *
 * Prefers `public/icons/icon-512.png` (ingested brand icon) so Android builds always
 * match the PWA icon; falls back to `scripts/generate-icons.mjs` if absent.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderIconPng } from "./generate-icons.mjs";
import { decodePng, encodePng, resizeRgba } from "./ingest-brand-icon.mjs";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const RES_DIR = join(ROOT, "android", "app", "src", "main", "res");
const BRAND_ICON = join(ROOT, "public", "icons", "icon-512.png");

const DENSITIES = [
  { dir: "mipmap-mdpi", launcher: 48, foreground: 108 },
  { dir: "mipmap-hdpi", launcher: 72, foreground: 162 },
  { dir: "mipmap-xhdpi", launcher: 96, foreground: 216 },
  { dir: "mipmap-xxhdpi", launcher: 144, foreground: 324 },
  { dir: "mipmap-xxxhdpi", launcher: 192, foreground: 432 },
];

if (!existsSync(RES_DIR)) {
  console.log("sync-android-icons: android/ res directory not present, skipping");
  process.exit(0);
}

const brandImg = existsSync(BRAND_ICON) ? decodePng(readFileSync(BRAND_ICON)) : null;

for (const d of DENSITIES) {
  const out = join(RES_DIR, d.dir);
  mkdirSync(out, { recursive: true });
  if (brandImg !== null) {
    const launcher = encodePng(d.launcher, d.launcher, resizeRgba(brandImg, d.launcher, 1));
    const foreground = encodePng(
      d.foreground,
      d.foreground,
      resizeRgba(brandImg, d.foreground, 0.72),
    );
    writeFileSync(join(out, "ic_launcher.png"), launcher);
    writeFileSync(join(out, "ic_launcher_round.png"), launcher);
    writeFileSync(join(out, "ic_launcher_foreground.png"), foreground);
  } else {
    writeFileSync(join(out, "ic_launcher.png"), renderIconPng(d.launcher, false));
    writeFileSync(join(out, "ic_launcher_round.png"), renderIconPng(d.launcher, false));
    writeFileSync(join(out, "ic_launcher_foreground.png"), renderIconPng(d.foreground, true));
  }
}
const sourceLabel = brandImg !== null ? "brand icon-512.png" : "procedural generator";
console.log(`sync-android-icons: wrote launcher icons for 5 mipmap densities (${sourceLabel})`);
