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
"""Verify OpenTelemetry Collector YAML configs contain required sections and no literal secrets.

Uses Python 3 standard library only (cuyo-web has no Python virtualenv or PyYAML).
"""

import argparse
import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_FILES = (
  REPO_ROOT / "deploy" / "otel-collector-local.yaml",
  REPO_ROOT / "deploy" / "otel-collector-prod.yaml",
)
REQUIRED_SECTIONS = ("receivers:", "processors:", "exporters:", "service:")
AUTH_LINE_RE = re.compile(r"^\s*Authorization:\s*(.+?)\s*$", re.MULTILINE)
ENV_SUBST_RE = re.compile(r'\$\{env:OPENOBSERVE_BASIC_AUTH\}')


def check_file(path: Path) -> list[str]:
  problems: list[str] = []
  if not path.exists():
    return [f"{path}: missing"]
  raw = path.read_text(encoding="utf-8")
  for section in REQUIRED_SECTIONS:
    if re.search(rf"^{re.escape(section)}\s*$", raw, re.MULTILINE) is None:
      problems.append(f"{path}: missing top-level section {section}")
  auth_matches = AUTH_LINE_RE.findall(raw)
  if not auth_matches:
    problems.append(f"{path}: missing Authorization header under otlphttp exporter")
  for value in auth_matches:
    if not ENV_SUBST_RE.search(value):
      problems.append(f"{path}: Authorization header must use ${{env:OPENOBSERVE_BASIC_AUTH}}")
  if re.search(r"Basic\s+[A-Za-z0-9+/=]{12,}", raw):
    problems.append(f"{path}: literal Basic auth credential detected")
  return problems


def main() -> int:
  parser = argparse.ArgumentParser(description=__doc__)
  parser.add_argument("files", nargs="*", type=Path, help="Optional config files to validate")
  args = parser.parse_args()
  targets = tuple(args.files) if args.files else DEFAULT_FILES
  problems: list[str] = []
  for target in targets:
    problems.extend(check_file(target.resolve()))
  if problems:
    for problem in problems:
      print(f"FAIL: {problem}", file=sys.stderr)
    return 1
  print(f"OK: {len(targets)} OpenTelemetry Collector config(s) valid and credential-free.")
  return 0


if __name__ == "__main__":
  sys.exit(main())
