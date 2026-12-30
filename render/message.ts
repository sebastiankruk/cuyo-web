// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Blinking message reveal-then-hide wipe state machine and canvas renderer
 * (task 7.11).
 */

import { boardFontPx, BOARD_FONT_FAMILY } from "./text.ts";

export const MESSAGE_DURATION_MS = 2400;
export const MESSAGE_REVEAL_MS = 400;
export const MESSAGE_HIDE_MS = 400;

export interface MessageWipeState {
  readonly text: string;
  readonly elapsedMs: number;
  readonly durationMs: number;
}

export const NO_MESSAGE: MessageWipeState = {
  text: "",
  elapsedMs: 0,
  durationMs: MESSAGE_DURATION_MS,
};

/** Advance or replace the message wipe timer by `deltaMs`. */
export function advanceMessageWipe(
  prev: MessageWipeState,
  currentText: string,
  deltaMs: number,
  durationMs = MESSAGE_DURATION_MS,
): MessageWipeState {
  if (currentText === "") return NO_MESSAGE;
  if (currentText !== prev.text) {
    return { text: currentText, elapsedMs: Math.max(0, deltaMs), durationMs };
  }
  const elapsedMs = prev.elapsedMs + Math.max(0, deltaMs);
  if (elapsedMs >= prev.durationMs) return NO_MESSAGE;
  return { text: prev.text, elapsedMs, durationMs: prev.durationMs };
}

/**
 * Reveal-then-hide progress in `[0, 1]`. Returns `0` once expired or empty.
 * Under `reducedMotion`, holds steady visibility until `durationMs` ends.
 */
export function messageVisibility(
  state: MessageWipeState,
  reducedMotion = false,
): { readonly alpha: number; readonly revealFraction: number } {
  if (state.text === "" || state.elapsedMs >= state.durationMs) {
    return { alpha: 0, revealFraction: 0 };
  }
  if (reducedMotion) {
    return { alpha: 1, revealFraction: 1 };
  }
  const reveal = Math.min(1, state.elapsedMs / MESSAGE_REVEAL_MS);
  const remaining = state.durationMs - state.elapsedMs;
  const hide = Math.min(1, remaining / MESSAGE_HIDE_MS);
  const blink = Math.floor(state.elapsedMs / 250) % 2 === 0 ? 1 : 0.72;
  return {
    alpha: Math.max(0, Math.min(1, Math.min(reveal, hide) * blink)),
    revealFraction: Math.max(0, Math.min(1, reveal)),
  };
}

/** Draw the active message across the centre of the board canvas. */
export function drawBlinkingMessage(
  ctx: CanvasRenderingContext2D,
  state: MessageWipeState,
  boardWidthPx: number,
  boardHeightPx: number,
  cellSize: number,
  textColour: string,
  reducedMotion = false,
): void {
  const { alpha, revealFraction } = messageVisibility(state, reducedMotion);
  if (alpha <= 0 || state.text === "") return;

  const fontPx = boardFontPx(cellSize, 0.72);
  const y = boardHeightPx * 0.42;
  const bandH = fontPx * 2;
  const clipW = boardWidthPx * revealFraction;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "rgba(16, 19, 26, 0.84)";
  ctx.fillRect(0, y - bandH / 2, clipW, bandH);
  ctx.fillStyle = textColour || "#ffffff";
  ctx.font = `700 ${fontPx}px ${BOARD_FONT_FAMILY}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(state.text, boardWidthPx / 2, y, Math.max(1, boardWidthPx - 12));
  ctx.restore();
}
