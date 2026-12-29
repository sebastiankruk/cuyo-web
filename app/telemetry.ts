// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Opt-in client telemetry posted to same-origin `/otel/v1/logs`.
 *
 * Disabled by default in local development. Preview and production container
 * builds enable it via `VITE_OTEL_ENABLED=true`. No credentials are embedded in
 * browser code; Nginx proxies `/otel/` to the internal OpenTelemetry Collector.
 */

export interface TelemetryEvent {
  readonly severity: "INFO" | "ERROR";
  readonly name: string;
  readonly message: string;
  readonly attributes?: Readonly<Record<string, string | number>>;
}

export interface OtlpLogPayload {
  readonly resourceLogs: readonly [
    {
      readonly resource: {
        readonly attributes: readonly {
          readonly key: string;
          readonly value: { readonly stringValue: string };
        }[];
      };
      readonly scopeLogs: readonly [
        {
          readonly scope: { readonly name: string };
          readonly logRecords: readonly [
            {
              readonly timeUnixNano: string;
              readonly severityText: string;
              readonly body: { readonly stringValue: string };
              readonly attributes: readonly {
                readonly key: string;
                readonly value: {
                  readonly stringValue?: string;
                  readonly intValue?: string;
                };
              }[];
            },
          ];
        },
      ];
    },
  ];
}

export function isTelemetryEnabled(flag: string | undefined): boolean {
  return flag === "true";
}

export function buildOtlpLogPayload(
  event: TelemetryEvent,
  serviceName = "cuyo-web",
  nowMs = Date.now(),
): OtlpLogPayload {
  const attrs = Object.entries(event.attributes ?? {}).map(([key, value]) => ({
    key,
    value:
      typeof value === "number"
        ? { intValue: String(Math.round(value)) }
        : { stringValue: value },
  }));

  return {
    resourceLogs: [
      {
        resource: {
          attributes: [
            { key: "service.name", value: { stringValue: serviceName } },
          ],
        },
        scopeLogs: [
          {
            scope: { name: "cuyo-web.browser" },
            logRecords: [
              {
                timeUnixNano: String(BigInt(Math.round(nowMs)) * 1_000_000n),
                severityText: event.severity,
                body: { stringValue: `${event.name}: ${event.message}` },
                attributes: attrs,
              },
            ],
          },
        ],
      },
    ],
  };
}

export function sendTelemetry(
  event: TelemetryEvent,
  endpoint = "/otel/v1/logs",
): void {
  const body = JSON.stringify(buildOtlpLogPayload(event));
  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon(endpoint, blob)) return;
    }
    if (typeof fetch === "function") {
      void fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
        keepalive: true,
      }).catch(() => undefined);
    }
  } catch {
    // Telemetry failures must never disrupt gameplay.
  }
}

export function initTelemetry(
  flag: string | undefined = import.meta.env?.VITE_OTEL_ENABLED,
): boolean {
  if (!isTelemetryEnabled(flag) || typeof window === "undefined") {
    return false;
  }

  window.addEventListener("error", (event) => {
    sendTelemetry({
      severity: "ERROR",
      name: "window.error",
      message: event.message || "Unhandled script error",
      attributes: {
        filename: event.filename || "",
        lineno: event.lineno || 0,
      },
    });
  });

  window.addEventListener("unhandledrejection", (event) => {
    const reason = event.reason;
    const message =
      reason instanceof Error ? reason.message : String(reason ?? "Unhandled rejection");
    sendTelemetry({
      severity: "ERROR",
      name: "window.unhandledrejection",
      message,
    });
  });

  window.addEventListener("load", () => {
    const nav = performance.getEntriesByType?.("navigation")[0] as
      | PerformanceNavigationTiming
      | undefined;
    if (!nav) return;
    sendTelemetry({
      severity: "INFO",
      name: "page.load",
      message: "Navigation timing recorded",
      attributes: {
        loadEventEndMs: nav.loadEventEnd,
        domInteractiveMs: nav.domInteractive,
      },
    });
  });

  return true;
}
