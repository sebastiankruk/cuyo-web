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
"""Validate a cuyo-web deployment directory against the runtime contract."""

import argparse
import sys
from pathlib import Path

REQUIRED_FILES = (
  "docker-compose.prebuilt.yml",
  "docker-compose.monitoring.yml",
  "deploy/otel-collector-local.yaml",
  "deploy/otel-collector-prod.yaml",
  "deploy/nginx.conf",
)


def validate_dir(target: Path, strict: bool = False) -> list[str]:
  problems: list[str] = []
  if not target.is_dir():
    return [f"Deployment directory does not exist: {target}"]
  for rel in REQUIRED_FILES:
    if not (target / rel).exists():
      problems.append(f"Missing required file: {rel}")
  env_file = target / ".env"
  if strict and not env_file.exists():
    problems.append("Missing .env file (strict mode)")
  elif env_file.exists():
    mode = env_file.stat().st_mode & 0o777
    if mode & 0o077:
      problems.append(f".env permissions are {oct(mode)}, expected 0o600")
  return problems


def main() -> int:
  parser = argparse.ArgumentParser(description=__doc__)
  parser.add_argument("target", type=Path)
  parser.add_argument("--strict", action="store_true")
  args = parser.parse_args()
  problems = validate_dir(args.target.resolve(), strict=args.strict)
  if problems:
    for problem in problems:
      print(f"FAIL: {problem}", file=sys.stderr)
    return 1
  print(f"OK: deployment directory {args.target} satisfies contract.")
  return 0


if __name__ == "__main__":
  sys.exit(main())
