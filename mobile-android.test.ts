// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = import.meta.dirname;

describe("Capacitor Android offline APK wiring", () => {
  it("configures me.kruk.cuyo bundling dist/ offline", () => {
    const cap = readFileSync(resolve(ROOT, "capacitor.config.ts"), "utf8");
    expect(cap).toContain('appId: "me.kruk.cuyo"');
    expect(cap).toContain('appName: "Cuyo"');
    expect(cap).toContain('webDir: "dist"');
    expect(cap).toContain('androidScheme: "https"');

    const gradle = readFileSync(resolve(ROOT, "android/app/build.gradle"), "utf8");
    expect(gradle).toContain('applicationId "me.kruk.cuyo"');
  });

  it("documents both PWA and APK install paths and attaches APK in release.yml", () => {
    const doc = readFileSync(resolve(ROOT, "docs/android.md"), "utf8");
    expect(doc).toContain("Install as a PWA");
    expect(doc).toContain("cuyo-vX.Y.Z-android-debug.apk");
    expect(doc).toContain("make mobile-android-apk");

    const release = readFileSync(resolve(ROOT, ".github/workflows/release.yml"), "utf8");
    expect(release).toContain("./gradlew assembleDebug");
    expect(release).toContain("cuyo-v${VERSION}-android-debug.apk");
    expect(release).toContain("npx cap sync android");
  });
});
