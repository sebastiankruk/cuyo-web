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
"""Execute scoped MemPalace mining strictly under wing 'cuyo'."""

import argparse
import hashlib
import json
import shutil
import subprocess
import sys
import time
from pathlib import Path

WING = "cuyo"


def find_mempalace() -> str:
  """Locate mempalace executable or exit 1 with guidance."""
  venv_bin = Path.cwd() / ".venv" / "bin" / "mempalace"
  if venv_bin.exists():
    return str(venv_bin)
  system_bin = shutil.which("mempalace")
  if system_bin:
    return system_bin
  print("mempalace CLI not found (checked .venv/bin/mempalace and PATH).", file=sys.stderr)
  print("Install mempalace and re-run make mempalace-index.", file=sys.stderr)
  sys.exit(1)


def is_sensitive_target(target_path: Path) -> bool:
  """Reject credential, key, certificate, and environment file targets."""
  name = target_path.name.lower()
  path_str = str(target_path).lower()
  if name.startswith(".env") or ".env." in name:
    return True
  if any(name.endswith(ext) for ext in (".key", ".pem", ".pfx", ".pkcs12", ".crt", ".dump")):
    return True
  return any(kw in path_str for kw in ("secret", "credential", "password", "id_rsa", "id_ed25519", "auth.json"))


def compute_fingerprint(root: Path, files: list[str]) -> str:
  """Compute deterministic SHA-256 fingerprint for a scope's file list."""
  h = hashlib.sha256()
  for rel in sorted(files):
    p = root / rel
    try:
      st = p.stat()
      h.update(f"{rel}:{st.st_size}:{st.st_mtime_ns}\n".encode("utf-8"))
    except OSError:
      h.update(f"{rel}:missing\n".encode("utf-8"))
  return h.hexdigest()


def mine_scope(mempalace_bin: str, target: str, mode: str, dry_run: bool = False) -> int:
  """Invoke mempalace mine strictly pinned to --wing cuyo."""
  cmd = [mempalace_bin, "mine", target, "--mode", mode, "--wing", WING]
  if dry_run:
    cmd.append("--dry-run")
  print(f">> {' '.join(cmd)}")
  if dry_run:
    return 0
  return subprocess.run(cmd, text=True).returncode


def main() -> None:
  """CLI entrypoint."""
  parser = argparse.ArgumentParser(description="Mine scoped cuyo-web files into MemPalace (wing: cuyo)")
  parser.add_argument("target", nargs="?", help="Optional specific file or directory")
  parser.add_argument("--dry-run", action="store_true", help="Report planned commands without modifying palace")
  parser.add_argument("--force", action="store_true", help="Ignore fingerprint cache and re-mine all scopes")
  parser.add_argument("--mode", choices=["projects", "convos"], help="Override mining mode for a single target")
  args = parser.parse_args()

  root = Path.cwd()
  if args.target:
    target_path = Path(args.target)
    if is_sensitive_target(target_path):
      print(f"ERROR: Refusing to mine sensitive target: {args.target}", file=sys.stderr)
      sys.exit(2)
    if not target_path.exists():
      print(f"ERROR: Target path does not exist: {args.target}", file=sys.stderr)
      sys.exit(1)
    mempalace_bin = find_mempalace() if not args.dry_run else "mempalace"
    mode = args.mode or ("convos" if "ai-memory" in str(target_path) else "projects")
    sys.exit(mine_scope(mempalace_bin, str(target_path), mode=mode, dry_run=args.dry_run))

  state_dir = root / ".cuyo-mempalace"
  manifest_path = state_dir / "scope_manifest.json"
  if not manifest_path.exists() or args.force:
    scan_script = root / ".agents" / "skills" / "cuyo-mempalace" / "scripts" / "scan_scope.py"
    subprocess.run([sys.executable, str(scan_script)], check=True)

  manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
  if manifest.get("wing") != WING:
    print(f"ERROR: Manifest wing '{manifest.get('wing')}' != '{WING}'. Aborting.", file=sys.stderr)
    sys.exit(2)

  mempalace_bin = find_mempalace() if not args.dry_run else "mempalace"
  fp_path = state_dir / "scope_fingerprints.json"
  cached: dict[str, str] = {}
  if fp_path.exists() and not args.force:
    try:
      cached = json.loads(fp_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
      cached = {}

  started = time.time()
  mined = 0
  skipped = 0
  failed = 0
  for scope in manifest.get("project_scopes", []):
    key = f"projects:{scope['path']}"
    fp = compute_fingerprint(root, scope.get("files", []))
    if not args.force and not args.dry_run and cached.get(key) == fp:
      skipped += 1
      continue
    rc = mine_scope(mempalace_bin, scope["path"], mode="projects", dry_run=args.dry_run)
    if rc == 0:
      mined += 1
      if not args.dry_run:
        cached[key] = fp
    else:
      failed += 1

  for scope in manifest.get("convos_scopes", []):
    key = f"convos:{scope['path']}"
    fp = compute_fingerprint(root, scope.get("files", []))
    if not args.force and not args.dry_run and cached.get(key) == fp:
      skipped += 1
      continue
    rc = mine_scope(mempalace_bin, scope["path"], mode="convos", dry_run=args.dry_run)
    if rc == 0:
      mined += 1
      if not args.dry_run:
        cached[key] = fp
    else:
      failed += 1

  if not args.dry_run and mined > 0:
    fp_path.write_text(json.dumps(cached, indent=2), encoding="utf-8")

  print(
    f"Done in {time.time() - started:.2f}s "
    f"(wing={WING}, mined={mined}, skipped={skipped}, failed={failed}, dry_run={args.dry_run})"
  )
  if failed > 0:
    sys.exit(1)


if __name__ == "__main__":
  main()
