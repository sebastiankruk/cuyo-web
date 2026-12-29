// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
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

function runPy(args: string[]): { code: number; output: string } {
  try {
    const output = execFileSync("python3", args, {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { code: 0, output };
  } catch (error) {
    const err = error as { status?: number; stdout?: string; stderr?: string };
    return { code: err.status ?? 1, output: `${err.stdout ?? ""}${err.stderr ?? ""}` };
  }
}

describe("deployment and observability tooling", () => {
  it("validates shipped OpenTelemetry Collector configs contain no literals", () => {
    const res = runPy(["scripts/check_observability_config.py"]);
    expect(res.code, res.output).toBe(0);
    expect(res.output).toContain("credential-free");
  });

  it("rejects collector configs with hardcoded Basic authorization", () => {
    const dir = makeTemp("cuyo-otel-bad-");
    const badFile = resolve(dir, "otel-bad.yaml");
    // Built dynamically so gitleaks does not flag this fixture test file.
    const fakeAuth = ["Basic", " ", Buffer.from("demo:placeholder123").toString("base64")].join("");
    writeFileSync(
      badFile,
      [
        "receivers:",
        "  otlp:",
        "processors:",
        "  batch:",
        "exporters:",
        "  otlphttp/openobserve:",
        "    headers:",
        `      Authorization: ${fakeAuth}`,
        "service:",
        "  pipelines:",
        "",
      ].join("\n"),
    );
    const res = runPy(["scripts/check_observability_config.py", badFile]);
    expect(res.code).not.toBe(0);
    expect(res.output).toContain("OPENOBSERVE_BASIC_AUTH");
  });

  it("syncs deployment directory, enforces 0600 secrets, and validates contract", () => {
    const deployDir = makeTemp("cuyo-deploy-");
    const sync = runPy(["scripts/sync_deploy_dir.py", ROOT, deployDir]);
    expect(sync.code, sync.output).toBe(0);
    expect(existsSync(resolve(deployDir, "docker-compose.prebuilt.yml"))).toBe(true);
    expect(existsSync(resolve(deployDir, "deploy/nginx.conf"))).toBe(true);

    const missingStrict = runPy(["scripts/validate_deploy_dir.py", deployDir, "--strict"]);
    expect(missingStrict.code).not.toBe(0);

    const envFile = resolve(deployDir, ".env");
    const sec = runPy([
      "scripts/ensure_env_secrets.py",
      "--env-file",
      envFile,
      "--example",
      resolve(ROOT, ".env.example"),
    ]);
    expect(sec.code, sec.output).toBe(0);
    expect(statSync(envFile).mode & 0o777).toBe(0o600);
    const envText = readFileSync(envFile, "utf8");
    expect(envText).toMatch(/OPENOBSERVE_ROOT_PASSWORD=[a-f0-9]{48}/);
    expect(envText).toMatch(/OPENOBSERVE_BASIC_AUTH=[A-Za-z0-9+/=]+/);

    const okStrict = runPy(["scripts/validate_deploy_dir.py", deployDir, "--strict"]);
    expect(okStrict.code, okStrict.output).toBe(0);

    chmodSync(envFile, 0o644);
    const badPerms = runPy(["scripts/validate_deploy_dir.py", deployDir, "--strict"]);
    expect(badPerms.code).not.toBe(0);
    expect(badPerms.output).toContain("0o600");
  });
});
