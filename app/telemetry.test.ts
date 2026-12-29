// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildOtlpLogPayload,
  initTelemetry,
  isTelemetryEnabled,
  sendTelemetry,
} from "./telemetry.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("browser telemetry", () => {
  it("is disabled by default and only activates for exact 'true'", () => {
    expect(isTelemetryEnabled(undefined)).toBe(false);
    expect(isTelemetryEnabled("")).toBe(false);
    expect(isTelemetryEnabled("false")).toBe(false);
    expect(isTelemetryEnabled("1")).toBe(false);
    expect(isTelemetryEnabled("true")).toBe(true);
    expect(initTelemetry(undefined)).toBe(false);
    expect(initTelemetry("false")).toBe(false);
  });

  it("builds a valid OTLP/HTTP JSON log record with typed attributes", () => {
    const payload = buildOtlpLogPayload(
      {
        severity: "ERROR",
        name: "window.error",
        message: "boom",
        attributes: { filename: "main.js", lineno: 42 },
      },
      "cuyo-web",
      1_700_000_000_000,
    );
    const resource = payload.resourceLogs[0].resource.attributes[0];
    const record = payload.resourceLogs[0].scopeLogs[0].logRecords[0];
    expect(resource).toEqual({
      key: "service.name",
      value: { stringValue: "cuyo-web" },
    });
    expect(record.timeUnixNano).toBe("1700000000000000000");
    expect(record.severityText).toBe("ERROR");
    expect(record.body.stringValue).toBe("window.error: boom");
    expect(record.attributes).toEqual([
      { key: "filename", value: { stringValue: "main.js" } },
      { key: "lineno", value: { intValue: "42" } },
    ]);
  });

  it("falls back to fetch and swallows transport failures", () => {
    const fetchSpy = vi.fn().mockRejectedValue(new Error("offline"));
    vi.stubGlobal("navigator", {});
    vi.stubGlobal("fetch", fetchSpy);

    expect(() => {
      sendTelemetry({
        severity: "INFO",
        name: "page.load",
        message: "ok",
      });
    }).not.toThrow();

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy.mock.calls[0]?.[0]).toBe("/otel/v1/logs");
  });

  it("prefers sendBeacon when available", () => {
    const beaconSpy = vi.fn().mockReturnValue(true);
    const fetchSpy = vi.fn();
    vi.stubGlobal("navigator", { sendBeacon: beaconSpy });
    vi.stubGlobal("fetch", fetchSpy);

    sendTelemetry({
      severity: "INFO",
      name: "page.load",
      message: "ok",
    });

    expect(beaconSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
