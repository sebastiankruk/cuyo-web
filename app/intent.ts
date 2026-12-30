// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Unified input intent stream (tasks 10.1–10.4, 10.8).
 *
 * Keyboard, touch gestures, mouse clicks, and on-screen DAS buttons all emit
 * the same `Intent` values and apply them through `applyIntent`, ensuring
 * identical gameplay behaviour across every input method.
 */

import type { Gesture } from "./gestures.ts";
import { actionForKey } from "./hold-repeat.ts";

export type Intent =
  | "left"
  | "right"
  | "rotate"
  | "fastStart"
  | "fastStop"
  | "fastToggle"
  | "pause"
  | "restart";

export interface IntentTarget {
  moveLeft(): void;
  moveRight(): void;
  rotate(): void;
  setFast(fast: boolean): boolean;
  toggleFast(): void;
  onPause?: () => void;
  onRestart?: () => void;
}

/** Map a decoded touch/mouse gesture into an intent (task 10.3, 10.4). */
export function intentForGesture(gesture: Gesture | null): Intent[] {
  if (gesture === null) return [];
  switch (gesture.kind) {
    case "move": {
      const dir: Intent = gesture.cells > 0 ? "right" : "left";
      return Array.from({ length: Math.abs(gesture.cells) }, () => dir);
    }
    case "rotate":
      return ["rotate"];
    case "fast":
      // Swipe-down engages fast drop strictly for the gesture duration.
      return ["fastStart"];
  }
}

/** Map a keyboard key into an intent (task 10.8). */
export function intentForKey(key: string): Intent | null {
  const held = actionForKey(key);
  if (held !== null) return held;
  switch (key) {
    case "ArrowDown":
    case " ":
      return "fastToggle";
    case "r":
    case "R":
      return "restart";
    case "Escape":
      return "pause";
    default:
      return null;
  }
}

/** Apply a single intent identically regardless of input source. */
export function applyIntent(target: IntentTarget, intent: Intent): boolean {
  switch (intent) {
    case "left":
      target.moveLeft();
      return true;
    case "right":
      target.moveRight();
      return true;
    case "rotate":
      target.rotate();
      return true;
    case "fastStart":
      return target.setFast(true);
    case "fastStop":
      return target.setFast(false);
    case "fastToggle":
      target.toggleFast();
      return true;
    case "pause":
      target.onPause?.();
      return target.onPause !== undefined;
    case "restart":
      target.onRestart?.();
      return target.onRestart !== undefined;
  }
}
