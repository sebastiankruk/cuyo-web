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
"""Scan cuyo-web repository and resolve MemPalace scopes under wing 'cuyo'."""

import fnmatch
import json
import os
import sys
from pathlib import Path
from typing import Any

WING = "cuyo"
SKIP_EXTENSIONS = {
  ".png", ".jpg", ".jpeg", ".webp", ".gif", ".ico", ".svg",
  ".pyc", ".bin", ".tar", ".gz", ".zip", ".dump", ".db", ".sha256",
}
FAST_PRUNE_DIRS = {
  "node_modules", ".git", ".venv", "dist", "build", "coverage", "__pycache__",
  ".codegraph", ".cuyo-mempalace", "playwright-report", "test-results",
  "upstream-cuyo",
}


def should_exclude(rel_path: str, patterns: list[str]) -> bool:
  """Return True if *rel_path* matches any exclusion pattern."""
  norm = rel_path.replace("\\", "/")
  name = Path(norm).name
  for pattern in patterns:
    p = pattern.replace("\\", "/").strip("/")
    if fnmatch.fnmatch(norm, p) or fnmatch.fnmatch(name, p):
      return True
    if p and (norm == p or norm.startswith(p + "/") or f"/{p}/" in f"/{norm}/"):
      return True
  return False


def get_version(root: Path) -> str:
  """Read canonical project version from package.json."""
  pkg_path = root / "package.json"
  if pkg_path.exists():
    try:
      data = json.loads(pkg_path.read_text(encoding="utf-8"))
      version = data.get("version")
      if isinstance(version, str) and version:
        return version
    except (OSError, json.JSONDecodeError):
      pass
  return "0.3.0"


def load_config(root: Path) -> dict[str, Any]:
  """Load .cuyo-mempalace-scope.json."""
  cfg_path = root / ".cuyo-mempalace-scope.json"
  if not cfg_path.exists():
    return {}
  data = json.loads(cfg_path.read_text(encoding="utf-8"))
  return data if isinstance(data, dict) else {}


def resolve_scopes(root: Path) -> tuple[list[dict[str, Any]], list[dict[str, Any]], str]:
  """Resolve project and conversation scopes for wing 'cuyo'."""
  cfg = load_config(root)
  wing = str(cfg.get("wing", WING))
  if wing != WING:
    raise ValueError(f"Expected MemPalace wing '{WING}', got '{wing}' — refusing cross-wing config.")
  excludes: list[str] = list(cfg.get("exclude", []))
  version = get_version(root)

  project_scopes: list[dict[str, Any]] = []
  for scope in cfg.get("scopes", []):
    target = root / scope
    if not target.exists():
      continue
    if target.is_file():
      rel = str(target.relative_to(root))
      if not should_exclude(rel, excludes):
        project_scopes.append({"path": rel, "type": "file", "mode": "projects", "count": 1, "files": [rel]})
      continue
    files: list[str] = []
    for dirpath, dirnames, filenames in os.walk(target):
      dirnames[:] = [
        d for d in sorted(dirnames)
        if d not in FAST_PRUNE_DIRS and not should_exclude(str((Path(dirpath) / d).relative_to(root)), excludes)
      ]
      for fname in sorted(filenames):
        item = Path(dirpath) / fname
        if item.suffix.lower() in SKIP_EXTENSIONS:
          continue
        rel = str(item.relative_to(root))
        if not should_exclude(rel, excludes):
          files.append(rel)
    if files:
      project_scopes.append({"path": scope, "type": "dir", "mode": "projects", "count": len(files), "files": files})

  convos_scopes: list[dict[str, Any]] = []
  for scope in cfg.get("convos_scopes", [".context/ai-memory"]):
    base = root / scope
    target = base / version if (base / version).exists() else base
    if not target.exists():
      continue
    conv_files: list[str] = []
    for dirpath, dirnames, filenames in os.walk(target):
      dirnames[:] = [d for d in sorted(dirnames) if d != "archive"]
      for fname in sorted(filenames):
        if not fname.endswith(".md"):
          continue
        rel = str((Path(dirpath) / fname).relative_to(root))
        if not should_exclude(rel, excludes):
          conv_files.append(rel)
    if conv_files:
      convos_scopes.append({
        "path": str(target.relative_to(root)),
        "type": "dir",
        "mode": "convos",
        "version": version,
        "count": len(conv_files),
        "files": conv_files,
      })

  return project_scopes, convos_scopes, version


def main() -> None:
  """Generate .cuyo-mempalace/scope_manifest.json."""
  root = Path.cwd()
  project_scopes, convos_scopes, version = resolve_scopes(root)
  state_dir = root / ".cuyo-mempalace"
  state_dir.mkdir(parents=True, exist_ok=True)
  manifest = {
    "version": version,
    "wing": WING,
    "project_scopes": project_scopes,
    "convos_scopes": convos_scopes,
  }
  manifest_path = state_dir / "scope_manifest.json"
  manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
  if "--json" in sys.argv:
    print(json.dumps(manifest, indent=2))
    return
  print(f"Cuyo MemPalace scope manifest written: {manifest_path.relative_to(root)} (wing={WING}, version={version})")
  print(f"  Project scopes: {len(project_scopes)} ({sum(s['count'] for s in project_scopes)} files)")
  print(f"  Convos scopes:  {len(convos_scopes)} ({sum(s['count'] for s in convos_scopes)} files)")


if __name__ == "__main__":
  main()
