// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Authored flat-vector geometric base-tile format and collision-free shape assignment.
 *
 * Implements tasks 8.0 (distinguish kinds by shape, not only colour — crucial on
 * `bonimali.ld` with 42 kinds and `bunt.ld` with 153 kinds) and 8.1 (authored base-tile
 * format: silhouette, motif, material treatment, schema, and theme).
 *
 * Canvas-free by design (design decision 12): returns path commands and stroke
 * polylines so every geometric invariant can be unit-tested in plain Node without a
 * rendering context.
 *
 * Path command discipline:
 * - Silhouettes use ONLY `moveTo`, `lineTo`, `arcTo`, and `closePath` — never `arc` or
 *   `rect` — so marker assertions in `render/board.test.ts` remain unambiguous.
 * - Motifs and material trims emit polylines rendered with `stroke()` — zero extra
 *   `fill()` calls — so body-fill assertions remain strictly one fill per blob.
 */

import type { Kind } from "../../engine/level-format/level-data.ts";
import type { Contacts, Point, Rect } from "../geometry.ts";

/** Twelve distinct flat-vector geometric silhouettes. */
export const TILE_SILHOUETTES = [
  "rounded-square",
  "octagon",
  "hexagon",
  "diamond",
  "pill",
  "shield",
  "chamfer",
  "cut-top",
  "arch",
  "cross-block",
  "notched",
  "bevel-hex",
] as const;

export type TileSilhouette = (typeof TILE_SILHOUETTES)[number];

/** Eighteen distinct flat-vector inner motifs (12 * 18 = 216 unique pairs). */
export const TILE_MOTIFS = [
  "none",
  "ring",
  "diamond",
  "cross",
  "bars-h",
  "bars-v",
  "chevron-up",
  "chevron-down",
  "triangle",
  "star4",
  "split-diag",
  "frame",
  "corners",
  "zigzag",
  "bowtie",
  "hourglass",
  "hex-inner",
  "plus-hollow",
] as const;

export type TileMotif = (typeof TILE_MOTIFS)[number];

/** Six clean flat-vector material finishes. */
export const TILE_MATERIALS = [
  "matte",
  "gloss",
  "framed",
  "striped",
  "beveled",
  "blueprint",
] as const;

export type TileMaterial = (typeof TILE_MATERIALS)[number];

/** Connection or tessellation schema declared by a tile family. */
export type ArtSchema =
  | "single"
  | "schema16"
  | "schema5"
  | "schema4"
  | "schemaDiag16"
  | "schemaDiag2"
  | "schemaHex4"
  | "schemaHex8"
  | "tiling4"
  | "tiling6";

/** Visual theme grouping for authored base tiles. */
export type TileTheme =
  | "arcade"
  | "organic"
  | "elemental"
  | "geometric"
  | "chess"
  | "sci-fi"
  | "tiling"
  | "neutral";

/** Authored descriptor for one logical art key's base tile. */
export interface BaseTileSpec {
  readonly silhouette: TileSilhouette;
  readonly motif: TileMotif;
  readonly material: TileMaterial;
  readonly schema: ArtSchema;
  readonly theme: TileTheme;
}

/** Canvas-free subset of path commands used for silhouettes. */
export type PathCmd =
  | { readonly op: "M"; readonly x: number; readonly y: number }
  | { readonly op: "L"; readonly x: number; readonly y: number }
  | {
      readonly op: "A";
      readonly x1: number;
      readonly y1: number;
      readonly x2: number;
      readonly y2: number;
      readonly r: number;
    }
  | { readonly op: "Z" };

export type Polyline = readonly Point[];

export interface MaterialStrokeGroup {
  readonly highlight: readonly Polyline[];
  readonly seam: readonly Polyline[];
}

/** Unique key for the `(silhouette, motif)` shape identity pair. */
export function shapePairKey(spec: Pick<BaseTileSpec, "silhouette" | "motif">): string {
  return `${spec.silhouette}:${spec.motif}`;
}

/** Total combinatorially unique `(silhouette, motif)` pairs (216). */
export const MAX_UNIQUE_SHAPES = TILE_SILHOUETTES.length * TILE_MOTIFS.length;

/**
 * Computes silhouette outline commands inside `rect`.
 *
 * Edges touching a connected neighbour (`contacts.up/right/down/left`) are flattened
 * flush to the rect edge so adjacent same-kind blobs fuse cleanly. Open edges retain
 * the silhouette's characteristic geometric profile.
 */
export function silhouettePath(
  silhouette: TileSilhouette,
  rect: Rect,
  contacts: Contacts,
  radius: number,
): readonly PathCmd[] {
  const { x, y, w, h } = rect;
  const r = x + w;
  const b = y + h;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const c = Math.max(0, Math.min(radius, w * 0.34, h * 0.34));
  const tlOpen = !contacts.up && !contacts.left;
  const trOpen = !contacts.up && !contacts.right;
  const brOpen = !contacts.down && !contacts.right;
  const blOpen = !contacts.down && !contacts.left;

  if (silhouette === "rounded-square" || silhouette === "pill") {
    const rr =
      silhouette === "pill"
        ? Math.max(0, Math.min(w * 0.46, h * 0.46))
        : Math.max(0, Math.min(radius, w / 2, h / 2));
    const rtl = tlOpen ? rr : 0;
    const rtr = trOpen ? rr : 0;
    const rbr = brOpen ? rr : 0;
    const rbl = blOpen ? rr : 0;
    return [
      { op: "M", x: x + rtl, y },
      { op: "A", x1: r, y1: y, x2: r, y2: y + rtr, r: rtr },
      { op: "A", x1: r, y1: b, x2: r - rbr, y2: b, r: rbr },
      { op: "A", x1: x, y1: b, x2: x, y2: b - rbl, r: rbl },
      { op: "A", x1: x, y1: y, x2: x + rtl, y2: y, r: rtl },
      { op: "Z" },
    ];
  }

  const pts = polygonPoints(silhouette, x, y, w, h, r, b, cx, cy, c, {
    tlOpen,
    trOpen,
    brOpen,
    blOpen,
    contacts,
  });
  const cmds: PathCmd[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    cmds.push(i === 0 ? { op: "M", x: p.x, y: p.y } : { op: "L", x: p.x, y: p.y });
  }
  cmds.push({ op: "Z" });
  return cmds;
}

interface CornerState {
  readonly tlOpen: boolean;
  readonly trOpen: boolean;
  readonly brOpen: boolean;
  readonly blOpen: boolean;
  readonly contacts: Contacts;
}

function polygonPoints(
  silhouette: TileSilhouette,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  b: number,
  cx: number,
  cy: number,
  c: number,
  cs: CornerState,
): Point[] {
  const { tlOpen, trOpen, brOpen, blOpen, contacts } = cs;
  const anyConnected =
    contacts.up || contacts.down || contacts.left || contacts.right;

  if (silhouette === "diamond" && !anyConnected) {
    const ins = Math.min(w, h) * 0.04;
    return [
      { x: cx, y: y + ins },
      { x: r - ins, y: cy },
      { x: cx, y: b - ins },
      { x: x + ins, y: cy },
    ];
  }

  if ((silhouette === "hexagon" || silhouette === "bevel-hex") && !anyConnected) {
    const dx = silhouette === "hexagon" ? w * 0.24 : w * 0.16;
    const dy = silhouette === "hexagon" ? 0 : h * 0.16;
    return [
      { x: x + dx, y },
      { x: r - dx, y },
      { x: r, y: cy - dy },
      { x: r, y: cy + dy },
      { x: r - dx, y: b },
      { x: x + dx, y: b },
      { x: x, y: cy + dy },
      { x: x, y: cy - dy },
    ];
  }

  if (silhouette === "cross-block" && !anyConnected) {
    const n = Math.min(w, h) * 0.22;
    return [
      { x: x + n, y },
      { x: r - n, y },
      { x: r - n, y: y + n },
      { x: r, y: y + n },
      { x: r, y: b - n },
      { x: r - n, y: b - n },
      { x: r - n, y: b },
      { x: x + n, y: b },
      { x: x + n, y: b - n },
      { x: x, y: b - n },
      { x: x, y: y + n },
      { x: x + n, y: y + n },
    ];
  }

  if (silhouette === "notched" && !anyConnected) {
    const n = Math.min(w, h) * 0.16;
    return [
      { x, y },
      { x: cx - n, y },
      { x: cx, y: y + n },
      { x: cx + n, y },
      { x: r, y },
      { x: r, y: b },
      { x: cx + n, y: b },
      { x: cx, y: b - n },
      { x: cx - n, y: b },
      { x, y: b },
    ];
  }

  if (silhouette === "arch") {
    const ch = Math.max(c * 1.1, w * 0.24);
    return cornerChamfer(x, y, r, b, {
      tl: tlOpen ? ch : 0,
      tr: trOpen ? ch : 0,
      br: brOpen ? c * 0.3 : 0,
      bl: blOpen ? c * 0.3 : 0,
    });
  }

  if (silhouette === "shield") {
    const topC = c * 0.4;
    const botC = Math.max(c * 1.3, w * 0.26);
    return cornerChamfer(x, y, r, b, {
      tl: tlOpen ? topC : 0,
      tr: trOpen ? topC : 0,
      br: brOpen ? botC : 0,
      bl: blOpen ? botC : 0,
    });
  }

  if (silhouette === "cut-top") {
    const topC = Math.max(c * 1.2, w * 0.22);
    return cornerChamfer(x, y, r, b, {
      tl: tlOpen ? topC : 0,
      tr: trOpen ? topC : 0,
      br: brOpen ? c * 0.45 : 0,
      bl: blOpen ? c * 0.45 : 0,
    });
  }

  // `octagon`, `chamfer`, and connected fallbacks for `diamond`/`hexagon`/`cross-block`/`notched`.
  const ch = silhouette === "octagon" ? Math.min(w, h) * 0.24 : Math.max(c * 0.9, w * 0.16);
  return cornerChamfer(x, y, r, b, {
    tl: tlOpen ? ch : 0,
    tr: trOpen ? ch : 0,
    br: brOpen ? ch : 0,
    bl: blOpen ? ch : 0,
  });
}

function cornerChamfer(
  x: number,
  y: number,
  r: number,
  b: number,
  cut: { tl: number; tr: number; br: number; bl: number },
): Point[] {
  const pts: Point[] = [];
  if (cut.tl > 0) {
    pts.push({ x: x + cut.tl, y });
  } else {
    pts.push({ x, y });
  }
  if (cut.tr > 0) {
    pts.push({ x: r - cut.tr, y }, { x: r, y: y + cut.tr });
  } else {
    pts.push({ x: r, y });
  }
  if (cut.br > 0) {
    pts.push({ x: r, y: b - cut.br }, { x: r - cut.br, y: b });
  } else {
    pts.push({ x: r, y: b });
  }
  if (cut.bl > 0) {
    pts.push({ x: x + cut.bl, y: b }, { x, y: b - cut.bl });
  } else {
    pts.push({ x, y: b });
  }
  if (cut.tl > 0) pts.push({ x, y: y + cut.tl });
  return pts;
}

/**
 * Generates crisp flat-vector inner motif polylines centered within `[0.28..0.72]`
 * of a cell so the motif never collides with edge seams or cell borders.
 */
export function motifStrokes(
  motif: TileMotif,
  origin: Point,
  size: number,
): readonly Polyline[] {
  if (motif === "none") return [];
  const p = (u: number, v: number): Point => ({
    x: origin.x + u * size,
    y: origin.y + v * size,
  });
  switch (motif) {
    case "ring":
      return [
        [
          p(0.36, 0.3),
          p(0.64, 0.3),
          p(0.7, 0.36),
          p(0.7, 0.64),
          p(0.64, 0.7),
          p(0.36, 0.7),
          p(0.3, 0.64),
          p(0.3, 0.36),
          p(0.36, 0.3),
        ],
      ];
    case "diamond":
      return [[p(0.5, 0.28), p(0.72, 0.5), p(0.5, 0.72), p(0.28, 0.5), p(0.5, 0.28)]];
    case "cross":
      return [
        [p(0.32, 0.32), p(0.68, 0.68)],
        [p(0.68, 0.32), p(0.32, 0.68)],
      ];
    case "bars-h":
      return [
        [p(0.29, 0.36), p(0.71, 0.36)],
        [p(0.29, 0.5), p(0.71, 0.5)],
        [p(0.29, 0.64), p(0.71, 0.64)],
      ];
    case "bars-v":
      return [
        [p(0.36, 0.29), p(0.36, 0.71)],
        [p(0.5, 0.29), p(0.5, 0.71)],
        [p(0.64, 0.29), p(0.64, 0.71)],
      ];
    case "chevron-up":
      return [
        [p(0.3, 0.52), p(0.5, 0.31), p(0.7, 0.52)],
        [p(0.3, 0.68), p(0.5, 0.47), p(0.7, 0.68)],
      ];
    case "chevron-down":
      return [
        [p(0.3, 0.32), p(0.5, 0.53), p(0.7, 0.32)],
        [p(0.3, 0.48), p(0.5, 0.69), p(0.7, 0.48)],
      ];
    case "triangle":
      return [[p(0.5, 0.29), p(0.72, 0.69), p(0.28, 0.69), p(0.5, 0.29)]];
    case "star4":
      return [
        [p(0.5, 0.28), p(0.5, 0.72)],
        [p(0.28, 0.5), p(0.72, 0.5)],
        [p(0.36, 0.36), p(0.64, 0.64)],
        [p(0.64, 0.36), p(0.36, 0.64)],
      ];
    case "split-diag":
      return [
        [p(0.3, 0.7), p(0.7, 0.3)],
        [p(0.3, 0.48), p(0.48, 0.3)],
        [p(0.52, 0.7), p(0.7, 0.52)],
      ];
    case "frame":
      return [
        [p(0.3, 0.3), p(0.7, 0.3), p(0.7, 0.7), p(0.3, 0.7), p(0.3, 0.3)],
        [p(0.44, 0.44), p(0.56, 0.44), p(0.56, 0.56), p(0.44, 0.56), p(0.44, 0.44)],
      ];
    case "corners":
      return [
        [p(0.29, 0.41), p(0.29, 0.29), p(0.41, 0.29)],
        [p(0.59, 0.29), p(0.71, 0.29), p(0.71, 0.41)],
        [p(0.71, 0.59), p(0.71, 0.71), p(0.59, 0.71)],
        [p(0.41, 0.71), p(0.29, 0.71), p(0.29, 0.59)],
      ];
    case "zigzag":
      return [
        [p(0.28, 0.44), p(0.39, 0.31), p(0.5, 0.44), p(0.61, 0.31), p(0.72, 0.44)],
        [p(0.28, 0.67), p(0.39, 0.54), p(0.5, 0.67), p(0.61, 0.54), p(0.72, 0.67)],
      ];
    case "bowtie":
      return [[p(0.3, 0.33), p(0.3, 0.67), p(0.7, 0.33), p(0.7, 0.67), p(0.3, 0.33)]];
    case "hourglass":
      return [[p(0.32, 0.3), p(0.68, 0.3), p(0.32, 0.7), p(0.68, 0.7), p(0.32, 0.3)]];
    case "hex-inner":
      return [
        [
          p(0.4, 0.3),
          p(0.6, 0.3),
          p(0.71, 0.5),
          p(0.6, 0.7),
          p(0.4, 0.7),
          p(0.29, 0.5),
          p(0.4, 0.3),
        ],
      ];
    case "plus-hollow":
      return [
        [p(0.43, 0.28), p(0.57, 0.28), p(0.57, 0.43), p(0.72, 0.43), p(0.72, 0.57)],
        [p(0.72, 0.57), p(0.57, 0.57), p(0.57, 0.72), p(0.43, 0.72), p(0.43, 0.57)],
        [p(0.43, 0.57), p(0.28, 0.57), p(0.28, 0.43), p(0.43, 0.43), p(0.43, 0.28)],
      ];
  }
}

/**
 * Generates clean flat-vector material accent strokes inside `rect`.
 * Keeps the visual treatment minimal and crisp on small mobile displays.
 */
export function materialStrokes(
  material: TileMaterial,
  rect: Rect,
  size: number,
  shape: "square" | "hex" = "square",
): MaterialStrokeGroup {
  if (shape === "hex") {
    return hexMaterialStrokes(material, rect, size);
  }
  const inset = size * 0.16;
  const band = Math.max(1, size * 0.16);
  switch (material) {
    case "matte":
      return { highlight: [], seam: [] };
    case "gloss":
      return {
        highlight: [
          [
            { x: rect.x + inset, y: rect.y + band },
            { x: rect.x + rect.w - inset, y: rect.y + band },
          ],
        ],
        seam: [],
      };
    case "framed":
      return {
        highlight: [
          [
            { x: rect.x + size * 0.12, y: rect.y + rect.h - size * 0.12 },
            { x: rect.x + size * 0.12, y: rect.y + size * 0.12 },
            { x: rect.x + rect.w - size * 0.12, y: rect.y + size * 0.12 },
          ],
        ],
        seam: [
          [
            { x: rect.x + rect.w - size * 0.12, y: rect.y + size * 0.12 },
            { x: rect.x + rect.w - size * 0.12, y: rect.y + rect.h - size * 0.12 },
            { x: rect.x + size * 0.12, y: rect.y + rect.h - size * 0.12 },
          ],
        ],
      };
    case "striped":
      return {
        highlight: [
          [
            { x: rect.x + size * 0.18, y: rect.y + size * 0.22 },
            { x: rect.x + size * 0.34, y: rect.y + size * 0.1 },
          ],
          [
            { x: rect.x + rect.w - size * 0.34, y: rect.y + rect.h - size * 0.1 },
            { x: rect.x + rect.w - size * 0.18, y: rect.y + rect.h - size * 0.22 },
          ],
        ],
        seam: [],
      };
    case "beveled":
      return {
        highlight: [
          [
            { x: rect.x + inset, y: rect.y + band },
            { x: rect.x + rect.w - inset, y: rect.y + band },
          ],
        ],
        seam: [
          [
            { x: rect.x + inset, y: rect.y + rect.h - size * 0.13 },
            { x: rect.x + rect.w - inset, y: rect.y + rect.h - size * 0.13 },
          ],
        ],
      };
    case "blueprint":
      return {
        highlight: [
          [
            { x: rect.x + size * 0.14, y: rect.y + size * 0.14 },
            { x: rect.x + size * 0.26, y: rect.y + size * 0.14 },
          ],
          [
            { x: rect.x + rect.w - size * 0.26, y: rect.y + size * 0.14 },
            { x: rect.x + rect.w - size * 0.14, y: rect.y + size * 0.14 },
          ],
        ],
        seam: [
          [
            { x: rect.x + size * 0.14, y: rect.y + rect.h - size * 0.14 },
            { x: rect.x + size * 0.26, y: rect.y + rect.h - size * 0.14 },
          ],
          [
            { x: rect.x + rect.w - size * 0.26, y: rect.y + rect.h - size * 0.14 },
            { x: rect.x + rect.w - size * 0.14, y: rect.y + rect.h - size * 0.14 },
          ],
        ],
      };
  }
}

/**
 * Generates clean flat-vector material accent strokes strictly inside the isolated
 * flat-top hexagon polygon (`composeHexBody`), keeping clear of the angled diagonal
 * edges even after accounting for stroke half-width (`~0.0225 * size`).
 */
function hexMaterialStrokes(
  material: TileMaterial,
  rect: Rect,
  size: number,
): MaterialStrokeGroup {
  const r = rect.x + rect.w;
  const b = rect.y + rect.h;
  switch (material) {
    case "matte":
      return { highlight: [], seam: [] };
    case "gloss":
      return {
        highlight: [
          [
            { x: rect.x + size * 0.24, y: rect.y + size * 0.12 },
            { x: r - size * 0.24, y: rect.y + size * 0.12 },
          ],
        ],
        seam: [],
      };
    case "framed": {
      const hx = rect.x + size * 0.1;
      const hr = r - size * 0.1;
      const hy = rect.y + size * 0.1;
      const hb = b - size * 0.1;
      const hcy = rect.y + rect.h / 2;
      const hedge = (hr - hx) * 0.25;
      return {
        highlight: [
          [
            { x: hx, y: hcy },
            { x: hx + hedge, y: hy },
            { x: hr - hedge, y: hy },
            { x: hr, y: hcy },
          ],
        ],
        seam: [
          [
            { x: hr, y: hcy },
            { x: hr - hedge, y: hb },
            { x: hx + hedge, y: hb },
            { x: hx, y: hcy },
          ],
        ],
      };
    }
    case "striped":
      return {
        highlight: [
          [
            { x: rect.x + size * 0.24, y: rect.y + size * 0.24 },
            { x: rect.x + size * 0.36, y: rect.y + size * 0.12 },
          ],
          [
            { x: r - size * 0.36, y: b - size * 0.12 },
            { x: r - size * 0.24, y: b - size * 0.24 },
          ],
        ],
        seam: [],
      };
    case "beveled":
      return {
        highlight: [
          [
            { x: rect.x + size * 0.24, y: rect.y + size * 0.12 },
            { x: r - size * 0.24, y: rect.y + size * 0.12 },
          ],
        ],
        seam: [
          [
            { x: rect.x + size * 0.24, y: b - size * 0.12 },
            { x: r - size * 0.24, y: b - size * 0.12 },
          ],
        ],
      };
    case "blueprint":
      return {
        highlight: [
          [
            { x: rect.x + size * 0.23, y: rect.y + size * 0.11 },
            { x: rect.x + size * 0.33, y: rect.y + size * 0.11 },
          ],
          [
            { x: r - size * 0.33, y: rect.y + size * 0.11 },
            { x: r - size * 0.23, y: rect.y + size * 0.11 },
          ],
        ],
        seam: [
          [
            { x: rect.x + size * 0.23, y: b - size * 0.11 },
            { x: rect.x + size * 0.33, y: b - size * 0.11 },
          ],
          [
            { x: r - size * 0.33, y: b - size * 0.11 },
            { x: r - size * 0.23, y: b - size * 0.11 },
          ],
        ],
      };
  }
}

/** Deterministic fallback base tile for keys without an explicit catalog entry. */
export function deterministicBaseTile(artKey: string, kind: Kind): BaseTileSpec {
  let h = 2166136261;
  const seed = artKey === "" ? kind.name : artKey;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const u = h >>> 0;
  const sil = TILE_SILHOUETTES[u % TILE_SILHOUETTES.length]!;
  const mot =
    kind.role === "colour"
      ? TILE_MOTIFS[1 + ((u >>> 6) % (TILE_MOTIFS.length - 1))]!
      : "none";
  const mat = TILE_MATERIALS[(u >>> 12) % TILE_MATERIALS.length]!;
  return {
    silhouette: kind.role === "grey" ? "chamfer" : sil,
    motif: mot,
    material: mat,
    schema: kind.role === "grass" ? "single" : "schema16",
    theme: "neutral",
  };
}

/**
 * Assigns a `BaseTileSpec` to every kind in a level while guaranteeing zero
 * `(silhouette, motif)` collisions across all colour kinds (up to 216 unique pairs).
 *
 * Each kind keeps its authored base spec when unoccupied. If two kinds in the same
 * level collide, the later one rotates deterministically to the next unused
 * `(silhouette, motif)` pair so even `bonimali.ld` (42) and `bunt.ld` (153) remain
 * readable by shape alone.
 */
export function assignLevelTileSpecs(
  kinds: readonly Kind[],
  resolveBase: (artKey: string, kind: Kind) => BaseTileSpec,
): readonly BaseTileSpec[] {
  const used = new Set<string>();
  const out: BaseTileSpec[] = [];

  for (let i = 0; i < kinds.length; i++) {
    const kind = kinds[i]!;
    const base = resolveBase(kind.artKey, kind);
    if (kind.role !== "colour") {
      out.push(base);
      continue;
    }

    const startKey = shapePairKey(base);
    if (!used.has(startKey) && base.motif !== "none") {
      used.add(startKey);
      out.push(base);
      continue;
    }
    if (!used.has(startKey) && kinds.length <= 2) {
      used.add(startKey);
      out.push(base);
      continue;
    }

    // Rotate deterministically through non-empty motifs first, then `"none"`.
    const startSil = TILE_SILHOUETTES.indexOf(base.silhouette);
    const startMot = Math.max(1, TILE_MOTIFS.indexOf(base.motif));
    let chosen: BaseTileSpec = base;
    let found = false;

    for (let step = 0; step < MAX_UNIQUE_SHAPES; step++) {
      const mIdx = (startMot + Math.floor(step / TILE_SILHOUETTES.length)) % TILE_MOTIFS.length;
      const sIdx = (startSil + step) % TILE_SILHOUETTES.length;
      const candidate: BaseTileSpec = {
        ...base,
        silhouette: TILE_SILHOUETTES[sIdx]!,
        motif: TILE_MOTIFS[mIdx]!,
      };
      const key = shapePairKey(candidate);
      if (!used.has(key) && (candidate.motif !== "none" || step >= MAX_UNIQUE_SHAPES - 12)) {
        used.add(key);
        chosen = candidate;
        found = true;
        break;
      }
    }

    if (!found) used.add(shapePairKey(chosen));
    out.push(chosen);
  }

  return out;
}
