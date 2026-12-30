// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Portrait orientation lock preference helper (task 10.9).
 *
 * Wraps the Screen Orientation API cleanly so unsupported browsers (such as
 * desktop Safari/Firefox or non-fullscreen contexts) degrade gracefully
 * without throwing.
 */

export interface OrientationController {
  lock?(orientation: "portrait"): Promise<void>;
  unlock?(): void;
}

export interface ScreenLike {
  readonly orientation?: OrientationController;
}

export type OrientationResult =
  | { readonly status: "locked" }
  | { readonly status: "unlocked" }
  | { readonly status: "unsupported" }
  | { readonly status: "rejected" };

/** Request portrait lock when `enabled`, otherwise unlock orientation. */
export async function syncPortraitLock(
  enabled: boolean,
  screenObj: ScreenLike | undefined = typeof globalThis.screen === "undefined"
    ? undefined
    : (globalThis.screen as unknown as ScreenLike),
): Promise<OrientationResult> {
  const orientation = screenObj?.orientation;
  if (orientation === undefined) return { status: "unsupported" };

  if (!enabled) {
    if (typeof orientation.unlock !== "function") {
      return { status: "unsupported" };
    }
    try {
      orientation.unlock();
      return { status: "unlocked" };
    } catch {
      return { status: "rejected" };
    }
  }

  if (typeof orientation.lock !== "function") {
    return { status: "unsupported" };
  }
  try {
    await orientation.lock("portrait");
    return { status: "locked" };
  } catch {
    return { status: "rejected" };
  }
}
