// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Pure screen stack router for the application shell (task 9.1).
 *
 * Covers main menu, level select (catalogue), introduction, active game,
 * pause menu, settings, and results. Pushing and popping preserves suspended
 * game state so navigating from Pause -> Settings -> Back always returns to
 * Pause with the exact board intact.
 */

export type ScreenKind =
  | "menu"
  | "catalogue"
  | "intro"
  | "playing"
  | "paused"
  | "settings"
  | "results";

export interface RouterState {
  readonly stack: readonly ScreenKind[];
}

export function initialRouter(start: ScreenKind = "menu"): RouterState {
  return { stack: [start] };
}

export function currentScreen(router: RouterState): ScreenKind {
  return router.stack[router.stack.length - 1] ?? "menu";
}

export function pushScreen(
  router: RouterState,
  screen: ScreenKind,
): RouterState {
  if (currentScreen(router) === screen) return router;
  return { stack: [...router.stack, screen] };
}

export function replaceScreen(
  router: RouterState,
  screen: ScreenKind,
): RouterState {
  if (router.stack.length === 0) return { stack: [screen] };
  return { stack: [...router.stack.slice(0, -1), screen] };
}

export function popScreen(router: RouterState): RouterState {
  if (router.stack.length <= 1) return router;
  return { stack: router.stack.slice(0, -1) };
}

/** Reset the stack to a single root screen (e.g. after abandoning a game). */
export function resetRouter(screen: ScreenKind = "menu"): RouterState {
  return { stack: [screen] };
}

/**
 * True when a paused game sits underneath the current screen, so a back
 * navigation returns to that suspended board.
 */
export function hasPausedScreen(router: RouterState): boolean {
  return router.stack.includes("paused");
}
