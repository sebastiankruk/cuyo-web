#!/usr/bin/env bash
# Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
#
# This program is free software: you can redistribute it and/or modify
# it under the terms of the GNU Affero General Public License as published
# by the Free Software Foundation, either version 3 of the License, or
# (at your option) any later version.
#
# This program is distributed in the hope that it will be useful,
# but WITHOUT ANY WARRANTY; without even the implied warranty of
# MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
# GNU Affero General Public License for more details.
#
# You should have received a copy of the GNU Affero General Public License
# along with this program. If not, see <https://www.gnu.org/licenses/>.
#
# sync_agy_memory.sh — Sync Antigravity session transcripts for one version.
#
# Usage: scripts/sync_agy_memory.sh <VERSION>
#   VERSION  cuyo-web version string (e.g. 0.3.0)
#
# Redacts secrets using 14+ patterns via compiled Python regexes and fails closed
# if the redaction self-test probe fails.

set -euo pipefail

VERSION="${1:-}"
if [[ -z "$VERSION" ]]; then
  printf 'Usage: %s VERSION\n' "$0" >&2
  exit 1
fi

PYTHON_BIN="${CUYO_PYTHON:-python3}"
if ! command -v "$PYTHON_BIN" >/dev/null 2>&1; then
  printf 'sync_agy_memory: python3 not found on PATH.\n' >&2
  exit 1
fi

exec "$PYTHON_BIN" - "$VERSION" <<'PYEOF'
import json
import os
from pathlib import Path
import re
import sys

version = sys.argv[1]
REDACTION = "[REDACTED]"

# Secret redaction rules (ordered most specific first).
REDACT_RULES: tuple[tuple[re.Pattern[str], str], ...] = (
  (re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----.*?-----END [A-Z ]*PRIVATE KEY-----", re.DOTALL), REDACTION),
  (re.compile(r"AKIA[0-9A-Z]{16}"), REDACTION),
  (re.compile(r"AIza[0-9A-Za-z_-]{35}"), REDACTION),
  (re.compile(r"sk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{16,}"), REDACTION),
  (re.compile(r"gh[pousr]_[A-Za-z0-9]{20,}"), REDACTION),
  (re.compile(r"github_pat_[A-Za-z0-9_]{20,}"), REDACTION),
  (re.compile(r"sk-ant-[A-Za-z0-9_-]{16,}"), REDACTION),
  (re.compile(r"(?:sk|rk|pk)_(?:live|test)_[A-Za-z0-9]{16,}"), REDACTION),
  (re.compile(r"xox[abposr]-[A-Za-z0-9-]{10,}"), REDACTION),
  (re.compile(r"eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}"), REDACTION),
  (re.compile(r"\b[A-Za-z0-9_-]{43}="), REDACTION),
  (re.compile(r'(?i)(proxy-authorization"?\s*[:=]\s*"?)[^\s"\\,;]+'), rf"\1{REDACTION}"),
  (re.compile(r'(?i)(authorization"?\s*[:=]\s*"?)[^\s"\\,;]+'), rf"\1{REDACTION}"),
  (re.compile(r"(?i)(bearer\s+)[A-Za-z0-9._~+/=-]{8,}"), rf"\1{REDACTION}"),
  (re.compile(r"(?i)(basic\s+)[A-Za-z0-9+/=]{8,}"), rf"\1{REDACTION}"),
  (re.compile(r"([a-zA-Z][a-zA-Z0-9+.-]*://)([^:/@\s]+):([^@/\s]+)@"), rf"\1\2:{REDACTION}@"),
  (
    re.compile(
      r'(?i)([A-Z0-9_.-]*(?:SECRET|PASSWORD|PASSWD|API_?KEY|TOKEN|CREDENTIALS?|PRIVATE_KEY|SALT|DSN|BASIC_AUTH)[A-Z0-9_.-]*"?\s*[:=]\s*"?)[^\s"\',;&)]+'
    ),
    rf"\1{REDACTION}",
  ),
)


def redact(text: str) -> str:
  for pattern, replacement in REDACT_RULES:
    text = pattern.sub(replacement, text)
  return text


# Fail closed: prove redaction fires before touching disk.
probe_in = 'SECRET_KEY="notarealsecretbutlongenough" AKIAIOSFODNN7EXAMPLE'
probe_out = redact(probe_in)
if REDACTION not in probe_out or "notarealsecretbutlongenough" in probe_out or "AKIAIOSFODNN7EXAMPLE" in probe_out:
  print("sync_agy_memory: secret redaction self-test failed; refusing to sync.", file=sys.stderr)
  sys.exit(1)

AUTO_SKIP_MARKERS = (
  "CRITICAL: Respond ONLY with the requested JSON payload",
  "Task: Harmonize and merge concepts",
  "Task: Extract concepts, relationships",
  "Task: Extract concepts, properties",
  "You are an expert ontology engineer",
)

dest_dir = Path(".context/ai-memory") / version
dest_dir.mkdir(parents=True, exist_ok=True)

home = Path.home()
brain_dirs = (
  home / ".gemini" / "antigravity" / "brain",
  home / ".gemini" / "antigravity-cli" / "brain",
  home / ".gemini" / "antigravity-ide" / "brain",
)

synced = 0
skipped_old = 0
skipped_no_match = 0
redacted_files = 0

for brain_dir in brain_dirs:
  if not brain_dir.is_dir():
    continue
  for transcript in sorted(brain_dir.rglob("transcript_full.jsonl")):
    try:
      raw_text = transcript.read_text(encoding="utf-8", errors="replace")
    except OSError:
      skipped_no_match += 1
      continue

    lower_text = raw_text.lower()
    if version not in raw_text or ("cuyo-web" not in lower_text and "cuyo" not in lower_text):
      skipped_no_match += 1
      continue
    if any(marker in raw_text for marker in AUTO_SKIP_MARKERS):
      skipped_no_match += 1
      continue

    rel = transcript.relative_to(brain_dir)
    convo_id = rel.parts[0]
    dest_file = dest_dir / f"{convo_id}.md"

    if dest_file.exists() and transcript.stat().st_mtime <= dest_file.stat().st_mtime:
      skipped_old += 1
      continue

    chunks: list[str] = []
    for line in raw_text.splitlines():
      if not line.strip():
        continue
      try:
        step = json.loads(line)
      except json.JSONDecodeError:
        continue
      parts = [
        f"## Step {step.get('step_index', '?')} — {step.get('source', '')} (`{step.get('type', '')}`) *[{step.get('created_at', '')}]*\n\n"
      ]
      thinking = step.get("thinking")
      if thinking:
        parts.append("> **Thinking:**\n> " + str(thinking).replace("\n", "\n> ") + "\n\n")
      tool_calls = step.get("tool_calls")
      if tool_calls:
        parts.append("```json\n" + json.dumps(tool_calls, ensure_ascii=False) + "\n```\n\n")
      content = step.get("content")
      if content:
        parts.append(str(content) + "\n\n")
      parts.append("---\n")
      chunks.append("".join(parts))

    rendered = "".join(chunks)
    scrubbed = redact(rendered)
    if scrubbed != rendered:
      redacted_files += 1
    dest_file.write_text(scrubbed, encoding="utf-8")
    os.chmod(dest_file, 0o600)
    print(str(dest_file))
    synced += 1

print(
  f"sync_agy_memory: synced={synced}  redacted={redacted_files}  "
  f"skipped_no_match={skipped_no_match}  skipped_up_to_date={skipped_old}"
)
PYEOF
