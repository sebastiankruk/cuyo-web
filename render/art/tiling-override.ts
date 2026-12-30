// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Per-level art override registry for tessellation levels (`kacheln4`, `kacheln6`,
 * `kacheln5`, `kachelnR`) — task 8.4.
 *
 * Generic neighbour-mask compositors (`schema16`..`schemaHex8`) cannot represent
 * tiling levels because their Cual code packs multi-coloured sub-cell facets and
 * shifted checkerboard frames into large sprite sheets driven by custom variables
 * (`verschiebung`, `dreieck_unten`, `quadrat_links`, etc.). See
 * `docs/art-tiling-spike.md` for the recorded spike outcome.
 */

import type { Point, Rect } from "../geometry.ts";
import type { Polyline } from "./base-tile.ts";

export type TilingOverrideKind =
  | "square-facet"
  | "square-frame"
  | "square-fall"
  | "hex-facet"
  | "hex-frame"
  | "pent-facet"
  | "pent-frame"
  | "rhomb-facet"
  | "rhomb-frame";

export interface TilingOverrideEntry {
  readonly kind: TilingOverrideKind;
  readonly iconCount: number;
}

export interface TilingGeometry {
  readonly facets: readonly Polyline[];
  readonly accentIndex: number;
}

/** Explicit override entries for tiling picture keys. */
export const TILING_OVERRIDES: Readonly<Record<string, TilingOverrideEntry>> = {
  "mkaViereckKacheln.xpm": { kind: "square-facet", iconCount: 70 },
  "mkaViereckRahmen.xpm": { kind: "square-frame", iconCount: 8 },
  "mkaViereckFall.xpm": { kind: "square-fall", iconCount: 7 },
  "mkaSechseckKacheln.xpm": { kind: "hex-facet", iconCount: 42 },
  "mkaSechseckRahmen.xpm": { kind: "hex-frame", iconCount: 4 },
  "mkaFuenfeckKacheln.xpm": { kind: "pent-facet", iconCount: 84 },
  "mkaFuenfeckRahmen.xpm": { kind: "pent-frame", iconCount: 36 },
  "mkaFuenfeckFall.xpm": { kind: "square-fall", iconCount: 7 },
  "mkaRhombusKacheln.xpm": { kind: "rhomb-facet", iconCount: 42 },
  "mkaRhombusLeer.xpm": { kind: "rhomb-frame", iconCount: 6 },
  "mkaRhombusFall.xpm": { kind: "square-fall", iconCount: 21 },
};

export function hasTilingOverride(artKey: string): boolean {
  return Object.hasOwn(TILING_OVERRIDES, artKey);
}

/**
 * Generates geometric tessellation polylines for a tiling override `(artKey, pos, quarter)`.
 * Returns `null` if `artKey` is not registered or `pos` is genuinely out of range.
 */
export function resolveTilingOverride(
  artKey: string,
  pos: number,
  rect: Rect,
): TilingGeometry | null {
  const entry = TILING_OVERRIDES[artKey];
  if (entry === undefined) return null;
  if (!Number.isInteger(pos) || pos < 0 || pos >= entry.iconCount) return null;

  const { x, y, w, h } = rect;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const r = x + w;
  const b = y + h;
  const p = (px: number, py: number): Point => ({ x: px, y: py });

  switch (entry.kind) {
    case "square-facet": {
      const sub = pos % 10;
      const accentIndex = Math.floor(pos / 10);
      if (sub === 7 || sub === 2) {
        return {
          accentIndex,
          facets: [[p(x, cy), p(cx, y), p(r, cy), p(cx, b), p(x, cy)]],
        };
      }
      const tri =
        sub < 4
          ? [p(x, y), p(r, y), p(cx, cy), p(x, y)]
          : [p(x, b), p(r, b), p(cx, cy), p(x, b)];
      return { accentIndex, facets: [tri] };
    }
    case "square-frame":
    case "pent-frame":
    case "rhomb-frame": {
      const diag = pos % 2 === 0;
      return {
        accentIndex: pos,
        facets: diag
          ? [[p(x, y), p(r, b)]]
          : [[p(r, y), p(x, b)]],
      };
    }
    case "hex-facet": {
      const sub = pos % 6;
      const accentIndex = Math.floor(pos / 6);
      if (sub === 0) {
        return {
          accentIndex,
          facets: [
            [
              p(x + w * 0.25, y),
              p(r - w * 0.25, y),
              p(r, cy),
              p(r - w * 0.25, b),
              p(x + w * 0.25, b),
              p(x, cy),
              p(x + w * 0.25, y),
            ],
          ],
        };
      }
      return {
        accentIndex,
        facets: [[p(x + w * 0.15, cy), p(cx, y + h * 0.15), p(r - w * 0.15, cy)]],
      };
    }
    case "hex-frame":
      return {
        accentIndex: pos,
        facets: [
          [p(x + w * 0.25, y), p(r - w * 0.25, y)],
          [p(x + w * 0.25, b), p(r - w * 0.25, b)],
        ],
      };
    case "pent-facet":
    case "rhomb-facet":
      return {
        accentIndex: pos % 5,
        facets: [[p(cx, y + h * 0.1), p(r - w * 0.1, cy), p(cx, b - h * 0.1), p(x + w * 0.1, cy)]],
      };
    case "square-fall":
      return {
        accentIndex: pos,
        facets: [[p(x + w * 0.22, y + h * 0.22), p(r - w * 0.22, b - h * 0.22)]],
      };
  }
}
