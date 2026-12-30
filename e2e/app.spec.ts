// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

import { expect, test } from "@playwright/test";

const PROGRESS_KEY = "cuyo.progress.v1";

test.describe("cuyo-web end-to-end", () => {
  test("boots main menu cleanly with AGPL-3.0 notice, source link, and settings", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Cuyo" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Play Noseballs" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Level Select" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Settings" })).toBeVisible();

    const licence = page.locator(".shell__licence");
    await expect(licence).toBeVisible();
    await expect(licence).toContainText("GNU Affero General Public License v3 or later");
    await expect(licence.getByRole("link", { name: "source" })).toHaveAttribute(
      "href",
      "https://github.com/sebastiankruk/cuyo-web",
    );

    await page.getByRole("button", { name: "Level Select" }).click();
    await expect(page.locator(".levelCard").first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("enforces progress gate on locked Standard levels", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Level Select" }).click();
    const standard = page.locator("section.track").first();
    await expect(standard.getByRole("button", { name: "Play Noseballs" })).toBeVisible();

    const farmingCard = standard.locator(".levelCard").filter({
      has: page.locator(".levelCard__name", { hasText: /^Farming$/ }),
    });
    await expect(farmingCard).toBeVisible();
    await expect(farmingCard.locator("button.levelCard__hit")).toHaveCount(0);
    await expect(farmingCard.getByRole("button", { name: /^Play / })).toHaveCount(0);
    await expect(farmingCard.locator(".levelCard__why")).toContainText("Finish Noseballs");
  });

  test("launches level through intro, pauses to settings, resumes, handles controls", async ({
    page,
    isMobile,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/");
    await page.getByRole("button", { name: "Level Select" }).click();
    const standard = page.locator("section.track").first();
    await standard.getByRole("button", { name: "Play Noseballs" }).click();

    // Level introduction appears on first visit.
    await expect(page.locator(".shell--intro")).toBeVisible();
    await page.getByRole("button", { name: "Start" }).click();

    const canvas = page.locator("canvas.play__canvas");
    await expect(canvas).toBeVisible();

    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    expect(box?.width ?? 0).toBeGreaterThan(100);
    expect(box?.height ?? 0).toBeGreaterThan(200);

    // Wait briefly for the first animation frame and confirm non-uniform pixels are drawn.
    await page.waitForTimeout(250);
    const hasPixels = await canvas.evaluate((el) => {
      const c = el as HTMLCanvasElement;
      const ctx = c.getContext("2d");
      if (!ctx || c.width === 0 || c.height === 0) return false;
      const data = ctx.getImageData(0, 0, c.width, c.height).data;
      const firstR = data[0];
      const firstG = data[1];
      const firstB = data[2];
      for (let i = 4; i < data.length; i += 4) {
        if (data[i] !== firstR || data[i + 1] !== firstG || data[i + 2] !== firstB) {
          return true;
        }
      }
      return false;
    });
    expect(hasPixels).toBe(true);

    // Rules modal opens and closes cleanly via the button without leaving the level.
    await page.getByRole("button", { name: "How to play" }).click();
    const dialog = page.locator("dialog.rules");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Got it" }).click();
    await expect(dialog).toBeHidden();

    // Pause -> Settings -> Back -> Resume keeps the board intact.
    await page.getByRole("button", { name: "Pause" }).click();
    await expect(page.locator(".play__overlay--pause")).toBeVisible();
    await page.getByRole("button", { name: "Settings" }).click();
    await expect(page.locator(".shell--settings")).toBeVisible();
    await page.getByRole("button", { name: "‹ Back" }).click();
    await expect(page.locator(".play__overlay--pause")).toBeVisible();
    await page.locator(".play__overlay--pause").getByRole("button", { name: "Resume" }).click();
    await expect(page.locator(".play__overlay--pause")).toBeHidden();

    // Send platform-appropriate controls without crashing.
    if (isMobile) {
      await page.getByRole("button", { name: "Move left" }).click();
      await page.getByRole("button", { name: "Rotate" }).click();
      await page.getByRole("button", { name: "Move right" }).click();
    } else {
      await page.keyboard.press("ArrowLeft");
      await page.keyboard.press("ArrowUp");
      await page.keyboard.press("ArrowRight");
    }

    await page.getByRole("button", { name: "‹ Levels" }).click();
    await expect(page.locator(".levelCard").first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("persists completion progress and unlocks successor across reload", async ({ page }) => {
    await page.goto("/");
    await page.evaluate((key) => {
      const doc = {
        version: 1,
        records: {
          "Nasenkugeln normal": { completed: true, bestScore: 420 },
        },
        seen: [],
      };
      localStorage.setItem(key, JSON.stringify(doc));
    }, PROGRESS_KEY);

    await page.reload();
    await page.getByRole("button", { name: "Level Select" }).click();
    const standard = page.locator("section.track").first();
    await expect(standard.getByRole("img", { name: "Noseballs won" })).toBeVisible();
    await expect(standard.getByText("420")).toBeVisible();
    await expect(standard.getByRole("button", { name: "Play Farming" })).toBeVisible();
  });

  test("filters catalogue by search, view mode and shows inline track progress", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Level Select" }).click();
    await page.getByRole("searchbox", { name: "Search levels" }).fill("Noseballs");
    await expect(page.locator("section.track").first().locator(".levelCard")).toHaveCount(1);
    await page.getByRole("searchbox", { name: "Search levels" }).fill("");
    await page.locator(".track__progressBtn").first().click();
    await expect(page.locator(".track__inlineProgress")).toBeVisible();
    await page.getByRole("button", { name: "Completion" }).click();
    await expect(page.locator("section.track").first()).toContainText("Unlocked");
  });

  test("fits portrait, landscape, tablet and desktop with zero overflow and Escape pauses", async ({
    page,
  }) => {
    const viewports = [
      { width: 390, height: 844 },
      { width: 844, height: 390 },
      { width: 768, height: 1024 },
      { width: 1280, height: 800 },
    ];
    await page.goto("/");
    await page.getByRole("button", { name: "Play Noseballs" }).click();
    await page.getByRole("button", { name: "Start" }).click();
    await expect(page.locator("canvas.play__canvas")).toBeVisible();

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(100);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `overflow at ${vp.width}x${vp.height}`).toBeLessThanOrEqual(0);
    }

    await page.keyboard.press("Escape");
    await expect(page.locator(".play__overlay--pause")).toBeVisible();
  });

  test("serves valid web app manifest and reachable original icons (11.1)", async ({
    request,
  }) => {
    const res = await request.get("/manifest.webmanifest");
    expect(res.status()).toBe(200);
    const manifest = (await res.json()) as {
      name: string;
      display: string;
      icons: { src: string; purpose?: string }[];
    };
    expect(manifest.name).toBe("Cuyo");
    expect(manifest.display).toBe("standalone");
    expect(manifest.icons.length).toBeGreaterThanOrEqual(3);
    for (const icon of manifest.icons) {
      const iconRes = await request.get(icon.src);
      expect(iconRes.status(), icon.src).toBe(200);
    }
  });

  test("launches and plays fully offline after service worker precache (11.2, 11.3, 11.6)", async ({
    page,
    context,
  }) => {
    await page.goto("/");
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    // Ensure the active worker controls this client before going offline.
    await page.reload();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });

    const failedRequests: string[] = [];
    page.on("requestfailed", (req) => {
      failedRequests.push(`${req.method()} ${req.url()}`);
    });

    await context.setOffline(true);
    try {
      await page.reload();
      await expect(page.getByRole("heading", { name: "Cuyo" })).toBeVisible();
      await page.getByRole("button", { name: "Level Select" }).click();
      await page.locator("section.track").first().getByRole("button", { name: "Play Noseballs" }).click();
      await page.getByRole("button", { name: "Start" }).click();
      await expect(page.locator("canvas.play__canvas")).toBeVisible();
      expect(failedRequests).toEqual([]);
    } finally {
      await context.setOffline(false);
    }
  });

  test("persists settings/progress across reload and recovers from corrupt storage (11.4, 11.5)", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Settings" }).click();
    const checks = page.locator('input[type="checkbox"]');
    await checks.nth(0).check();
    await checks.nth(3).check();
    await page.reload();
    await page.getByRole("button", { name: "Settings" }).click();
    await expect(page.locator('input[type="checkbox"]').nth(0)).toBeChecked();
    await expect(page.locator('input[type="checkbox"]').nth(3)).toBeChecked();

    await page.evaluate(() => {
      localStorage.setItem("cuyo.progress.v1", "{bad-json");
      localStorage.setItem("cuyo.settings.v1", "{bad-json");
      localStorage.setItem("cuyo.catalogue.v1", "{bad-json");
    });
    await page.reload();
    await expect(page.getByRole("heading", { name: "Cuyo" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Play Noseballs" })).toBeVisible();
  });
});
