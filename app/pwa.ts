// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Progressive Web App registration and install-prompt helpers (tasks 11.1–11.3).
 *
 * Service worker registration is skipped inside native Capacitor shells because
 * the native WebView already serves `dist/` from local bundled assets.
 */

export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ readonly outcome: "accepted" | "dismissed" }>;
}

export interface CapacitorGlobal {
  readonly Capacitor?: {
    isNativePlatform?: () => boolean;
  };
}

export function isNativeCapacitor(
  globalObj: CapacitorGlobal = globalThis as CapacitorGlobal,
): boolean {
  try {
    return Boolean(globalObj.Capacitor?.isNativePlatform?.());
  } catch {
    return false;
  }
}

export interface ServiceWorkerContainerLike {
  readonly controller: unknown;
  register(url: string): Promise<unknown>;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

export interface RegisterPwaOptions {
  readonly swUrl?: string;
  readonly onUpdateReady?: () => void;
  readonly serviceWorker?: ServiceWorkerContainerLike;
  readonly native?: boolean;
}

/**
 * Register the precache service worker and notify `onUpdateReady` when a new
 * worker claims control over an already-controlled page (never force-reloading
 * mid-game).
 */
export async function registerPwa(
  options: RegisterPwaOptions = {},
): Promise<boolean> {
  const native = options.native ?? isNativeCapacitor();
  if (native) return false;
  const sw =
    options.serviceWorker ??
    (typeof navigator !== "undefined"
      ? (navigator.serviceWorker as unknown as ServiceWorkerContainerLike | undefined)
      : undefined);
  if (sw === undefined) return false;

  const hadController = Boolean(sw.controller);
  let notified = false;
  if (options.onUpdateReady !== undefined) {
    sw.addEventListener("controllerchange", () => {
      if (!hadController || notified) return;
      notified = true;
      options.onUpdateReady?.();
    });
  }

  try {
    await sw.register(options.swUrl ?? "/sw.js");
    return true;
  } catch {
    return false;
  }
}

export interface InstallState {
  readonly canInstall: boolean;
  promptInstall(): Promise<"accepted" | "dismissed" | "unavailable">;
  dispose(): void;
}

interface EventTargetLike {
  addEventListener(type: string, listener: (e: Event) => void): void;
  removeEventListener(type: string, listener: (e: Event) => void): void;
}

/** Capture `beforeinstallprompt` and `appinstalled` to offer an Install button. */
export function createInstallController(
  onChange: (canInstall: boolean) => void,
  target: EventTargetLike | undefined = typeof window !== "undefined"
    ? window
    : undefined,
): InstallState {
  let deferred: BeforeInstallPromptEvent | null = null;

  const onPrompt = (event: Event): void => {
    event.preventDefault();
    deferred = event as BeforeInstallPromptEvent;
    onChange(true);
  };

  const onInstalled = (): void => {
    deferred = null;
    onChange(false);
  };

  target?.addEventListener("beforeinstallprompt", onPrompt);
  target?.addEventListener("appinstalled", onInstalled);

  return {
    get canInstall(): boolean {
      return deferred !== null;
    },
    async promptInstall(): Promise<"accepted" | "dismissed" | "unavailable"> {
      if (deferred === null) return "unavailable";
      const promptEvent = deferred;
      deferred = null;
      onChange(false);
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        return choice.outcome;
      } catch {
        return "dismissed";
      }
    },
    dispose(): void {
      target?.removeEventListener("beforeinstallprompt", onPrompt);
      target?.removeEventListener("appinstalled", onInstalled);
    },
  };
}
