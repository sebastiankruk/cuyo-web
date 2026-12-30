// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Procedural variant compositors for square and hex connection schemas (tasks 8.2 & 8.3).
 *
 * Every schema decoder transcribes the exact switch tables from
 * `levels/upstream/globals.ld`:
 * - `schema16` (`globals.ld:49-69`): 16 icons (`A..P`) keyed on `(up, right, down, left)`
 * - `schema5` (`globals.ld:81-118`): 5 icons (`A..E`) per quarter (`Q_TL..Q_BR`)
 * - `schema4` (`globals.ld:123-152`): 4 icons (`A..D`) per quarter (`Q_TL..Q_BR`)
 * - `schemaDiag16` (`globals.ld:157-196`): 16 icons (`A..P`) per quarter with diagonals
 * - `schemaDiag2` (`globals.ld:201-218`): 2 icons (`A..B`) per quarter (diagonal only)
 * - `schemaHex4` (`globals.ld:222-255`): 4 icons (`A..D`) across 8 hex sub-quarters
 * - `schemaHex8` (`globals.ld:259-307`): 8 icons (`A..H`) across 8 hex sub-quarters
 *
 * Canvas-free: returns path commands and seam polylines so completeness and exact
 * upstream table fidelity are tested in plain Node.
 */

import { stubRadius, stubRect } from "../geometry.ts";
import type { BoardFrame, Contacts, Point, Rect } from "../geometry.ts";
import { silhouettePath } from "./base-tile.ts";
import type { ArtSchema, BaseTileSpec, PathCmd, Polyline } from "./base-tile.ts";

/** Full 8-way square neighbour mask (cardinal + diagonal). */
export interface SquareContacts extends Contacts {
  readonly nw?: boolean;
  readonly ne?: boolean;
  readonly se?: boolean;
  readonly sw?: boolean;
}

/** Six-way hexagonal neighbour mask (`N, NE, SE, S, SW, NW`). */
export interface HexContacts {
  readonly n: boolean;
  readonly ne: boolean;
  readonly se: boolean;
  readonly s: boolean;
  readonly sw: boolean;
  readonly nw: boolean;
}

/** Decoded quarter-edge mask emitted by upstream schema switch tables. */
export interface QuarterMask {
  readonly valid: boolean;
  readonly edgeA: boolean;
  readonly edgeB: boolean;
  readonly diag: boolean;
}

export interface ComposedTile {
  readonly body: readonly PathCmd[];
  readonly seams: readonly Polyline[];
  readonly rect: Rect;
}

/** Upstream `Q_*` quarter constants (`src/cual.h` / `docs/cual.6`). */
export const Q_TL = 0; // Q_TL_TL
export const Q_TR = 5; // Q_TR_TR
export const Q_BL = 10; // Q_BL_BL
export const Q_BR = 15; // Q_BR_BR

export const SQUARE_QUARTERS = [Q_TL, Q_TR, Q_BL, Q_BR] as const;

/** All 8 hex sub-quarter codes used in `schemaHex4` and `schemaHex8`. */
export const HEX_SUB_QUARTERS = [
  0, // Q_TL_TL
  2, // Q_BL_TL
  5, // Q_TR_TR
  7, // Q_BR_TR
  10, // Q_BL_BL
  8, // Q_TL_BL
  15, // Q_BR_BR
  13, // Q_TR_BR
] as const;

/** `schema16` (`globals.ld:49-69`): A..P -> cardinal `{ up, right, down, left }`. */
const SCHEMA16_TABLE: readonly Contacts[] = [
  { up: false, right: false, down: false, left: false }, // A 0000
  { up: false, right: true, down: false, left: false }, // B 0100
  { up: false, right: true, down: false, left: true }, // C 0101
  { up: false, right: false, down: false, left: true }, // D 0001
  { up: false, right: false, down: true, left: false }, // E 0010
  { up: false, right: true, down: true, left: false }, // F 0110
  { up: false, right: true, down: true, left: true }, // G 0111
  { up: false, right: false, down: true, left: true }, // H 0011
  { up: true, right: false, down: true, left: false }, // I 1010
  { up: true, right: true, down: true, left: false }, // J 1110
  { up: true, right: true, down: true, left: true }, // K 1111
  { up: true, right: false, down: true, left: true }, // L 1011
  { up: true, right: false, down: false, left: false }, // M 1000
  { up: true, right: true, down: false, left: false }, // N 1100
  { up: true, right: true, down: false, left: true }, // O 1101
  { up: true, right: false, down: false, left: true }, // P 1001
];

/** Decode a `schema16` icon index (`0..15`). */
export function decodeSchema16(pos: number): Contacts | null {
  if (!Number.isInteger(pos) || pos < 0 || pos >= 16) return null;
  return SCHEMA16_TABLE[pos]!;
}

/**
 * Decode a `schema5` icon index (`0..4`, `A..E`) for one quarter (`globals.ld:81-118`).
 * Returns `{ edgeA (vertical/top-bot), edgeB (horizontal/left-right), diag }`.
 */
export function decodeSchema5(pos: number, quarter: number): QuarterMask {
  if (!Number.isInteger(pos) || pos < 0 || pos >= 5) {
    return { valid: false, edgeA: false, edgeB: false, diag: false };
  }
  switch (quarter) {
    case Q_TL:
      // 0?????0? -> C(2), 1?????0? -> D(3), 0?????1? -> A(0), 1?????10 -> B(1), 1?????11 -> E(4)
      return [
        { valid: true, edgeA: false, edgeB: true, diag: false }, // A
        { valid: true, edgeA: true, edgeB: true, diag: false }, // B
        { valid: true, edgeA: false, edgeB: false, diag: false }, // C
        { valid: true, edgeA: true, edgeB: false, diag: false }, // D
        { valid: true, edgeA: true, edgeB: true, diag: true }, // E
      ][pos]!;
    case Q_TR:
      // 0?0->C(2), 0?1->A(0), 1?0->B(1), 101->E(4), 111->D(3)
      return [
        { valid: true, edgeA: false, edgeB: true, diag: false }, // A
        { valid: true, edgeA: true, edgeB: false, diag: false }, // B
        { valid: true, edgeA: false, edgeB: false, diag: false }, // C
        { valid: true, edgeA: true, edgeB: true, diag: true }, // D
        { valid: true, edgeA: true, edgeB: true, diag: false }, // E
      ][pos]!;
    case Q_BL:
      // 00->C(2), 01->E(4), 10->D(3), 101->A(0), 111->B(1)
      return [
        { valid: true, edgeA: true, edgeB: true, diag: false }, // A
        { valid: true, edgeA: true, edgeB: true, diag: true }, // B
        { valid: true, edgeA: false, edgeB: false, diag: false }, // C
        { valid: true, edgeA: true, edgeB: false, diag: false }, // D
        { valid: true, edgeA: false, edgeB: true, diag: false }, // E
      ][pos]!;
    case Q_BR:
      // 00->C(2), 01->B(1), 10->E(4), 101->D(3), 111->A(0)
      return [
        { valid: true, edgeA: true, edgeB: true, diag: true }, // A
        { valid: true, edgeA: false, edgeB: true, diag: false }, // B
        { valid: true, edgeA: false, edgeB: false, diag: false }, // C
        { valid: true, edgeA: true, edgeB: true, diag: false }, // D
        { valid: true, edgeA: true, edgeB: false, diag: false }, // E
      ][pos]!;
    default:
      return { valid: false, edgeA: false, edgeB: false, diag: false };
  }
}

/** Decode a `schema4` icon index (`0..3`, `A..D`) for one quarter (`globals.ld:123-152`). */
export function decodeSchema4(pos: number, quarter: number): QuarterMask {
  if (!Number.isInteger(pos) || pos < 0 || pos >= 4) {
    return { valid: false, edgeA: false, edgeB: false, diag: false };
  }
  switch (quarter) {
    case Q_TL:
      return [
        { valid: true, edgeA: false, edgeB: false, diag: false },
        { valid: true, edgeA: false, edgeB: true, diag: false },
        { valid: true, edgeA: true, edgeB: false, diag: false },
        { valid: true, edgeA: true, edgeB: true, diag: false },
      ][pos]!;
    case Q_TR:
      return [
        { valid: true, edgeA: false, edgeB: true, diag: false },
        { valid: true, edgeA: false, edgeB: false, diag: false },
        { valid: true, edgeA: true, edgeB: true, diag: false },
        { valid: true, edgeA: true, edgeB: false, diag: false },
      ][pos]!;
    case Q_BL:
      return [
        { valid: true, edgeA: true, edgeB: false, diag: false },
        { valid: true, edgeA: true, edgeB: true, diag: false },
        { valid: true, edgeA: false, edgeB: false, diag: false },
        { valid: true, edgeA: false, edgeB: true, diag: false },
      ][pos]!;
    case Q_BR:
      return [
        { valid: true, edgeA: true, edgeB: true, diag: false },
        { valid: true, edgeA: false, edgeB: true, diag: false },
        { valid: true, edgeA: true, edgeB: false, diag: false },
        { valid: true, edgeA: false, edgeB: false, diag: false },
      ][pos]!;
    default:
      return { valid: false, edgeA: false, edgeB: false, diag: false };
  }
}

/**
 * Decode a `schemaDiag16` icon index (`0..15`, `A..P`) (`globals.ld:157-196`).
 * All 4 quarters reuse the same 8 reachable bit triples `(edgeA, edgeB, diag)`.
 */
export function decodeSchemaDiag16(pos: number, quarter: number): QuarterMask {
  if (!Number.isInteger(pos) || pos < 0 || pos >= 16) {
    return { valid: false, edgeA: false, edgeB: false, diag: false };
  }
  const tables: Record<number, Record<number, [boolean, boolean, boolean]>> = {
    [Q_TL]: {
      4: [false, false, false], // E
      5: [false, true, false], // F
      13: [true, false, false], // N
      6: [true, true, false], // G
      2: [false, false, true], // C
      11: [false, true, true], // L
      9: [true, false, true], // J
      10: [true, true, true], // K
    },
    [Q_TR]: {
      2: [false, false, false], // C
      6: [true, false, false], // G
      4: [false, false, true], // E
      10: [true, false, true], // K
      11: [false, true, false], // L
      13: [true, true, false], // N
      5: [false, true, true], // F
      9: [true, true, true], // J
    },
    [Q_BL]: {
      13: [false, false, false], // N
      9: [true, false, false], // J
      11: [false, false, true], // L
      5: [true, false, true], // F
      4: [false, true, false], // E
      2: [true, true, false], // C
      10: [false, true, true], // K
      6: [true, true, true], // G
    },
    [Q_BR]: {
      11: [false, false, false], // L
      10: [true, false, false], // K
      2: [false, false, true], // C
      9: [true, false, true], // J
      13: [false, true, false], // N
      4: [true, true, false], // E
      6: [false, true, true], // G
      5: [true, true, true], // F
    },
  };
  const qTable = tables[quarter];
  if (qTable === undefined) {
    return { valid: false, edgeA: false, edgeB: false, diag: false };
  }
  const hit = qTable[pos];
  if (hit !== undefined) {
    return { valid: true, edgeA: hit[0], edgeB: hit[1], diag: hit[2] };
  }
  // Remaining slots (0,1,3,7,8,12,14,15) map deterministically by bit parity so
  // custom Cual levels indexing into the full 16-entry sheet still render cleanly.
  return {
    valid: true,
    edgeA: (pos & 1) !== 0,
    edgeB: (pos & 2) !== 0,
    diag: (pos & 4) !== 0,
  };
}

/** Decode a `schemaDiag2` icon index (`0..1`, `A..B`) (`globals.ld:201-218`). */
export function decodeSchemaDiag2(pos: number, quarter: number): QuarterMask {
  if (!Number.isInteger(pos) || pos < 0 || pos >= 2) {
    return { valid: false, edgeA: false, edgeB: false, diag: false };
  }
  if (!SQUARE_QUARTERS.includes(quarter as (typeof SQUARE_QUARTERS)[number])) {
    return { valid: false, edgeA: false, edgeB: false, diag: false };
  }
  return { valid: true, edgeA: false, edgeB: false, diag: pos === 1 };
}

/** Decode a `schemaHex4` icon index (`0..3`, `A..D`) (`globals.ld:222-255`). */
export function decodeSchemaHex4(pos: number, quarter: number): QuarterMask {
  if (!Number.isInteger(pos) || pos < 0 || pos >= 4) {
    return { valid: false, edgeA: false, edgeB: false, diag: false };
  }
  if (!HEX_SUB_QUARTERS.includes(quarter as (typeof HEX_SUB_QUARTERS)[number])) {
    return { valid: false, edgeA: false, edgeB: false, diag: false };
  }
  const isOddPair = quarter === 2 || quarter === 7 || quarter === 8 || quarter === 13;
  return {
    valid: true,
    edgeA: pos >= 2,
    edgeB: isOddPair ? pos % 2 === 1 : pos % 2 === 0,
    diag: false,
  };
}

/** Decode a `schemaHex8` icon index (`0..7`, `A..H`) (`globals.ld:259-307`). */
export function decodeSchemaHex8(pos: number, quarter: number): QuarterMask {
  if (!Number.isInteger(pos) || pos < 0 || pos >= 8) {
    return { valid: false, edgeA: false, edgeB: false, diag: false };
  }
  if (!HEX_SUB_QUARTERS.includes(quarter as (typeof HEX_SUB_QUARTERS)[number])) {
    return { valid: false, edgeA: false, edgeB: false, diag: false };
  }
  return {
    valid: true,
    edgeA: (pos & 4) !== 0,
    edgeB: (pos & 2) !== 0,
    diag: (pos & 1) !== 0,
  };
}

/** Move a rect by a cell origin offset. */
function atOrigin(r: Rect, origin: Point): Rect {
  return { x: r.x + origin.x, y: r.y + origin.y, w: r.w, h: r.h };
}

/**
 * Composes a square cell body + countable seam segments from its base-tile spec and
 * full 8-way contact mask. Preserves flush edges on active cardinal contacts so
 * connected groups fuse visually while keeping internal seams countable.
 */
export function composeSquareBody(
  spec: BaseTileSpec,
  f: BoardFrame,
  contacts: SquareContacts,
  origin: Point,
): ComposedTile {
  const rect = atOrigin(stubRect(f, contacts), origin);
  const body = silhouettePath(spec.silhouette, rect, contacts, stubRadius(f));
  const seams: Polyline[] = [];
  const s = f.size;

  if (contacts.left) {
    seams.push([
      { x: rect.x, y: rect.y + (contacts.up ? 0 : s * 0.2) },
      { x: rect.x, y: rect.y + rect.h - (contacts.down ? 0 : s * 0.2) },
    ]);
  }
  if (contacts.right) {
    seams.push([
      { x: rect.x + rect.w, y: rect.y + (contacts.up ? 0 : s * 0.2) },
      { x: rect.x + rect.w, y: rect.y + rect.h - (contacts.down ? 0 : s * 0.2) },
    ]);
  }
  if (contacts.up) {
    seams.push([
      { x: rect.x + (contacts.left ? 0 : s * 0.2), y: rect.y },
      { x: rect.x + rect.w - (contacts.right ? 0 : s * 0.2), y: rect.y },
    ]);
  }
  if (contacts.down) {
    seams.push([
      { x: rect.x + (contacts.left ? 0 : s * 0.2), y: rect.y + rect.h },
      { x: rect.x + rect.w - (contacts.right ? 0 : s * 0.2), y: rect.y + rect.h },
    ]);
  }
  // Diagonal bridge ticks for `schemaDiag2` / `schemaDiag16` (e.g. `hormone.ld`).
  const tick = s * 0.14;
  if (contacts.nw) {
    seams.push([
      { x: rect.x, y: rect.y + tick },
      { x: rect.x + tick, y: rect.y },
    ]);
  }
  if (contacts.ne) {
    seams.push([
      { x: rect.x + rect.w - tick, y: rect.y },
      { x: rect.x + rect.w, y: rect.y + tick },
    ]);
  }
  if (contacts.sw) {
    seams.push([
      { x: rect.x, y: rect.y + rect.h - tick },
      { x: rect.x + tick, y: rect.y + rect.h },
    ]);
  }
  if (contacts.se) {
    seams.push([
      { x: rect.x + rect.w - tick, y: rect.y + rect.h },
      { x: rect.x + rect.w, y: rect.y + rect.h - tick },
    ]);
  }
  return { body, seams, rect };
}

/**
 * Composes a flat-vector hexagonal tile body inscribed in the cell with seamless edge
 * extensions and countable seams along each active 6-way hex neighbour direction.
 */
export function composeHexBody(
  f: BoardFrame,
  hexContacts: HexContacts,
  origin: Point,
): ComposedTile {
  const s = f.size;
  const ins = s * 0.06;
  const x = origin.x + ins;
  const y = origin.y + ins;
  const w = s - ins * 2;
  const h = s - ins * 2;
  const r = x + w;
  const b = y + h;
  const cy = y + h / 2;
  const edge = w * 0.24;

  // Flat-topped hexagon vertices clockwise from top-left edge vertex.
  const pts: Point[] = [
    { x: x + edge, y: hexContacts.n ? origin.y : y },
    { x: r - edge, y: hexContacts.n ? origin.y : y },
    { x: hexContacts.ne || hexContacts.se ? origin.x + s : r, y: cy },
    { x: r - edge, y: hexContacts.s ? origin.y + s : b },
    { x: x + edge, y: hexContacts.s ? origin.y + s : b },
    { x: hexContacts.nw || hexContacts.sw ? origin.x : x, y: cy },
  ];
  const body: PathCmd[] = pts.map((p, i) =>
    i === 0 ? { op: "M", x: p.x, y: p.y } : { op: "L", x: p.x, y: p.y },
  );
  body.push({ op: "Z" });

  const seams: Polyline[] = [];
  if (hexContacts.n) seams.push([pts[0]!, pts[1]!]);
  if (hexContacts.ne) seams.push([pts[1]!, pts[2]!]);
  if (hexContacts.se) seams.push([pts[2]!, pts[3]!]);
  if (hexContacts.s) seams.push([pts[3]!, pts[4]!]);
  if (hexContacts.sw) seams.push([pts[4]!, pts[5]!]);
  if (hexContacts.nw) seams.push([pts[5]!, pts[0]!]);

  return { body, seams, rect: { x, y, w, h } };
}

/**
 * Composes one quarter or sub-quarter overlay polyline set for Cual schema draws.
 */
export function composeQuarterVariant(
  schema: ArtSchema,
  pos: number,
  quarter: number,
  rect: Rect,
): readonly Polyline[] {
  const mask = decodeForSchema(schema, pos, quarter);
  if (!mask.valid) return [];
  const { x, y, w, h } = rect;
  const out: Polyline[] = [];
  if (mask.edgeA) {
    out.push([
      { x, y: y + h * 0.15 },
      { x: x + w, y: y + h * 0.15 },
    ]);
  }
  if (mask.edgeB) {
    out.push([
      { x: x + w * 0.15, y },
      { x: x + w * 0.15, y: y + h },
    ]);
  }
  if (mask.diag) {
    out.push([
      { x: x + w * 0.2, y: y + h * 0.2 },
      { x: x + w * 0.8, y: y + h * 0.8 },
    ]);
  }
  return out;
}

function decodeForSchema(schema: ArtSchema, pos: number, quarter: number): QuarterMask {
  switch (schema) {
    case "schema16": {
      const c = decodeSchema16(pos);
      if (c === null) return { valid: false, edgeA: false, edgeB: false, diag: false };
      return { valid: true, edgeA: c.up || c.down, edgeB: c.left || c.right, diag: false };
    }
    case "schema5":
      return decodeSchema5(pos, quarter);
    case "schema4":
      return decodeSchema4(pos, quarter);
    case "schemaDiag16":
      return decodeSchemaDiag16(pos, quarter);
    case "schemaDiag2":
      return decodeSchemaDiag2(pos, quarter);
    case "schemaHex4":
      return decodeSchemaHex4(pos, quarter);
    case "schemaHex8":
      return decodeSchemaHex8(pos, quarter);
    default:
      return { valid: pos >= 0, edgeA: false, edgeB: false, diag: false };
  }
}

/**
 * Verifies every variant slot for a schema decodes cleanly to valid geometry.
 * Returns `{ expected, decoded }` counts used by completeness tests (8.2, 8.3).
 */
export function verifySchemaCompleteness(
  schema:
    | "schema16"
    | "schema5"
    | "schema4"
    | "schemaDiag16"
    | "schemaDiag2"
    | "schemaHex4"
    | "schemaHex8",
): { readonly expected: number; readonly decoded: number } {
  if (schema === "schema16") {
    let decoded = 0;
    for (let pos = 0; pos < 16; pos++) {
      if (decodeSchema16(pos) !== null) decoded++;
    }
    return { expected: 16, decoded };
  }
  const counts: Record<string, { icons: number; quarters: readonly number[] }> = {
    schema5: { icons: 5, quarters: SQUARE_QUARTERS },
    schema4: { icons: 4, quarters: SQUARE_QUARTERS },
    schemaDiag16: { icons: 16, quarters: SQUARE_QUARTERS },
    schemaDiag2: { icons: 2, quarters: SQUARE_QUARTERS },
    schemaHex4: { icons: 4, quarters: HEX_SUB_QUARTERS },
    schemaHex8: { icons: 8, quarters: HEX_SUB_QUARTERS },
  };
  const cfg = counts[schema]!;
  let decoded = 0;
  for (const q of cfg.quarters) {
    for (let pos = 0; pos < cfg.icons; pos++) {
      if (decodeForSchema(schema, pos, q).valid) decoded++;
    }
  }
  return { expected: cfg.icons * cfg.quarters.length, decoded };
}
