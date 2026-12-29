// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const ROOT = resolve(import.meta.dirname);
const created: string[] = [];

afterAll(() => {
  for (const dir of created) rmSync(dir, { recursive: true, force: true });
});

function makeTemp(prefix: string): string {
  const dir = mkdtempSync(resolve(tmpdir(), prefix));
  created.push(dir);
  return dir;
}

function runCmd(
  cmd: string,
  args: string[],
  env?: NodeJS.ProcessEnv,
): { code: number; output: string } {
  try {
    const out = execFileSync(cmd, args, {
      cwd: ROOT,
      env: env ?? process.env,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { code: 0, output: out };
  } catch (error) {
    const err = error as { status?: number; stdout?: string; stderr?: string };
    return { code: err.status ?? 1, output: `${err.stdout ?? ""}${err.stderr ?? ""}` };
  }
}

function seedFixture(changelog: string, license = "AGPL-3.0-or-later", version = "0.3.0"): string {
  const dir = makeTemp("cuyo-release-");
  writeFileSync(resolve(dir, "package.json"), JSON.stringify({ name: "x", version, license }));
  writeFileSync(
    resolve(dir, "package-lock.json"),
    JSON.stringify({ name: "x", version, packages: { "": { name: "x", version } } }),
  );
  writeFileSync(resolve(dir, "CHANGELOG.md"), changelog);
  return dir;
}

const SAMPLE_CHANGELOG = `# Changelog

## [Unreleased]

### Added

- Something playable.

## [0.3.0] - 2026-10-02

Initial release.

[Unreleased]: https://github.com/sebastiankruk/cuyo-web/compare/v0.3.0...HEAD
`;

describe("secret scanning script", () => {
  it("passes on a clean temporary directory", () => {
    const dir = makeTemp("cuyo-clean-scan-");
    writeFileSync(resolve(dir, "notes.txt"), "harmless text\n");
    const res = runCmd("python3", ["scripts/run_secret_scan.py", "--tree", "--target", dir]);
    expect(res.code, res.output).toBe(0);
    expect(res.output).toContain("OK: the secret scan is green.");
  });

  it("fails closed when a synthetic credential is present", () => {
    const dir = makeTemp("cuyo-dirty-scan-");
    // Built dynamically so this test file itself never triggers gitleaks.
    const fakeToken = ["ghp", "_", "A1B2C3D4E5F6G7H8I9J0K1L2M3N4O5P6Q7R8"].join("");
    writeFileSync(resolve(dir, "leak.txt"), `TOKEN=${fakeToken}\n`);
    const res = runCmd("python3", ["scripts/run_secret_scan.py", "--tree", "--target", dir]);
    expect(res.code, res.output).toBe(1);
    expect(res.output).toContain("FAIL: working tree");
  });
});

describe("version and release scripts", () => {
  it("prints the canonical version from package.json", () => {
    const res = runCmd("node", ["scripts/version.mjs"]);
    expect(res.code).toBe(0);
    expect(res.output.trim()).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("bumps patch, minor, and explicit versions cleanly", () => {
    const dir = seedFixture(SAMPLE_CHANGELOG);
    const env = { ...process.env, CUYO_RELEASE_DATE: "2026-12-29" };
    const dry = runCmd("node", ["scripts/version.mjs", "bump", "patch", "--dry-run", "--root", dir], env);
    expect(dry.code, dry.output).toBe(0);
    expect(dry.output).toContain("0.3.0 -> 0.3.1");
    expect(JSON.parse(readFileSync(resolve(dir, "package.json"), "utf8")).version).toBe("0.3.0");

    const bump = runCmd("node", ["scripts/version.mjs", "bump", "minor", "--root", dir], env);
    expect(bump.code, bump.output).toBe(0);
    expect(JSON.parse(readFileSync(resolve(dir, "package.json"), "utf8")).version).toBe("0.4.0");
    expect(JSON.parse(readFileSync(resolve(dir, "package-lock.json"), "utf8")).version).toBe("0.4.0");
    const log = readFileSync(resolve(dir, "CHANGELOG.md"), "utf8");
    expect(log).toContain("## [Unreleased]\n\n## [0.4.0] - 2026-12-29");
    expect(log).toContain("[0.4.0]: https://github.com/sebastiankruk/cuyo-web/compare/v0.3.0...v0.4.0");
  });

  it("refuses to bump when [Unreleased] is empty", () => {
    const emptyLog = "# Changelog\n\n## [Unreleased]\n\n## [0.3.0] - 2026-10-02\n\nBody.\n";
    const dir = seedFixture(emptyLog);
    const res = runCmd("node", ["scripts/version.mjs", "bump", "patch", "--root", dir]);
    expect(res.code).not.toBe(0);
    expect(res.output).toContain("empty");
  });

  it("validates matching release metadata and rejects licence drift", () => {
    const valid = runCmd("node", ["scripts/validate-release.mjs"]);
    expect(valid.code, valid.output).toBe(0);
    expect(valid.output).toContain("validate-release: OK");

    const badDir = seedFixture(SAMPLE_CHANGELOG, "GPL-2.0-or-later");
    const bad = runCmd("node", ["scripts/validate-release.mjs", "--root", badDir]);
    expect(bad.code).not.toBe(0);
    expect(bad.output).toContain("AGPL-3.0-or-later");
  });
});
