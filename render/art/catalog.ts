// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Authored Standard-track base-tile catalog (task 8.5).
 *
 * Maps every logical art key referenced across all 60 Standard-track (`main`) levels
 * (all difficulties, including `artKey`-only kinds) to a clean flat-vector geometric
 * {@link BaseTileSpec} with its intended silhouette, motif, material, connection
 * schema, and visual theme.
 *
 * Long-tail tracks (non-`main` keys) use `deterministicBaseTile` until task 8.6 is
 * completed after visual sign-off on the Standard track (task 8.8).
 */

import type { Kind } from "../../engine/level-format/level-data.ts";
import {
  LONG_TAIL_CATALOG_SIZE,
  LONG_TAIL_TILE_CATALOG,
} from "./catalog-longtail.ts";
import {
  TILE_MATERIALS,
  TILE_MOTIFS,
  TILE_SILHOUETTES,
  deterministicBaseTile,
} from "./base-tile.ts";
import type {
  ArtSchema,
  BaseTileSpec,
  TileMaterial,
  TileMotif,
  TileSilhouette,
  TileTheme,
} from "./base-tile.ts";

interface GroupDef {
  readonly theme: TileTheme;
  readonly schema: ArtSchema;
  readonly material: TileMaterial;
  readonly silhouettes: readonly TileSilhouette[];
  readonly motifs: readonly TileMotif[];
  readonly keys: readonly string[];
}

function numbered(prefix: string, count: number, width: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    out.push(`${prefix}${String(i).padStart(width, "0")}.xpm`);
  }
  return out;
}

const STANDARD_GROUPS: readonly GroupDef[] = [
  {
    theme: "organic",
    schema: "schema16",
    material: "gloss",
    silhouettes: ["rounded-square", "pill", "octagon", "chamfer"],
    motifs: ["ring", "diamond", "bars-h", "chevron-up", "hex-inner", "corners"],
    keys: [
      "inRosaNasen.xpm", "inRosaNasen1.xpm", "inRosaNasen2.xpm",
      "inGruen.xpm", "inGruen1.xpm", "inGruen2.xpm",
      "inGelb.xpm", "inGelb1.xpm", "inGelb2.xpm",
      "inSchwarz.xpm", "inSchwarz2.xpm",
      "inOrangeNasen.xpm", "inOrangeNasen1.xpm", "inOrangeNasen2.xpm",
      "inGras.xpm", "inGrau.xpm",
    ],
  },
  {
    theme: "geometric",
    schema: "schema4",
    material: "framed",
    silhouettes: ["chamfer", "cut-top", "octagon"],
    motifs: ["chevron-up", "chevron-down", "bars-v", "bars-h", "bowtie", "diamond"],
    keys: [
      "ipHoch.xpm", "ipRechts.xpm", "ipRunter.xpm", "ipLinks.xpm",
      "ipHochRunter.xpm", "ipLinksRechts.xpm", "ipStart.xpm", "ipGrau.xpm",
    ],
  },
  {
    theme: "geometric",
    schema: "schemaHex8",
    material: "gloss",
    silhouettes: ["hexagon", "bevel-hex"],
    motifs: ["hex-inner", "ring", "diamond", "star4", "corners", "frame"],
    keys: [
      "i6Weiss.xpm", "i6Hintergrund.xpm", "i6Gelb.xpm", "i6Rot.xpm",
      "i6Blau.xpm", "i6Lila.xpm", "i6Gross.xpm", "i6Grau.xpm",
    ],
  },
  {
    theme: "organic",
    schema: "schema16",
    material: "matte",
    silhouettes: ["arch", "shield", "rounded-square", "notched"],
    motifs: ["zigzag", "triangle", "hourglass", "chevron-up", "star4", "cross"],
    keys: [
      "ivFeuer1.xpm", "ivFeuer2.xpm", "ivFeuer3.xpm", "ivFeuer4.xpm",
      "ivFeuer5.xpm", "ivFeuer6.xpm", "ivFeuer7.xpm", "ivFeuer8.xpm",
      "ivDrachen.xpm", "ivElefant.xpm", "ivTintenfisch.xpm",
      "ivVulkan.xpm", "ivVulkan2.xpm", "ivVulkan3.xpm", "ivVulkan4.xpm",
      "ivVulkan5.xpm", "ivVulkan6.xpm", "ivVulkan7.xpm", "ivVulkan8.xpm",
      "ivVulkan9.xpm", "ivStein.xpm",
    ],
  },
  {
    theme: "arcade",
    schema: "schema16",
    material: "gloss",
    silhouettes: ["pill", "rounded-square", "diamond"],
    motifs: ["ring", "split-diag", "bars-h", "plus-hollow", "star4"],
    keys: [
      "ibBaelle.xpm", "ibBaelle2.xpm", "ibKegelPink.xpm", "ibKegelGelb.xpm",
      "ibGrauball.xpm",
    ],
  },
  {
    theme: "organic",
    schema: "schemaDiag2",
    material: "beveled",
    silhouettes: ["diamond", "octagon", "hexagon", "rounded-square"],
    motifs: ["split-diag", "cross", "ring", "diamond", "hex-inner"],
    keys: [
      "ihRot.xpm", "ihGruen.xpm", "ihBlau.xpm", "ihLila.xpm",
      "ihBunt.xpm", "ihGrau.xpm",
    ],
  },
  {
    theme: "geometric",
    schema: "single",
    material: "framed",
    silhouettes: ["rounded-square", "chamfer", "cut-top", "octagon"],
    motifs: ["frame", "corners", "bars-h", "bars-v", "ring"],
    keys: [
      "ieGelb.xpm", "ieRosa.xpm", "ieRot.xpm", "ieGruen.xpm",
      "ieGras.xpm", "ieGrau.xpm",
    ],
  },
  {
    theme: "chess",
    schema: "schemaDiag16",
    material: "beveled",
    silhouettes: ["shield", "cut-top", "cross-block", "arch", "chamfer"],
    motifs: ["cross", "frame", "chevron-up", "diamond", "corners", "plus-hollow"],
    keys: [
      "isVerbindung.xpm", "isLaeuferSchwarz.xpm", "isLaeuferWeiss.xpm",
      "isSpringerSchwarz.xpm", "isSpringerWeiss.xpm", "isDameSchwarz.xpm",
      "isDameWeiss.xpm", "isTurmSchwarz.xpm", "isTurmWeiss.xpm",
      "isWeiss.xpm", "isSchwarz.xpm", "isBauerSchwarz.xpm", "isBauerWeiss.xpm",
    ],
  },
  {
    theme: "organic",
    schema: "schema4",
    material: "matte",
    silhouettes: ["rounded-square", "octagon", "diamond", "arch"],
    motifs: ["ring", "frame", "diamond", "chevron-up", "triangle"],
    keys: [
      "iwErde.xpm", "iwBaum.xpm", "iwBaum2.xpm",
      "iwKreis.xpm", "iwQuadrat.xpm", "iwRaute.xpm",
    ],
  },
  {
    theme: "organic",
    schema: "single",
    material: "gloss",
    silhouettes: ["pill", "arch", "shield", "rounded-square"],
    motifs: ["triangle", "bowtie", "diamond", "ring"],
    keys: ["itBlau.xpm", "itGelb.xpm", "itGruen.xpm", "itGrau.xpm", "itGras.xpm"],
  },
  {
    theme: "geometric",
    schema: "single",
    material: "blueprint",
    silhouettes: ["chamfer", "diamond", "octagon", "cross-block", "hexagon"],
    motifs: ["frame", "triangle", "ring", "star4", "plus-hollow", "cross"],
    keys: [
      "i3Grau.xpm", "i3Gitter.xpm", "i3Quadrat.xpm", "i3Dreieck.xpm",
      "i3Kreis.xpm", "i3Stern.xpm", "i3Plus.xpm",
    ],
  },
  {
    theme: "arcade",
    schema: "schema16",
    material: "framed",
    silhouettes: ["arch", "shield", "cut-top", "rounded-square"],
    motifs: ["frame", "corners", "chevron-up", "chevron-down", "hourglass"],
    keys: [
      "ilBlase.xpm", "ilVogelL.xpm", "ilVogelR.xpm", "ilDing.xpm",
      "ilElefant.xpm", "ilElefant2.xpm", "ilRolefant.xpm", "ilRolefant2.xpm",
      "ilTuer.xpm",
    ],
  },
  {
    theme: "geometric",
    schema: "single",
    material: "beveled",
    silhouettes: ["chamfer", "notched", "rounded-square"],
    motifs: ["bars-h", "bars-v", "frame", "zigzag", "corners"],
    keys: [
      "iwaBeton.xpm", "iwaObjekte.xpm", "iwaBad.xpm",
      "iwaParkett.xpm", "iwaTeppich.xpm",
    ],
  },
  {
    theme: "geometric",
    schema: "single",
    material: "beveled",
    silhouettes: ["chamfer", "octagon", "cut-top"],
    motifs: ["frame", "diamond", "bars-h", "bars-v", "corners", "cross"],
    keys: [
      "itrBraun.xpm", "itrBlau.xpm", "itrGruen.xpm",
      "itrLila.xpm", "itrGrau.xpm", "itrVorderrand.xpm",
    ],
  },
  {
    theme: "arcade",
    schema: "single",
    material: "gloss",
    silhouettes: ["arch", "pill", "rounded-square", "cut-top"],
    motifs: ["ring", "bowtie", "hourglass", "chevron-up", "chevron-down", "corners"],
    keys: [
      "ithSitz.xpm", "explosion.xpm",
      "ithGelb.xpm", "ithGelbL.xpm", "ithGelbR.xpm",
      "ithGelbV.xpm", "ithGelbH.xpm", "ithGelbBlah.xpm",
      "ithGruen.xpm", "ithGruenL.xpm", "ithGruenR.xpm",
      "ithGruenV.xpm", "ithGruenH.xpm", "ithGruenBlah.xpm",
      "ithOrange.xpm", "ithOrangeL.xpm", "ithOrangeR.xpm",
      "ithOrangeV.xpm", "ithOrangeH.xpm", "ithOrangeBlah.xpm",
      "ithRosa.xpm", "ithRosaL.xpm", "ithRosaR.xpm",
      "ithRosaV.xpm", "ithRosaH.xpm", "ithRosaBlah.xpm",
      "ithRot.xpm", "ithRotL.xpm", "ithRotR.xpm",
      "ithRotV.xpm", "ithRotH.xpm", "ithRotBlah.xpm",
      "ithBlau.xpm", "ithBlauL.xpm", "ithBlauR.xpm",
      "ithBlauV.xpm", "ithBlauH.xpm", "ithBlauBlah.xpm",
      "ithDreck1.xpm", "ithDreck2.xpm", "ithDreck3.xpm",
    ],
  },
  {
    theme: "arcade",
    schema: "single",
    material: "striped",
    silhouettes: ["diamond", "octagon", "chamfer"],
    motifs: ["star4", "corners", "frame", "bars-h"],
    keys: [
      "bbBonus.xpm", "bddisco.xpm", "bmKarten.xpm", "bmStrich.xpm", "bmTisch.xpm",
      "start_dummy", "Grau", "Start",
    ],
  },
  {
    theme: "geometric",
    schema: "schema16",
    material: "framed",
    silhouettes: ["rounded-square", "cut-top", "chamfer"],
    motifs: ["bars-h", "corners", "frame", "plus-hollow"],
    keys: ["blBuchstabe.xpm", "blLeer.xpm", "blMark.xpm", "blFragezeichen.xpm"],
  },
  {
    theme: "geometric",
    schema: "schema5",
    material: "blueprint",
    silhouettes: ["hexagon", "diamond", "octagon", "rounded-square"],
    motifs: ["hex-inner", "diamond", "ring", "triangle", "corners", "frame"],
    keys: [
      "bcEmpty1.xpm", "bcEmpty2.xpm", "bcBack.xpm",
      "bcShapes.xpm", "bcSechseck.xpm", "bcOrange.xpm",
    ],
  },
  {
    theme: "sci-fi",
    schema: "single",
    material: "gloss",
    silhouettes: ["shield", "notched", "bevel-hex", "cut-top"],
    motifs: ["star4", "zigzag", "chevron-up", "hourglass", "corners", "cross"],
    keys: [
      "baAliens.xpm", "baRed.xpm", "baGreen.xpm",
      "baBlue.xpm", "baYellow.xpm", "bpPingu.xpm", "bpStein.xpm",
    ],
  },
  {
    theme: "elemental",
    schema: "schema16",
    material: "beveled",
    silhouettes: ["octagon", "chamfer", "bevel-hex", "rounded-square"],
    motifs: ["zigzag", "star4", "diamond", "triangle", "split-diag"],
    keys: [
      "mkKolben.xpm", "mkKolbenBlitzRot.xpm",
      "mkKolbenBlitzGruen.xpm", "mkKolbenBlitzBlau.xpm",
      "elBlue.xpm", "elRed.xpm", "elYellow.xpm",
      "elGreen.xpm", "elGray.xpm", "elBlack.xpm",
    ],
  },
  {
    theme: "geometric",
    schema: "schemaHex8",
    material: "blueprint",
    silhouettes: ["hexagon", "bevel-hex"],
    motifs: ["hex-inner", "corners", "frame", "ring", "diamond"],
    keys: ["m6Dick.xpm", "m6Duenn.xpm", "m6Ganzduenn.xpm", "m6Gras.xpm", "m6Grau.xpm"],
  },
  {
    theme: "geometric",
    schema: "schema16",
    material: "framed",
    silhouettes: ["chamfer", "rounded-square", "notched", "cross-block"],
    motifs: ["corners", "frame", "bars-h", "bars-v", "split-diag", "cross"],
    keys: [
      "mlSorte1.xpm", "mlSorte2.xpm", "mlSorte3.xpm", "mlSorte4.xpm",
      "mlSorte5.xpm", "mlSorte6.xpm", "mlGras.xpm", "mlGrau.xpm",
    ],
  },
  {
    theme: "arcade",
    schema: "single",
    material: "striped",
    silhouettes: ["pill", "rounded-square", "diamond", "cut-top"],
    motifs: ["split-diag", "chevron-up", "chevron-down", "bars-h", "ring"],
    keys: [
      "mtRacket.xpm", "mtSource.xpm", "mtWall.xpm",
      "mtYellowLeft.xpm", "mtYellowRight.xpm", "mtYellowBounce.xpm", "mtYellowOut.xpm",
      "mtGreenLeft.xpm", "mtGreenRight.xpm", "mtGreenBounce.xpm", "mtGreenOut.xpm",
      "mtGreyLeft.xpm", "mtGreyRight.xpm", "mtGreyBounce.xpm", "mtGreyOut.xpm",
      "mtBlueLeft.xpm", "mtBlueRight.xpm", "mtBlueBounce.xpm", "mtBlueOut.xpm",
    ],
  },
  {
    theme: "organic",
    schema: "schema5",
    material: "gloss",
    silhouettes: ["pill", "arch", "rounded-square"],
    motifs: ["ring", "zigzag", "hourglass", "bowtie", "corners"],
    keys: [
      "msGreen.xpm", "msRed.xpm", "msRed0.xpm", "msRed1.xpm",
      "msRed2.xpm", "msRed3.xpm", "msRed4.xpm", "msRed5.xpm",
    ],
  },
  {
    theme: "elemental",
    schema: "single",
    material: "beveled",
    silhouettes: ["octagon", "diamond", "hexagon", "chamfer"],
    motifs: ["diamond", "frame", "split-diag", "hex-inner", "corners"],
    keys: [
      "mgsSilber.xpm", "mgsSilberVerbind.xpm", "mgsGoldVerbind.xpm",
      "mgsGold.xpm", "mgsSilberGold.xpm", "mgsGoldSilber.xpm", "mgsWeiss.xpm",
      "mzZahn.xpm", "mzZahnDreh.xpm", "mzZahnGras.xpm",
    ],
  },
  {
    theme: "geometric",
    schema: "single",
    material: "matte",
    silhouettes: [...TILE_SILHOUETTES],
    motifs: [...TILE_MOTIFS.slice(1)],
    keys: [
      "mbUnbunt.xpm", "mbBunt.xpm", "mbSchmelz1.xpm",
      "mbSchmelz2.xpm", "mbSchmelz3.xpm", "mbSchmelz4.xpm",
    ],
  },
  {
    theme: "elemental",
    schema: "schema16",
    material: "striped",
    silhouettes: ["rounded-square", "octagon", "diamond", "cut-top", "arch"],
    motifs: ["star4", "triangle", "zigzag", "chevron-up", "hex-inner", "ring"],
    keys: [
      "jjExtra.xpm", "jjWinter1e.xpm", "jjErde.xpm", "jjGrau.xpm",
      "jjWinter1.xpm", "jjWinter2.xpm", "jjWinter3.xpm", "jjWinter4.xpm",
      "jjFruehling1.xpm", "jjFruehling2.xpm", "jjFruehling3.xpm", "jjFruehling4.xpm",
      "jjSommer1.xpm", "jjSommer2.xpm", "jjSommer3.xpm", "jjSommer4.xpm",
      "jjHerbst1.xpm", "jjHerbst2.xpm", "jjHerbst3.xpm", "jjHerbst4.xpm",
      "mpAlle.xpm", "mrpAlle.xpm", "maeSchema.xpm", "maeSorten.xpm",
    ],
  },
  {
    theme: "geometric",
    schema: "schema4",
    material: "beveled",
    silhouettes: ["rounded-square", "cut-top", "shield", "chamfer"],
    motifs: ["bars-h", "bars-v", "chevron-up", "chevron-down", "plus-hollow", "cross"],
    keys: [
      "mbaGras.xpm", "mbaGrau.xpm", "mbaBand1.xpm", "mbaBand2.xpm",
      "mbaBand3.xpm", "mbaBand4.xpm", "mbaBand5.xpm",
      "mmBlau.xpm", "mmRot.xpm", "mmGelb.xpm", "mmGrasgrau.xpm",
      "mreZahl1.xpm", "mreZahl2.xpm", "mreZahl3.xpm", "mreGrasgrau.xpm",
      "igSchwarz.xpm", "igWeiss.xpm", "igGo.xpm",
    ],
  },
  {
    theme: "tiling",
    schema: "tiling4",
    material: "blueprint",
    silhouettes: ["chamfer", "rounded-square"],
    motifs: ["frame", "corners", "diamond"],
    keys: ["mkaViereckKacheln.xpm", "mkaViereckRahmen.xpm", "mkaViereckFall.xpm"],
  },
  {
    theme: "tiling",
    schema: "tiling6",
    material: "blueprint",
    silhouettes: ["hexagon", "bevel-hex"],
    motifs: ["hex-inner", "triangle", "corners"],
    keys: [
      "mkaSechseckKacheln.xpm", "mkaSechseckRahmen.xpm",
      "mkaFuenfeckKacheln.xpm", "mkaFuenfeckRahmen.xpm", "mkaFuenfeckFall.xpm",
      "mkaRhombusLeer.xpm", "mkaRhombusKacheln.xpm", "mkaRhombusFall.xpm",
    ],
  },
  {
    theme: "chess",
    schema: "single",
    material: "framed",
    silhouettes: ["chamfer", "notched", "cut-top", "shield", "rounded-square"],
    motifs: ["frame", "corners", "bars-h", "bars-v", "cross", "diamond"],
    keys: [
      "mdBoden.xpm", "mdPlastik.xpm", "mdEgoV.xpm", "mdEgoH.xpm",
      "mdEgoL.xpm", "mdEgoR.xpm", "mdZiegel.xpm", "mdStein.xpm",
      "mdHolz.xpm", "mdFels.xpm", "mdEisen.xpm", "mdGold.xpm",
      ...numbered("mdZiegel", 12, 2),
      ...numbered("mdStein", 12, 2),
      ...numbered("mdHolz", 12, 2),
      ...numbered("mdFels", 12, 2),
      ...numbered("mdEisen", 12, 2),
      ...numbered("mdPlastik", 12, 2),
      ...numbered("mdGold", 12, 2),
      ...numbered("mdEgoV", 12, 2),
      ...numbered("mdEgoH", 12, 2),
      ...numbered("mdEgoL", 12, 2),
      ...numbered("mdEgoR", 12, 2),
      ...numbered("mdBoden", 16, 2),
      ...numbered("mdHimmel", 4, 1),
    ],
  },
  {
    theme: "organic",
    schema: "single",
    material: "gloss",
    silhouettes: ["pill", "arch", "rounded-square", "octagon", "diamond"],
    motifs: ["zigzag", "ring", "hourglass", "bowtie", "triangle", "chevron-down"],
    keys: [
      "moOctopus1.xpm", "moOctopus2.xpm", "moOctopus3.xpm",
      "moOctopus4.xpm", "moOctopus5.xpm", "moAnemone.xpm", "moFisch.xpm",
      "mtr1.xpm", "mtr2.xpm", "mtr3.xpm", "mtr4.xpm", "mtr5.xpm",
      "mtrGras.xpm", "mtrGrau.xpm",
      "mffisch1.xpm", "mffisch2.xpm", "mffisch3.xpm", "mffisch4.xpm",
      "mffisch5.xpm", "mffisch6.xpm", "mfqualle.xpm", "mfmuschel.xpm",
    ],
  },
  {
    theme: "arcade",
    schema: "schema4",
    material: "beveled",
    silhouettes: [...TILE_SILHOUETTES],
    motifs: [...TILE_MOTIFS.slice(1)],
    keys: [
      "mbmSchnell.xpm", "mbmLangsam.xpm", "mbmLang.xpm", "mbmKurz.xpm",
      "mbmUnunterscheidbar.xpm", "mbmVerschwind.xpm", "mbmPunkte.xpm",
      "mbmGrauGras.xpm", "mbmGrauJoker.xpm", "mbmKetten.xpm",
      "mbmOcti.xpm", "mbmRaketen.xpm", "mbmLeben.xpm", "mbmMinus.xpm",
      "mbmSchnellUhr.xpm", "mbmLangsamUhr.xpm", "mbmUnunterscheidbarUhr.xpm",
      "mbmMinusUhr.xpm", "mbmOctiUhr.xpm", "mbmKettenUhr.xpm",
      "mbmLangUhr.xpm", "mbmKurzUhr.xpm", "mbmSterne12.xpm", "mbmSterne4.xpm",
      "mbmSprites.xpm", "mbmFeind.xpm", "mbmEnergie.xpm",
      "mbmGras.xpm", "mbmGrau.xpm",
    ],
  },
  {
    theme: "geometric",
    schema: "schema4",
    material: "framed",
    silhouettes: ["rounded-square", "arch", "shield", "cut-top", "octagon"],
    motifs: ["corners", "frame", "chevron-up", "diamond", "bowtie", "hourglass"],
    keys: [
      "mnv1.xpm", "mnv2.xpm", "mnv3.xpm", "mnv4.xpm", "mnv5.xpm", "mnv6.xpm",
      "manKoepfe1.xpm", "manGesichter1.xpm", "manKoepfe2.xpm", "manGesichter2.xpm",
      "manKoepfe3.xpm", "manGesichter3.xpm", "manKoepfe4.xpm", "manGesichter4.xpm",
      "manKoepfe5.xpm", "manGesichter5.xpm", "manKoepfe6.xpm", "manGesichter6.xpm",
      "manKoepfe7.xpm", "manGesichter7.xpm", "manGrau.xpm", "manGras.xpm",
    ],
  },
  {
    theme: "organic",
    schema: "schema5",
    material: "striped",
    silhouettes: ["rounded-square", "chamfer", "arch", "octagon"],
    motifs: ["bars-h", "bars-v", "zigzag", "triangle", "corners", "cross"],
    keys: [
      "mfaFence.xpm", "mfaCattle.xpm", "mfaPigs.xpm", "mfaWheat.xpm",
      "mfaCabbage.xpm", "mfaMaize.xpm", "mfaWater.xpm", "mfaRoad.xpm",
      "jsOrangeKreuz_2.xpm", "jsRotHexen_2.xpm", "jsOrangeKetten_5.xpm",
      "jsGruenGras.xpm", "jsGelbFlach.xpm", "jsGrauLoch.xpm",
    ],
  },
  {
    theme: "elemental",
    schema: "schema16",
    material: "gloss",
    silhouettes: ["pill", "diamond", "octagon", "bevel-hex", "cut-top"],
    motifs: ["zigzag", "star4", "chevron-up", "ring", "split-diag"],
    keys: [
      "jhBlitz.xpm", "jhBlitz_anim.xpm", "jhVoegel.xpm",
      "jhVoegel_ani1.xpm", "jhVoegel_ani2.xpm", "jhVoegel_ani3.xpm",
      "jhVoegel_ani4.xpm", "jhVoegel_ani5.xpm", "jhVoegel_ani6.xpm", "jhVoegel_ani7.xpm",
      "jhHelleWolken.xpm", "jhDrachensteigen.xpm", "jhBallons.xpm",
      "jhSonne.xpm", "jhGraueWolke.xpm",
    ],
  },
  {
    theme: "arcade",
    schema: "schema16",
    material: "framed",
    silhouettes: ["rounded-square", "cut-top", "chamfer", "octagon"],
    motifs: ["frame", "bars-h", "bars-v", "corners", "diamond", "plus-hollow"],
    keys: [
      "lwRed.xpm", "lwGreen.xpm", "lwRolladen.xpm", "lwGray.xpm", "lwBroken.xpm",
      "dnGreen1.xpm", "dnGreen2.xpm", "dnGreen3.xpm", "dnBlack.xpm",
      "dnRed1.xpm", "dnRed2.xpm", "dnRed3.xpm",
      "dnBlue.xpm", "dnBlue2.xpm", "dnBlue3.xpm", "dnGray.xpm",
    ],
  },
  {
    theme: "sci-fi",
    schema: "single",
    material: "beveled",
    silhouettes: ["octagon", "cross-block", "shield", "chamfer"],
    motifs: ["star4", "cross", "diamond", "corners", "plus-hollow"],
    keys: [
      "lbBomb.xpm", "lbBlack.xpm", "lbGray.xpm",
      "ispSchwarz.xpm", "ispWeiss.xpm", "ispGrau.xpm", "ispBraun.xpm",
      "ispBeige.xpm", "ispOrange.xpm", "ispRest.xpm",
    ],
  },
  {
    theme: "arcade",
    schema: "schema16",
    material: "gloss",
    silhouettes: ["rounded-square", "pill", "arch", "chamfer", "cut-top"],
    motifs: ["ring", "diamond", "bars-h", "chevron-up", "star4", "frame"],
    keys: [
      "sbSunglas.xpm", "sbBlitz.xpm", "sbOfen.xpm", "sbBlitzer.xpm",
      "sbKaese.xpm", "sbKaeseB.xpm", "sbKaeseS.xpm", "sbKaeseSB.xpm",
      "sbBrezel.xpm", "sbBrezelB.xpm", "sbBrezelS.xpm", "sbBrezelSB.xpm",
      "sbBurger.xpm", "sbBurgerB.xpm", "sbBurgerS.xpm", "sbBurgerSB.xpm",
      "sbBroetchen.xpm", "sbBroetchenB.xpm", "sbBroetchenS.xpm", "sbBroetchenSB.xpm",
    ],
  },
  {
    theme: "geometric",
    schema: "single",
    material: "blueprint",
    silhouettes: ["diamond", "hexagon", "cross-block", "notched", "bevel-hex"],
    motifs: ["frame", "triangle", "hex-inner", "star4", "corners"],
    keys: [
      "aBoxFractal.xpm", "aRepTile.xpm", "aSierpSieve.xpm",
      "aDragon.xpm", "aCantorSet.xpm",
    ],
  },
];

function buildCatalog(): Readonly<Record<string, BaseTileSpec>> {
  const map: Record<string, BaseTileSpec> = {};
  for (const group of STANDARD_GROUPS) {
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

/** Explicit authored base-tile specifications for all Standard-track art keys. */
export const STANDARD_TILE_CATALOG: Readonly<Record<string, BaseTileSpec>> = buildCatalog();

export const STANDARD_CATALOG_SIZE = Object.keys(STANDARD_TILE_CATALOG).length;
export const FULL_CATALOG_SIZE = STANDARD_CATALOG_SIZE + LONG_TAIL_CATALOG_SIZE;

export function hasAuthoredStandardTile(artKey: string): boolean {
  return Object.hasOwn(STANDARD_TILE_CATALOG, artKey);
}

export function hasAuthoredTile(artKey: string): boolean {
  return (
    Object.hasOwn(STANDARD_TILE_CATALOG, artKey) ||
    Object.hasOwn(LONG_TAIL_TILE_CATALOG, artKey)
  );
}

/**
 * Resolves the authored base tile for `(artKey, kind)` across Standard and long-tail
 * tracks (tasks 8.5 & 8.6). Falls back deterministically only for unknown future keys.
 */
export function resolveArtTileSpec(artKey: string, kind: Kind): BaseTileSpec {
  const standard = STANDARD_TILE_CATALOG[artKey];
  if (standard !== undefined) return standard;
  const longTail = LONG_TAIL_TILE_CATALOG[artKey];
  if (longTail !== undefined) return longTail;
  return deterministicBaseTile(artKey, kind);
}

export { TILE_MATERIALS, TILE_MOTIFS, TILE_SILHOUETTES };
