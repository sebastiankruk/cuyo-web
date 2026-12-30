#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Generates original geometric Cuyo app icons into `public/icons/` using only
 * Node standard library (`node:zlib`) — zero external dependencies and 100%
 * original artwork so `scripts/check-no-upstream-art.sh` stays clean.
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const OUT_DIR = join(ROOT, "public", "icons");

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePng(size, pixelFn) {
  const stride = size * 4 + 1;
  const raw = Buffer.alloc(stride * size);
  for (let y = 0; y < size; y++) {
    const row = y * stride;
    raw[row] = 0; // filter type None
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixelFn(x / size, y / size);
      const off = row + 1 + x * 4;
      raw[off] = r;
      raw[off + 1] = g;
      raw[off + 2] = b;
      raw[off + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function blend(bg, fg, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  return [
    Math.round(bg[0] * (1 - a) + fg[0] * a),
    Math.round(bg[1] * (1 - a) + fg[1] * a),
    Math.round(bg[2] * (1 - a) + fg[2] * a),
    255,
  ];
}

function drawRoundedBlob(u, v, cx, cy, halfW, halfH, radius) {
  const dx = Math.max(0, Math.abs(u - cx) - (halfW - radius));
  const dy = Math.max(0, Math.abs(v - cy) - (halfH - radius));
  return Math.hypot(dx, dy) - radius;
}

/** Draw a clean 2x2 connected Cuyo blob emblem inside a square icon. */
export function renderIconPng(size, maskable = false) {
  const bg = [16, 19, 26]; // #10131a
  const panel = [26, 31, 43]; // #1a1f2b
  const cyan = [90, 200, 250]; // #5ac8fa
  const green = [126, 231, 135]; // #7ee787
  const coral = [255, 123, 114]; // #ff7b72
  const white = [232, 236, 245]; // #e8ecf5

  const scale = maskable ? 0.66 : 0.82;
  const aa = 1.5 / size;

  const smooth = (dist) => Math.max(0, Math.min(1, 0.5 - dist / aa));

  return encodePng(size, (u, v) => {
    let col = [bg[0], bg[1], bg[2], 255];

    if (!maskable) {
      const card = drawRoundedBlob(u, v, 0.5, 0.5, 0.46, 0.46, 0.16);
      col = blend(col, panel, smooth(card));
    }

    // Normalise into emblem coordinates around centre.
    const ex = (u - 0.5) / scale + 0.5;
    const ey = (v - 0.5) / scale + 0.5;

    // Bottom-left + bottom-right joined green goal pair.
    const goalPair = drawRoundedBlob(ex, ey, 0.5, 0.68, 0.36, 0.15, 0.08);
    col = blend(col, green, smooth(goalPair));

    // Top-left cyan blob.
    const topLeft = drawRoundedBlob(ex, ey, 0.31, 0.33, 0.16, 0.16, 0.08);
    col = blend(col, cyan, smooth(topLeft));

    // Top-right coral blob.
    const topRight = drawRoundedBlob(ex, ey, 0.69, 0.33, 0.16, 0.16, 0.08);
    col = blend(col, coral, smooth(topRight));

    // Subtle marker dots inside goal blobs.
    const d1 = Math.hypot(ex - 0.32, ey - 0.68) - 0.04;
    const d2 = Math.hypot(ex - 0.68, ey - 0.68) - 0.04;
    col = blend(col, bg, smooth(d1) * 0.72);
    col = blend(col, bg, smooth(d2) * 0.72);

    // Small top highlights on falling pair.
    const h1 = drawRoundedBlob(ex, ey, 0.31, 0.25, 0.08, 0.025, 0.012);
    const h2 = drawRoundedBlob(ex, ey, 0.69, 0.25, 0.08, 0.025, 0.012);
    col = blend(col, white, smooth(h1) * 0.55);
    col = blend(col, white, smooth(h2) * 0.55);

    return col;
  });
}

const ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <rect width="128" height="128" rx="28" fill="#10131a"/>
  <rect x="6" y="6" width="116" height="116" rx="24" fill="#1a1f2b"/>
  <rect x="20" y="70" width="88" height="34" rx="14" fill="#7ee787"/>
  <circle cx="42" cy="87" r="5" fill="#10131a" opacity="0.72"/>
  <circle cx="86" cy="87" r="5" fill="#10131a" opacity="0.72"/>
  <rect x="22" y="24" width="38" height="38" rx="14" fill="#5ac8fa"/>
  <rect x="68" y="24" width="38" height="38" rx="14" fill="#ff7b72"/>
  <rect x="31" y="30" width="20" height="5" rx="2.5" fill="#e8ecf5" opacity="0.55"/>
  <rect x="77" y="30" width="20" height="5" rx="2.5" fill="#e8ecf5" opacity="0.55"/>
</svg>
`;

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(join(OUT_DIR, "icon-192.png"), renderIconPng(192, false));
  writeFileSync(join(OUT_DIR, "icon-512.png"), renderIconPng(512, false));
  writeFileSync(join(OUT_DIR, "icon-maskable-512.png"), renderIconPng(512, true));
  writeFileSync(join(OUT_DIR, "apple-touch-icon.png"), renderIconPng(180, false));
  writeFileSync(join(OUT_DIR, "icon.svg"), ICON_SVG);
  console.log("generate-icons: wrote 5 icons into public/icons/");
}
