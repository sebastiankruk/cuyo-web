#!/usr/bin/env python3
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
"""Ensure deployment .env exists with 0600 permissions and OpenObserve credentials."""

import argparse
import base64
import os
import secrets
import sys
from pathlib import Path


def parse_env(text: str) -> tuple[list[str], dict[str, str]]:
  lines = text.splitlines()
  values: dict[str, str] = {}
  for line in lines:
    stripped = line.strip()
    if not stripped or stripped.startswith("#") or "=" not in stripped:
      continue
    key, val = stripped.split("=", 1)
    values[key.strip()] = val.strip()
  return lines, values


def upsert_key(lines: list[str], key: str, value: str) -> list[str]:
  prefix = f"{key}="
  for idx, line in enumerate(lines):
    if line.strip().startswith(prefix):
      lines[idx] = f"{key}={value}"
      return lines
  lines.append(f"{key}={value}")
  return lines


def ensure_secrets(env_path: Path, example_path: Path | None = None) -> list[str]:
  env_path.parent.mkdir(parents=True, exist_ok=True)
  if env_path.exists():
    raw = env_path.read_text(encoding="utf-8")
  elif example_path is not None and example_path.exists():
    raw = example_path.read_text(encoding="utf-8")
  else:
    raw = "OPENOBSERVE_ROOT_USER=admin@cuyo.local\nOPENOBSERVE_ROOT_PASSWORD=\nOPENOBSERVE_BASIC_AUTH=\n"

  lines, values = parse_env(raw)
  updated: list[str] = []

  user = values.get("OPENOBSERVE_ROOT_USER") or "admin@cuyo.local"
  if not values.get("OPENOBSERVE_ROOT_USER"):
    upsert_key(lines, "OPENOBSERVE_ROOT_USER", user)
    updated.append("OPENOBSERVE_ROOT_USER")

  password = values.get("OPENOBSERVE_ROOT_PASSWORD") or ""
  if not password:
    password = secrets.token_hex(24)
    upsert_key(lines, "OPENOBSERVE_ROOT_PASSWORD", password)
    updated.append("OPENOBSERVE_ROOT_PASSWORD")

  expected_basic = base64.b64encode(f"{user}:{password}".encode("utf-8")).decode("ascii")
  if values.get("OPENOBSERVE_BASIC_AUTH") != expected_basic:
    upsert_key(lines, "OPENOBSERVE_BASIC_AUTH", expected_basic)
    updated.append("OPENOBSERVE_BASIC_AUTH")

  env_path.write_text("\n".join(lines).rstrip() + "\n", encoding="utf-8")
  os.chmod(env_path, 0o600)
  return updated


def main() -> int:
  parser = argparse.ArgumentParser(description=__doc__)
  parser.add_argument("--env-file", type=Path, required=True)
  parser.add_argument("--example", type=Path, default=None)
  args = parser.parse_args()
  updated = ensure_secrets(args.env_file.resolve(), args.example.resolve() if args.example else None)
  print(f"OK: {args.env_file} secured (mode 0600, updated={len(updated)} key(s)).")
  return 0


if __name__ == "__main__":
  sys.exit(main())
