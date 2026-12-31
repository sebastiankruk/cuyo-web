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
import type { HexContacts } from "./compositor.ts";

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
 *
 * `quarter` matches `VIERTEL_*` destination bits (`< 0` for `Q_ALL`, bit `4` for right half,
 * bit `8` for bottom half) so `hex-facet` seam segments align flush with the flat-top hex
 * edges inside each quarter rather than drawing floating `^` chevrons.
 */
export function resolveTilingOverride(
  artKey: string,
  pos: number,
  rect: Rect,
  quarter = 0,
  hexContacts?: HexContacts,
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
      // `VIERTEL_ALLE = -1`, `VIERTEL_ZR = 4` (right), `VIERTEL_ZU = 8` (bottom).
      const isAll = quarter < 0;
      const isRight = !isAll && (quarter & 4) !== 0;
      const isBottom = !isAll && (quarter & 8) !== 0;
      const seamY = isBottom ? b : y;
      if (hexContacts !== undefined) {
        const edge: keyof HexContacts =
          sub === 1
            ? isAll || !isBottom
              ? "n"
              : "s"
            : isAll || (!isRight && !isBottom)
              ? "nw"
              : isRight && !isBottom
                ? "ne"
                : !isRight && isBottom
                  ? "sw"
                  : "se";
        if (!hexContacts[edge]) {
          return { accentIndex, facets: [] };
        }
        const insY = isAll ? h * 0.06 : h * 0.12;
        const edgeFrac = isAll ? 0.2712 : 0.5424;
        if (sub === 1) {
          const line: Polyline = isAll
            ? [p(x + w * edgeFrac, y), p(r - w * edgeFrac, y)]
            : !isRight
              ? [p(x + w * edgeFrac, seamY), p(r, seamY)]
              : [p(x, seamY), p(r - w * edgeFrac, seamY)];
          return { accentIndex, facets: [line] };
        }
        const topY = hexContacts.n ? y : y + insY;
        const botY = hexContacts.s ? b : b - insY;
        const slope: readonly [Point, Point] = isAll
          ? [p(x, cy), p(x + w * edgeFrac, topY)]
          : !isRight && !isBottom
            ? [p(x, b), p(x + w * edgeFrac, topY)]
            : isRight && !isBottom
              ? [p(r - w * edgeFrac, topY), p(r, b)]
              : !isRight && isBottom
                ? [p(x, y), p(x + w * edgeFrac, botY)]
                : [p(r - w * edgeFrac, botY), p(r, y)];
        if (sub === 2 || sub === 3) {
          return { accentIndex, facets: [slope] };
        }
        const [a, e] = slope;
        const lerp = (t: number): Point => p(a.x + (e.x - a.x) * t, a.y + (e.y - a.y) * t);
        return { accentIndex, facets: [[lerp(0.25), lerp(0.75)]] };
      }
      if (sub === 1) {
        const line: Polyline = isAll
          ? [p(x + w * 0.27, y), p(r - w * 0.27, y)]
          : !isRight
            ? [p(x + w * 0.54, seamY), p(r, seamY)]
            : [p(x, seamY), p(r - w * 0.54, seamY)];
        return { accentIndex, facets: [line] };
      }
      const slope: readonly [Point, Point] = isAll
        ? [p(x, cy), p(x + w * 0.27, y)]
        : !isRight && !isBottom
          ? [p(x, b), p(x + w * 0.54, y)]
          : isRight && !isBottom
            ? [p(r - w * 0.54, y), p(r, b)]
            : !isRight && isBottom
              ? [p(x, y), p(x + w * 0.54, b)]
              : [p(r - w * 0.54, b), p(r, y)];
      if (sub === 2 || sub === 3) {
        return { accentIndex, facets: [slope] };
      }
      const [a, e] = slope;
      const lerp = (t: number): Point => p(a.x + (e.x - a.x) * t, a.y + (e.y - a.y) * t);
      return { accentIndex, facets: [[lerp(0.25), lerp(0.75)]] };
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
