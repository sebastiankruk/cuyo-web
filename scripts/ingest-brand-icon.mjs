#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Pure Node stdlib (`node:zlib`) PNG brand-icon ingester.
 *
 * Reads a square 8-bit RGB or RGBA PNG (e.g. generated from `docs/brand-prompts.md`)
 * and emits all 4 PWA icons in `public/icons/` plus all 5 Android mipmap densities in
 * `android/app/src/main/res/mipmap-*` with safe-zone maskable padding on `#10131a`.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync, inflateSync } from "node:zlib";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const BG_RGB = [16, 19, 26]; // #10131a

const ANDROID_DENSITIES = [
  { dir: "mipmap-mdpi", launcher: 48, foreground: 108 },
  { dir: "mipmap-hdpi", launcher: 72, foreground: 162 },
  { dir: "mipmap-xhdpi", launcher: 96, foreground: 216 },
  { dir: "mipmap-xxhdpi", launcher: 144, foreground: 324 },
  { dir: "mipmap-xxxhdpi", launcher: 192, foreground: 432 },
];

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/** Decode an 8-bit non-interlaced RGB or RGBA PNG into `{ width, height, data }`. */
export function decodePng(buf) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (buf.length < 8 || !buf.subarray(0, 8).equals(sig)) {
    throw new Error("Input is not a valid PNG file.");
  }
  let offset = 8;
  let width = 0;
  let height = 0;
  let colorType = 0;
  const idats = [];

  while (offset < buf.length) {
    const len = buf.readUInt32BE(offset);
    const type = buf.subarray(offset + 4, offset + 8).toString("ascii");
    const data = buf.subarray(offset + 8, offset + 8 + len);
    offset += 12 + len;
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      const bitDepth = data[8];
      colorType = data[9];
      const interlace = data[12];
      if (bitDepth !== 8) throw new Error(`Unsupported PNG bit depth: ${bitDepth} (need 8).`);
      if (colorType !== 2 && colorType !== 6) {
        throw new Error(`Unsupported PNG color type: ${colorType} (need RGB/RGBA).`);
      }
      if (interlace !== 0) throw new Error("Interlaced PNGs are not supported.");
    } else if (type === "IDAT") {
      idats.push(data);
    } else if (type === "IEND") {
      break;
    }
  }

  if (width <= 0 || height <= 0) throw new Error("PNG missing valid IHDR dimensions.");
  const bpp = colorType === 6 ? 4 : 3;
  const raw = inflateSync(Buffer.concat(idats));
  const stride = width * bpp;
  const decoded = new Uint8Array(width * height * 4);
  const prevRow = new Uint8Array(stride);
  const currRow = new Uint8Array(stride);

  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    const filter = raw[rowStart];
    for (let i = 0; i < stride; i++) {
      const x = raw[rowStart + 1 + i];
      const a = i >= bpp ? currRow[i - bpp] : 0;
      const b = prevRow[i];
      const c = i >= bpp ? prevRow[i - bpp] : 0;
      let val = x;
      if (filter === 1) val = (x + a) & 0xff;
      else if (filter === 2) val = (x + b) & 0xff;
      else if (filter === 3) val = (x + Math.floor((a + b) / 2)) & 0xff;
      else if (filter === 4) val = (x + paethPredictor(a, b, c)) & 0xff;
      else if (filter !== 0) throw new Error(`Unsupported PNG scanline filter: ${filter}`);
      currRow[i] = val;
    }
    prevRow.set(currRow);
    for (let x = 0; x < width; x++) {
      const di = (y * width + x) * 4;
      const si = x * bpp;
      decoded[di] = currRow[si];
      decoded[di + 1] = currRow[si + 1];
      decoded[di + 2] = currRow[si + 2];
      decoded[di + 3] = bpp === 4 ? currRow[si + 3] : 255;
    }
  }
  return { width, height, data: decoded };
}

/** Encode an RGBA buffer `{ width, height, data }` into a PNG Buffer. */
export function encodePng(width, height, rgba) {
  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const row = y * stride;
    raw[row] = 0;
    for (let x = 0; x < width * 4; x++) {
      raw[row + 1 + x] = rgba[y * width * 4 + x];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", deflateSync(raw, { level: 9 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

/**
 * Resize an RGBA image to `outSize × outSize` using bilinear interpolation.
 * When `safeScale < 1`, centres the artwork inside `safeScale` over `#10131a`.
 */
export function resizeRgba(img, outSize, safeScale = 1) {
  const out = new Uint8Array(outSize * outSize * 4);
  const inner = outSize * safeScale;
  const offset = (outSize - inner) / 2;

  for (let y = 0; y < outSize; y++) {
    for (let x = 0; x < outSize; x++) {
      const oi = (y * outSize + x) * 4;
      const u = (x + 0.5 - offset) / inner;
      const v = (y + 0.5 - offset) / inner;
      if (u < 0 || u >= 1 || v < 0 || v >= 1) {
        out[oi] = BG_RGB[0];
        out[oi + 1] = BG_RGB[1];
        out[oi + 2] = BG_RGB[2];
        out[oi + 3] = 255;
        continue;
      }
      const sx = u * img.width - 0.5;
      const sy = v * img.height - 0.5;
      const x0 = Math.max(0, Math.min(img.width - 1, Math.floor(sx)));
      const y0 = Math.max(0, Math.min(img.height - 1, Math.floor(sy)));
      const x1 = Math.min(img.width - 1, x0 + 1);
      const y1 = Math.min(img.height - 1, y0 + 1);
      const fx = Math.max(0, Math.min(1, sx - x0));
      const fy = Math.max(0, Math.min(1, sy - y0));

      for (let c = 0; c < 4; c++) {
        const p00 = img.data[(y0 * img.width + x0) * 4 + c];
        const p10 = img.data[(y0 * img.width + x1) * 4 + c];
        const p01 = img.data[(y1 * img.width + x0) * 4 + c];
        const p11 = img.data[(y1 * img.width + x1) * 4 + c];
        const top = p00 + (p10 - p00) * fx;
        const bot = p01 + (p11 - p01) * fx;
        out[oi + c] = Math.round(top + (bot - top) * fy);
      }
    }
  }
  return out;
}

/**
 * Ingest `srcPath` PNG and write PWA and (if present) Android launcher icons.
 */
export function ingestBrandIcon(srcPath, options = {}) {
  const iconsDir = options.iconsDir ?? join(ROOT, "public", "icons");
  const androidResDir =
    options.androidResDir ?? join(ROOT, "android", "app", "src", "main", "res");
  const img = decodePng(readFileSync(resolve(srcPath)));
  const written = [];

  mkdirSync(iconsDir, { recursive: true });
  const pwaTargets = [
    { name: "icon-192.png", size: 192, safeScale: 1 },
    { name: "icon-512.png", size: 512, safeScale: 1 },
    { name: "icon-maskable-512.png", size: 512, safeScale: 0.72 },
    { name: "apple-touch-icon.png", size: 180, safeScale: 1 },
  ];
  for (const t of pwaTargets) {
    const dest = join(iconsDir, t.name);
    writeFileSync(dest, encodePng(t.size, t.size, resizeRgba(img, t.size, t.safeScale)));
    written.push(dest);
  }

  if (existsSync(androidResDir)) {
    for (const d of ANDROID_DENSITIES) {
      const out = join(androidResDir, d.dir);
      mkdirSync(out, { recursive: true });
      const launcher = encodePng(d.launcher, d.launcher, resizeRgba(img, d.launcher, 1));
      const foreground = encodePng(
        d.foreground,
        d.foreground,
        resizeRgba(img, d.foreground, 0.72),
      );
      for (const file of ["ic_launcher.png", "ic_launcher_round.png"]) {
        const dest = join(out, file);
        writeFileSync(dest, launcher);
        written.push(dest);
      }
      const fgDest = join(out, "ic_launcher_foreground.png");
      writeFileSync(fgDest, foreground);
      written.push(fgDest);
    }
  }
  return written;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const src = process.argv[2];
  if (!src) {
    console.error("Usage: node scripts/ingest-brand-icon.mjs <icon.png>");
    process.exit(1);
  }
  const written = ingestBrandIcon(src);
  console.log(`ingest-brand-icon: wrote ${written.length} icon file(s) from ${src}`);
}
