// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Authored base-tile specifications for all long-tail (non-`main`) track keys
 * (task 8.6), completing explicit coverage of all 79 levels across every track
 * and difficulty.
 */

import type {
  ArtSchema,
  BaseTileSpec,
  TileMaterial,
  TileMotif,
  TileSilhouette,
  TileTheme,
} from "./base-tile.ts";

interface LongTailGroup {
  readonly theme: TileTheme;
  readonly schema: ArtSchema;
  readonly material: TileMaterial;
  readonly silhouettes: readonly TileSilhouette[];
  readonly motifs: readonly TileMotif[];
  readonly keys: readonly string[];
}

function sizeSeries(prefix: string): string[] {
  const out: string[] = [];
  for (let sz = 32; sz <= 160; sz += 8) out.push(`${prefix}${sz}.xpm`);
  return out;
}

function letterSeries(prefix: string, last: string): string[] {
  const out: string[] = [];
  for (let c = 65; c <= last.charCodeAt(0); c++) {
    out.push(`${prefix}${String.fromCharCode(c)}.xpm`);
  }
  return out;
}

const LONG_TAIL_GROUPS: readonly LongTailGroup[] = [
  {
    theme: "geometric",
    schema: "schema16",
    material: "striped",
    silhouettes: ["rounded-square", "octagon", "diamond", "chamfer"],
    motifs: ["zigzag", "star4", "ring", "split-diag", "corners"],
    keys: [
      "ibkBunt.xpm", "ibkGruen.xpm", "ibkRot.xpm", "ibkSchnecken.xpm",
      "ibkWolkig.xpm", "ibkBG.xpm", "ibkTintenfleck.xpm", "ibkRahmen.xpm",
    ],
  },
  {
    theme: "organic",
    schema: "single",
    material: "matte",
    silhouettes: ["arch", "rounded-square", "chamfer"],
    motifs: ["bars-h", "frame", "ring"],
    keys: ["mihGarten.xpm", "mihStein.xpm", "mihLoch.xpm"],
  },
  {
    theme: "geometric",
    schema: "schema5",
    material: "blueprint",
    silhouettes: ["chamfer", "cut-top", "rounded-square", "notched"],
    motifs: ["bars-h", "bars-v", "corners", "cross", "chevron-up", "frame"],
    keys: [
      "iaBefehl.xpm", "iaZeug.xpm", "iaAusdruck.xpm", "iaString.xpm",
      "iaZahl.xpm", "iaError.xpm", "iaGrau.xpm",
    ],
  },
  {
    theme: "elemental",
    schema: "schema16",
    material: "gloss",
    silhouettes: ["arch", "shield", "pill", "octagon", "cut-top"],
    motifs: ["chevron-up", "diamond", "ring", "star4", "hourglass", "corners"],
    keys: [
      ...letterSeries("bpPingu", "P"),
      "bpPinguJong.xpm", "bpPinguFall.xpm", "bpIglu.xpm", "bpSchnee.xpm",
      "bpFreezePingu.xpm", "bpFreezeIglu.xpm", "bpFreezeSchnee.xpm", "bpEis.xpm",
    ],
  },
  {
    theme: "arcade",
    schema: "schema16",
    material: "beveled",
    silhouettes: ["rounded-square", "chamfer", "cut-top"],
    motifs: ["frame", "corners", "bars-h"],
    keys: ["btTetris.xpm", "btGrey.xpm", "btScore.xpm"],
  },
  {
    theme: "arcade",
    schema: "single",
    material: "gloss",
    silhouettes: ["rounded-square", "pill", "octagon", "chamfer", "cut-top"],
    motifs: ["ring", "diamond", "frame", "bars-h", "star4", "corners"],
    keys: [
      ...sizeSeries("bxBaer"),
      ...sizeSeries("bxBall"),
      ...sizeSeries("bxBuch"),
      ...sizeSeries("bxLok"),
      ...sizeSeries("bxKlotz"),
    ],
  },
  {
    theme: "geometric",
    schema: "single",
    material: "framed",
    silhouettes: ["rounded-square", "octagon", "chamfer", "diamond"],
    motifs: ["cross", "ring", "chevron-up", "chevron-down", "frame"],
    keys: [
      "mziAlle.xpm", "mseKind.xpm", "mseGG.xpm",
      "mjZeug1.xpm", "mjZeug2.xpm", "mjZeug3.xpm",
      "mjZeug4.xpm", "mjZeug5.xpm", "mjZeug6.xpm",
      "mjPlattform.xpm", "mjNaegel.xpm",
    ],
  },
  {
    theme: "organic",
    schema: "single",
    material: "gloss",
    silhouettes: ["pill", "octagon", "rounded-square", "bevel-hex"],
    motifs: ["ring", "diamond", "hourglass", "bowtie", "frame"],
    keys: [
      "maLidA.xpm", "maLidB.xpm", "maLidC.xpm", "maLidD.xpm",
      "ma1.xpm", "ma2.xpm", "ma3.xpm", "ma4.xpm", "ma5.xpm", "Starr",
    ],
  },
  {
    theme: "geometric",
    schema: "schema16",
    material: "blueprint",
    silhouettes: ["chamfer", "rounded-square", "hexagon", "diamond"],
    motifs: ["corners", "frame", "bars-h", "bars-v", "split-diag", "cross"],
    keys: [
      "mscLeer.xpm", "mscVerbind.xpm",
      "msc1A.xpm", "msc1B.xpm", "msc1C.xpm",
      "msc1AInfo.xpm", "msc1BInfo.xpm", "msc1CInfo.xpm",
      "msc2.xpm", "msc2Info.xpm", "msc3.xpm", "msc3Info.xpm",
      "msc4.xpm", "msc4Info.xpm", "msc5.xpm", "msc5Info.xpm",
      "mscGrasGrau.xpm", "mscGrasGrauInfo.xpm",
    ],
  },
  {
    theme: "elemental",
    schema: "single",
    material: "beveled",
    silhouettes: ["notched", "cross-block", "chamfer", "octagon"],
    motifs: ["zigzag", "bars-h", "bars-v", "frame", "split-diag", "corners"],
    keys: [
      "mflAlles.xpm", "mflKlein.xpm", "mflGrasV.xpm",
      "lrKamin.xpm", "lrEis.xpm", "lrWasser.xpm",
      "lrWasserH.xpm", "lrWasserRH.xpm", "lrOfen.xpm",
    ],
  },
  {
    theme: "sci-fi",
    schema: "single",
    material: "beveled",
    silhouettes: ["shield", "cut-top", "octagon", "rounded-square"],
    motifs: ["chevron-up", "diamond", "ring", "cross", "star4"],
    keys: [
      "lpRed.xpm", "lpYellow.xpm", "lpGreen.xpm", "lpStart.xpm", "lpWhite.xpm",
      "lreAlle.xpm",
      "ltParatrooper.xpm", "ltGray.xpm", "ltCannon.xpm",
    ],
  },
  {
    theme: "arcade",
    schema: "schema4",
    material: "gloss",
    silhouettes: ["arch", "pill", "rounded-square", "chamfer"],
    motifs: ["chevron-up", "ring", "diamond", "frame", "corners", "bowtie"],
    keys: [
      "spPfeil.xpm", "spLabyrinth.xpm", "spPacman.xpm", "spGhost.xpm",
      "spEyes.xpm", "spBlinky.xpm", "spPinky.xpm", "spInkey.xpm", "spClyde.xpm",
      "spPacman2.xpm", "spPacman3.xpm", "spPacman4.xpm", "spPacman5.xpm",
      "spPacman6.xpm", "spPacman7.xpm", "spPacman8.xpm", "spPacman9.xpm",
      "spPacman10.xpm", "spPacman11.xpm",
    ],
  },
  {
    theme: "arcade",
    schema: "single",
    material: "striped",
    silhouettes: ["rounded-square", "pill", "octagon", "chamfer"],
    motifs: ["triangle", "ring", "bars-h", "zigzag", "diamond"],
    keys: [
      "kmPizza.xpm", "kmBier.xpm", "kmSofa.xpm", "kmMuell.xpm", "kmTasse.xpm",
    ],
  },
];

function buildLongTailCatalog(): Readonly<Record<string, BaseTileSpec>> {
  const map: Record<string, BaseTileSpec> = {};
  for (const group of LONG_TAIL_GROUPS) {
    for (let i = 0; i < group.keys.length; i++) {
      const key = group.keys[i]!;
      map[key] = {
        silhouette: group.silhouettes[i % group.silhouettes.length]!,
        motif: group.motifs[i % group.motifs.length]!,
        material: group.material,
        schema: group.schema,
        theme: group.theme,
      };
    }
  }
  return map;
}

/** Explicit authored base-tile specifications for all non-Standard-track keys. */
export const LONG_TAIL_TILE_CATALOG: Readonly<Record<string, BaseTileSpec>> =
  buildLongTailCatalog();

export const LONG_TAIL_CATALOG_SIZE = Object.keys(LONG_TAIL_TILE_CATALOG).length;
