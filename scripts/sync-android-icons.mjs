#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Generates original Cuyo Android mipmap launcher icons into
 * `android/app/src/main/res/mipmap-*` using `scripts/generate-icons.mjs`.
 */

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderIconPng } from "./generate-icons.mjs";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const RES_DIR = join(ROOT, "android", "app", "src", "main", "res");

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

for (const d of DENSITIES) {
  const out = join(RES_DIR, d.dir);
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "ic_launcher.png"), renderIconPng(d.launcher, false));
  writeFileSync(join(out, "ic_launcher_round.png"), renderIconPng(d.launcher, false));
  writeFileSync(join(out, "ic_launcher_foreground.png"), renderIconPng(d.foreground, true));
}
console.log("sync-android-icons: wrote original launcher icons for 5 mipmap densities");
