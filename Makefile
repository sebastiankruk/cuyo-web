# Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
#
# This program is free software: you can redistribute it and/or modify
# it under the terms of the GNU Affero General Public License as published
# by the Free Software Foundation, either version 3 of the License, or
# (at your option) any later version.
#
# This program is distributed in the hope that it will be useful,
# but WITHOUT ANY WARRANTY; without even the implied warranty of
# MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
# GNU Affero General Public License for more details.
#
# You should have received a copy of the GNU Affero General Public License
# along with this program. If not, see <https://www.gnu.org/licenses/>.
#
# Thin wrapper over the npm scripts. Every target here runs exactly one command,
# so there is no second definition of what "lint" means and the npm scripts stay
# usable without make. What the Makefile adds is the AI mode.
#
# See the "AiOps Environment Mode Directive" in .agents/rules/cuyo-standards.md.
.PHONY: help init dev dev-lan check lint lint-code lint-types lint-docs \
        lint-workflows lint-symlinks \
        lint-specs lint-shell check-art check-levels-upstream \
        check-version secret-scan version bump-version validate-release \
        fetch-corpus test test-engine test-e2e build \
        memory-presync codegraph-sync codegraph-index codegraph-status \
        mempalace-index mempalace-status openspec-sync-dropbox \
        knowledge-sync knowledge-sync-full \
        docker-build docker-build-preview validate-image-size \
        validate-nginx validate-observability ensure-secrets \
        preview-up preview-down preview-reconcile \
        monitoring-start monitoring-stop monitoring-reset-auth \
        deploy-sync deploy-validate deploy-verify start stop status \
        preview preview-host ingest-brand-icon clean distclean
# `coverage` is in .PHONY for a concrete reason rather than as routine: vitest's default
# `reportsDirectory` is `coverage/`, so a target named `coverage` collides with the
# directory its own first command creates, and make then reports the target "up to date"
# on every later run. Without the declaration `make coverage` succeeds while doing nothing,
# which is the worst available failure.
.PHONY: coverage

SHELL := /bin/bash

# The port the dev server listens on, and the port a Cloudflare tunnel points at.
#
# One variable, so `make dev` and the tunnel configuration cannot drift apart. It
# lives here rather than only in package.json because the tunnel config is outside
# this repository and needs a value to copy - and 5173 is Vite's default, so
# nothing currently states it. Override with `make dev PORT=8080`.
#
# `vite preview`, which serves the production bundle from dist/, uses PREVIEW_PORT.
PORT         ?= 5173
PREVIEW_PORT ?= 4173
CUYO_VERSION ?= $(shell node -p "require('./package.json').version" 2>/dev/null || echo 0.3.0)
PYTHON       ?= python3
IMAGE_PREFIX          ?= ghcr.io/sebastiankruk
PREVIEW_TAG           ?= preview
DEPLOY_DIR            ?= /opt/preview.cuyo
DEPLOY_ENV_FILE       ?= $(DEPLOY_DIR)/.env
COMPOSE_ENV_FILE      ?= .env
COMPOSE_PROJECT       ?= cuyo-web
WEB_PORT              ?= 8086
OPENOBSERVE_HOST_PORT ?= 5086
OTEL_GRPC_HOST_PORT   ?= 4337
OTEL_HTTP_HOST_PORT   ?= 4338

# Detect node/npm/npx, working from shells that have not sourced nvm - IDE
# terminals, cron, CI. Prepending the binary's own directory to PATH keeps
# `#!/usr/bin/env node` shebangs in npm/npx wrappers resolvable.
NODE     := $(shell command -v node 2>/dev/null || ls $(HOME)/.nvm/versions/node/*/bin/node 2>/dev/null | sort -V | tail -1)
NODE_DIR := $(dir $(NODE))

ifeq ($(NODE),)
  NPM = npm
  NPX = npx
else
  NPM = PATH="$(NODE_DIR):$$PATH" $(NODE_DIR)npm
  NPX = PATH="$(NODE_DIR):$$PATH" $(NODE_DIR)npx
endif

# Terser output for agents.
#
# `AI_ECHO` is `@:` in AI mode and `@echo` otherwise, so every recipe can write
# `$(AI_ECHO) "Running eslint..."` and the banner disappears without the target
# having to know which mode it is in. Same trick as iqoqo's.
#
# On the full suite this is the whole of the saving for `make test`: 485 bytes
# with banners against 406 without. Nothing here is allowed to change what the
# commands do, only what they print - a terse failure that hides the failing
# assertion would cost far more than the tokens it saves.
ifeq ($(CUYO_AI_MODE),1)
  ESLINT_FLAGS ?= --no-warn-ignored
  TSC_FLAGS    ?= --pretty false
  # `--loglevel=error` drops npm's "npm notice run ..." preamble, which is two
  # lines per invocation and says nothing.
  NPX_FLAGS    ?= --loglevel=error
  NPM_INSTALL  ?= --no-audit --no-fund --loglevel=error
  NPM_RUN      ?= --loglevel=error
  # `--logLevel warn` drops vite's success chatter - the module count, the per-file
  # gzip sizes, the elapsed time - which is eleven lines that never change. Build
  # errors are printed at error level and still show, with their stack: verified by
  # breaking the bundle graph and confirming the message survives.
  BUILD_TARGET ?= build:terse
  AI_ECHO      := @:
else
  ESLINT_FLAGS ?=
  TSC_FLAGS    ?=
  NPX_FLAGS    ?=
  NPM_INSTALL  ?=
  NPM_RUN      ?=
  BUILD_TARGET ?= build
  AI_ECHO      := @echo
endif

help:
	@echo "cuyo-web"
	@echo ""
	@echo "  make init         - Install dependencies"
	@echo ""
	@echo "Development:"
	@echo "  make dev          - Dev server on $(PORT), this machine only"
	@echo "  make dev-lan      - Dev server on $(PORT), reachable from a phone"
	@echo "  make preview      - Serve dist/ on $(PREVIEW_PORT), as deployed"
	@echo ""
	@echo "Code quality:"
	@echo "  make lint         - Everything CI runs: code, types, docs, specs"
	@echo "  make lint-code    - ESLint, including the engine/ boundary rule"
	@echo "  make lint-types   - tsc --noEmit"
	@echo "  make lint-docs    - markdownlint-cli2 over the hand-written docs"
	@echo "  make lint-workflows - actionlint over .github/workflows"
	@echo "  make lint-specs   - openspec validate --strict over the change"
	@echo "  make lint-shell   - shellcheck over scripts/"
	@echo "  make lint-symlinks - Verify agent symlinks resolve to .agents/"
	@echo "  make check-art    - Assert no upstream artwork reached dist/"
	@echo "  make check-version - Assert package.json and CHANGELOG.md agree"
	@echo "  make secret-scan  - Fail-closed gitleaks scan (history + working tree)"
	@echo "  make version      - Print canonical package.json version"
	@echo "  make bump-version v=patch|minor|major|X.Y.Z - Bump version & CHANGELOG"
	@echo "  make validate-release - Check semver, licence, and CHANGELOG invariants"
	@echo ""
	@echo "Knowledge and memory:"
	@echo "  make knowledge-sync      - Redacted agy sync + incremental CodeGraph sync"
	@echo "  make knowledge-sync-full - Full sync including MemPalace (--wing cuyo)"
	@echo "  make codegraph-sync      - Incremental CodeGraph symbol sync"
	@echo "  make codegraph-index     - Full CodeGraph AST rebuild"
	@echo "  make codegraph-status    - Show CodeGraph status"
	@echo "  make mempalace-status    - Show MemPalace status (--wing cuyo)"
	@echo "  make mempalace-index     - Mine scoped files into MemPalace (--wing cuyo)"
	@echo "  make openspec-sync-dropbox - Mirror openspec/ to .context/notes/openspec/"
	@echo ""
	@echo "Docker, deploy, and observability:"
	@echo "  make docker-build         - Build hardened Nginx container image"
	@echo "  make docker-build-preview - Build local preview container image"
	@echo "  make validate-image-size  - Check image against deploy/image-size-budget.txt"
	@echo "  make validate-nginx       - Validate deploy/nginx.conf with nginx -t"
	@echo "  make validate-observability - Validate OTel Collector configs (no secrets)"
	@echo "  make preview-up           - Deploy and start preview stack in $(DEPLOY_DIR)"
	@echo "  make preview-down         - Stop preview stack"
	@echo "  make monitoring-start     - Start OpenObserve (:$(OPENOBSERVE_HOST_PORT)) + OTel"
	@echo "  make monitoring-stop      - Stop monitoring stack"
	@echo "  make deploy-verify        - Validate $(DEPLOY_DIR) contract and .env perms"
	@echo "  make art-digests  - Regenerate the committed upstream-artwork digests"
	@echo "  make fetch-corpus - Fetch upstream Cuyo, to compare the vendored levels"
	@echo "  make picture-icons - Re-transcribe icon counts from upstream's images"
	@echo "                      (needs 'make fetch-corpus' first; not in 'make check')"
	@echo ""
	@echo "Testing and building:"
	@echo "  make test         - Vitest suite"
	@echo "  make test-engine  - Vitest, verbose"
	@echo "  make test-e2e     - Build and run Playwright E2E suite (desktop + mobile)"
	@echo "  make coverage     - Vitest under coverage, then the per-tier table"
	@echo "  make build        - Typecheck + production bundle"
	@echo "  make check        - lint + test + build, the same as CI"
	@echo "  make clean        - Remove build output"
	@echo ""
	@echo "Agent mode:"
	@echo "  CUYO_AI_MODE=1 make check runs the same gates without the banners,"
	@echo "  npm preamble or vite build chatter. It does not touch the vitest"
	@echo "  reporter: forcing a terser one costs more output, not less."
	@echo ""
	@echo "The level files are committed, so a fresh clone builds and tests without"
	@echo "fetching anything. 'make fetch-corpus' is only for comparing them against"
	@echo "upstream, which 'make check-levels-upstream' does when the tree is there."

init:
	@if [ ! -d node_modules ]; then $(AI_ECHO) "Installing dependencies..."; fi
	@$(NPM) install $(NPM_INSTALL)

# `--strictPort` so a stale server holding the port is a loud failure rather than
# a silent jump to 5174. A tunnel pointed at 5173 that is suddenly serving nothing
# is a confusing way to spend an afternoon, and that is exactly what happened once
# already during development.
# The browser fetches `.ld` files from public/levels/, so they have to be there
# before the dev server starts or every level load 404s.
dev: level-data
	@$(NPM) $(NPM_RUN) run dev -- --port $(PORT) --strictPort

# Exposed on all interfaces, so a phone on the same network can load it. This is
# the whole point of a project that targets phones, and the reason `dev` alone is
# not enough: it binds loopback only, so nothing but this machine can reach it.
# On an untrusted network, so be aware.
dev-lan:
	@$(NPM) $(NPM_RUN) run dev:lan -- --port $(PORT) --strictPort

# Upstream's tree, for comparison only.
#
# Nothing needs this: the level files are committed, so a fresh clone builds, tests
# and runs without it. It is here to answer one question - "are the files in
# levels/upstream/ still upstream's, unaltered?" - which needs upstream's own copy to
# compare against, and which is worth asking whenever a level is patched.
fetch-corpus:
	@bash scripts/fetch-cuyo.sh

# Skipped, with a loud line saying so, when there is no checkout to compare against.
# Deliberately not in `check`: CI has no upstream tree, so a gate that can only ever
# skip in CI is a gate that gives false confidence.
check-levels-upstream:
	@bash scripts/check-levels-upstream.sh

# shellcheck is a system package, so `npm ci` does not install it and a developer
# may not have it. CI installs a pinned version; locally the target says so rather
# than silently passing.
lint-shell:
	@command -v shellcheck >/dev/null 2>&1 || { \
		echo "shellcheck is not installed. Install it with:"; \
		echo "  Debian/Ubuntu: sudo apt-get install shellcheck"; \
		echo "  macOS:         brew install shellcheck"; \
		exit 1; \
	}
	$(AI_ECHO) "Linting shell scripts..."
	@shellcheck scripts/*.sh

# Needs a built bundle, so it is not part of `lint` - it is its own target, and
# CI runs it in the build job. `make check` runs it after the build.
# Needs a fetched upstream tree, so deliberately not in `check`: CI has no tree, and
# that is the reason the digests are committed. Run it when the upstream version moves.
art-digests:
	@bash scripts/emit-art-digests.sh

# The version in package.json and the section in CHANGELOG.md are two sources of truth,
# and the drift this catches is a release tagged 0.3.0 whose changelog entry still says
# [Unreleased] - a tag pointing at something nobody can describe. Deliberately a plain
# Node script with no dependencies: this runs in `make check`, in CI and in the release
# workflow, and a release gate that needs a build to run is one that gets skipped.
check-version:
	@bash -c 'node scripts/check-version.mjs'

secret-scan:
	$(AI_ECHO) "Running secret scan (gitleaks)..."
	@$(PYTHON) scripts/run_secret_scan.py

version:
	@node scripts/version.mjs

bump-version:
	@test -n "$(v)" || { echo "Usage: make bump-version v=patch|minor|major|X.Y.Z" >&2; exit 1; }
	@node scripts/version.mjs bump $(v)

validate-release:
	$(AI_ECHO) "Validating release invariants..."
	@node scripts/validate-release.mjs

check-art:
	@bash scripts/check-no-upstream-art.sh

# Regenerates the art-key manifest from the bundled level data. Node 22 runs
# TypeScript directly, so this needs no build step of its own and no dependency.
# The flag is the full transform rather than strip-only, because the level parser
# uses TypeScript parameter properties.
NODE_TS_FLAGS := --experimental-transform-types --disable-warning=ExperimentalWarning

art-manifest:
	$(AI_ECHO) "Emitting the art-key manifest..."
	@node $(NODE_TS_FLAGS) levels-src/emit-art-manifest.ts

# Re-transcribes every picture's icon count out of upstream's spritesheets, into
# engine/level-format/picture-icons.ts.
#
# **Needs the upstream tree and so is not in `make check`.** The output is committed,
# which is what makes the property the game depends on checkable without the tree: CI
# asserts the table covers the manifest, and only asserts the figures are right where the
# images are present. This target is how the table is refreshed after `make fetch-corpus`.
picture-icons:
	$(AI_ECHO) "Transcribing picture icon counts..."
	@node $(NODE_TS_FLAGS) levels-src/transcribe-picture-icons.ts

# Copies the level files into public/levels/ so the browser can fetch them. Generated
# and gitignored: it is upstream data, and its provenance is already recorded.
level-data:
	@bash scripts/copy-level-data.sh

# Parses and compiles every level in summary.ld, and fails on the first error. This
# is the gate that makes "the real levels work" a fact rather than an assumption.
#
# Also run inside `npm run build` as `build:levels`, since 12.4 asks for the build itself to
# refuse a broken level - a gate that only CI invokes is a gate a developer's `npm run build`
# skips. It runs twice in `make check` for that reason, and twice costs 0.7s. It is kept listed
# separately so that `check`'s target list still says what it checks.
#
# `levels-src/validate-levels-gate.test.ts` is what proves the gate can fail: it points the gate
# at a temporary corpus with one deliberately broken level, via CUYO_LEVELS_DIR.
validate-levels:
	$(AI_ECHO) "Validating every level..."
	@node $(NODE_TS_FLAGS) levels-src/validate-levels.ts

# Regenerates the catalogue from summary.ld and every level file it indexes.
level-index:
	$(AI_ECHO) "Emitting the level catalogue..."
	@node $(NODE_TS_FLAGS) levels-src/emit-level-index.ts

# Same staleness argument as the art manifest, and for the same reason: the catalogue
# holds resolved numbers that no other check reads.
check-level-index:
	@bash scripts/check-level-index.sh

# Regenerating must leave the committed file unchanged. Without this a level added
# without regenerating would be caught only by the corpus test, which reports a
# missing key rather than the fix; and a manifest edited by hand would survive until
# someone noticed the diff was not generated.
check-art-manifest:
	@bash scripts/check-art-manifest.sh

lint-symlinks:
	$(AI_ECHO) "Checking agent symlinks..."
	@$(PYTHON) scripts/check_symlinks.py

lint: lint-code lint-types lint-docs lint-specs lint-workflows lint-symlinks

memory-presync:
	$(AI_ECHO) "Syncing agy session transcripts -> .context/ai-memory/$(CUYO_VERSION)..."
	@bash scripts/sync_agy_memory.sh $(CUYO_VERSION)

codegraph-sync:
	@bash scripts/codegraph.sh sync

codegraph-index:
	@bash scripts/codegraph.sh index

codegraph-status:
	@bash scripts/codegraph.sh status

mempalace-index:
	@$(PYTHON) .agents/skills/cuyo-mempalace/scripts/run_mine.py $(ARGS)

mempalace-status:
	@$(PYTHON) .agents/skills/cuyo-mempalace/scripts/get_status.py

openspec-sync-dropbox:
	@bash scripts/sync_openspec_dropbox.sh

knowledge-sync: memory-presync codegraph-sync
	$(AI_ECHO) "Fast knowledge sync complete. (Full MemPalace sync: 'make knowledge-sync-full')"

knowledge-sync-full: knowledge-sync mempalace-index
	$(AI_ECHO) "Full knowledge sync complete."

docker-build:
	@docker build -f deploy/Dockerfile \
		--build-arg APP_VERSION=$(CUYO_VERSION) \
		--build-arg VITE_OTEL_ENABLED=true \
		-t $(IMAGE_PREFIX)/cuyo-web:$(CUYO_VERSION) \
		-t $(IMAGE_PREFIX)/cuyo-web:latest .

docker-build-preview:
	@docker build -f deploy/Dockerfile \
		--build-arg APP_VERSION=$(PREVIEW_TAG) \
		--build-arg VITE_OTEL_ENABLED=true \
		-t $(IMAGE_PREFIX)/cuyo-web:$(PREVIEW_TAG) .

validate-image-size:
	@$(PYTHON) scripts/validate_image_size.py --image $(IMAGE_PREFIX)/cuyo-web:$(CUYO_VERSION)

validate-nginx:
	@bash scripts/validate_nginx.sh

validate-observability:
	@$(PYTHON) scripts/check_observability_config.py

ensure-secrets:
	@$(PYTHON) scripts/ensure_env_secrets.py --env-file $(if $(ENV_FILE),$(ENV_FILE),$(COMPOSE_ENV_FILE)) --example .env.example

deploy-sync:
	@$(PYTHON) scripts/sync_deploy_dir.py "$(CURDIR)" "$(if $(DIR),$(DIR),$(DEPLOY_DIR))"

deploy-validate:
	@$(PYTHON) scripts/validate_deploy_dir.py "$(if $(DIR),$(DIR),$(DEPLOY_DIR))"

deploy-verify:
	@$(PYTHON) scripts/validate_deploy_dir.py "$(if $(DIR),$(DIR),$(DEPLOY_DIR))" --strict

preview-up: docker-build-preview
	@mkdir -p "$(DEPLOY_DIR)"
	@$(PYTHON) scripts/sync_deploy_dir.py "$(CURDIR)" "$(DEPLOY_DIR)"
	@$(PYTHON) scripts/ensure_env_secrets.py --env-file "$(DEPLOY_ENV_FILE)" --example "$(DEPLOY_DIR)/.env.example"
	@COMPOSE_PROJECT_NAME=cuyo-preview IMAGE_PREFIX=$(IMAGE_PREFIX) APP_VERSION=$(PREVIEW_TAG) \
		WEB_PORT=$(WEB_PORT) OPENOBSERVE_HOST_PORT=$(OPENOBSERVE_HOST_PORT) \
		OTEL_GRPC_HOST_PORT=$(OTEL_GRPC_HOST_PORT) OTEL_HTTP_HOST_PORT=$(OTEL_HTTP_HOST_PORT) \
		docker compose --env-file "$(DEPLOY_ENV_FILE)" \
		-f "$(DEPLOY_DIR)/docker-compose.prebuilt.yml" \
		-f "$(DEPLOY_DIR)/docker-compose.monitoring.yml" up -d

preview-down:
	@if [ -f "$(DEPLOY_DIR)/docker-compose.prebuilt.yml" ]; then \
		COMPOSE_PROJECT_NAME=cuyo-preview docker compose \
			-f "$(DEPLOY_DIR)/docker-compose.prebuilt.yml" \
			-f "$(DEPLOY_DIR)/docker-compose.monitoring.yml" down; \
	fi

preview-reconcile:
	@$(PYTHON) scripts/ensure_env_secrets.py --env-file "$(DEPLOY_ENV_FILE)" --example "$(DEPLOY_DIR)/.env.example"
	@COMPOSE_PROJECT_NAME=cuyo-preview IMAGE_PREFIX=$(IMAGE_PREFIX) APP_VERSION=$(PREVIEW_TAG) \
		WEB_PORT=$(WEB_PORT) \
		docker compose --env-file "$(DEPLOY_ENV_FILE)" \
		-f "$(DEPLOY_DIR)/docker-compose.prebuilt.yml" up -d

monitoring-start: ensure-secrets
	@COMPOSE_PROJECT_NAME=$(COMPOSE_PROJECT) \
		OPENOBSERVE_HOST_PORT=$(OPENOBSERVE_HOST_PORT) \
		OTEL_GRPC_HOST_PORT=$(OTEL_GRPC_HOST_PORT) OTEL_HTTP_HOST_PORT=$(OTEL_HTTP_HOST_PORT) \
		docker compose --env-file $(COMPOSE_ENV_FILE) -f docker-compose.monitoring.yml up -d

monitoring-stop:
	@COMPOSE_PROJECT_NAME=$(COMPOSE_PROJECT) docker compose -f docker-compose.monitoring.yml down

monitoring-reset-auth:
	@COMPOSE_PROJECT_NAME=$(COMPOSE_PROJECT) docker compose --env-file $(COMPOSE_ENV_FILE) \
		-f docker-compose.monitoring.yml up -d --force-recreate openobserve

start:
	@COMPOSE_PROJECT_NAME=$(COMPOSE_PROJECT) WEB_PORT=$(WEB_PORT) \
		docker compose -f docker-compose.yml up -d

stop:
	@COMPOSE_PROJECT_NAME=$(COMPOSE_PROJECT) docker compose -f docker-compose.yml down

status:
	@docker ps --filter "name=cuyo" --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"

# `npm audit`, failing on any high or critical advisory that `scripts/npm-audit-allowlist.json`
# does not already have an entry for.
#
# **Not in `make check`, and that is deliberate.** `npm audit` needs the network, and a check that
# fails when the network is down teaches people to skip it. CI runs this as its own job, where a
# network failure is visible as a network failure rather than as a local annoyance. Run it by hand
# before a release.
#
# The allow-list carries an expiry date per entry and an expired entry fails. That is the whole
# design: an allow-list that cannot go stale is a suppression list, and a suppression list that
# cannot go stale is the same thing as having turned this off. See the script's header for why
# every entry here is defensible — in short, all eleven advisories are in devDependencies and
# `npm audit fix` only offers downgrades.
check-audit:
	$(AI_ECHO) "Auditing dependencies..."
	@node scripts/check-npm-audit.mjs

# Every source file carries this project's licence header. 14.15, and the reason it is a
# script and not only a vitest file: this has to be runnable on its own, over a changed
# file list, without booting the test runner. The header itself is four lines and *names*
# LICENSING.md and ATTRIBUTION.md rather than pasting seventeen sections of AGPL into 158
# files; `licence.test.ts` asserts the full text once, which is the right place for it.
check-licence-headers:
	@bash scripts/check-licence-headers.sh

# ESLint. The engine/ boundary rule lives in eslint.config.js, so this is also the
# check that `engine/` stays runnable in plain Node.
lint-code:
	$(AI_ECHO) "Linting code..."
	@$(NPX) $(NPX_FLAGS) eslint . $(ESLINT_FLAGS)

lint-types:
	$(AI_ECHO) "Type checking..."
	@$(NPX) $(NPX_FLAGS) tsc --noEmit $(TSC_FLAGS)

# markdownlint-cli2 has no quiet flag, so scripts/lint-docs.sh filters its
# three-line header and keeps everything else, including the exit status.
lint-docs:
	$(AI_ECHO) "Linting documentation..."
	@$(NPM) $(NPM_RUN) run lint:docs

# The workflows are linted because a broken one does not fail: GitHub refuses to run a
# file it cannot parse, producing a run with zero jobs and no log. `release.yml` shipped
# with a missing action owner that way - eight green CI jobs, and no releases published.
lint-workflows:
	$(AI_ECHO) "Linting workflows..."
	@$(NPM) $(NPM_RUN) run lint:workflows

# `--no-install`, so this can never quietly fetch a different version of the spec
# validator than the one this repository pins. A check that resolves its own tool is a
# check that can pass or fail for reasons unrelated to what it is checking - which is
# exactly what happened: `openspec` was not a dependency, so this resolved from a global
# install locally and from nothing in CI, and `make check` was red on main for that
# reason alone.
lint-specs:
	$(AI_ECHO) "Validating OpenSpec..."
	@$(NPX) $(NPX_FLAGS) --no-install openspec validate --strict --all

test:
	$(AI_ECHO) "Running tests..."
	@$(NPM) $(NPM_RUN) test

test-engine:
	@$(NPM) $(NPM_RUN) test -- --reporter=verbose

test-e2e: build
	$(AI_ECHO) "Running Playwright E2E suite..."
	@$(NPM) $(NPM_RUN) run test:e2e

# Coverage, which is a separate run from `make test` on purpose: it re-executes the
# whole suite under the v8 instrumenter, so putting it in `make check` would tax
# every local run for a number that changes far less often than the code does.
#
# **The floors only bite here, not under `make test`.** Vitest evaluates
# `coverage.thresholds` only when coverage is enabled, which was measured rather than
# assumed: with `render/` floored at 99% against 91.7% achieved, plain `vitest run`
# still exits 0. So `make test` cannot catch a coverage regression, `make coverage`
# can, and 14.17 is what puts a coverage run in CI. Until that lands, this target is
# the only thing that enforces them.
#
# The second command is what turns vitest's single total into the per-tier table the
# README records, and it is a separate program so that a run of it can be read as a
# check in its own right. It exits non-zero when a tier is under its floor.
# The 79-level survey: every level driven with no input, no step cap lowered.
#
# Not part of `check`, and deliberately. It takes about eighty seconds — stepping is ~84 000ms
# where loading is ~470ms — and six test files already load every level, so adding it to the
# parallel set pushed `check` past five minutes. The cheap half of the same rot-catcher,
# engine/game-core/name-resolution.test.ts, costs about 90ms and does run in `check`.
#
# So this is the *measurement* half, and it says which levels act on themselves, which `check` has
# no opinion about. Run it before claiming anything about the corpus.
survey:
	$(AI_ECHO) "Driving all 79 levels with no input (about 90s)..."
	@CUYO_SURVEY=1 $(NPM) $(NPM_RUN) run test -- engine/game-core/corpus-run.test.ts

coverage:
	$(AI_ECHO) "Running tests with coverage..."
	@$(NPM) $(NPM_RUN) run test:coverage
	@node scripts/coverage-tiers.mjs

build: level-data
	$(AI_ECHO) "Building..."
	@$(NPM) $(NPM_RUN) run $(BUILD_TARGET)

# The single command CI runs, so that "green locally" and "green on GitHub" mean
# the same thing. `make check` is not a separate set of checks: it is these four
# targets in the order a person would run them.
check: lint test build check-art check-art-manifest check-level-index check-licence-headers validate-levels check-version secret-scan
	$(AI_ECHO) "All checks passed."

# Serves the production bundle from dist/ rather than the source, which is what
# you want when checking what would actually be deployed. `make build` first.
preview:
	@$(NPM) $(NPM_RUN) run preview -- --port $(PREVIEW_PORT) --strictPort

preview-host:
	@$(NPM) $(NPM_RUN) run preview -- --host 127.0.0.1 --port $(PREVIEW_PORT) --strictPort

mobile-sync: build
	$(AI_ECHO) "Syncing web bundle into Capacitor Android..."
	@node scripts/sync-android-icons.mjs
	@$(NPX) $(NPX_FLAGS) cap sync android

mobile-android-apk: mobile-sync
	$(AI_ECHO) "Building sideloadable Android debug APK..."
	@mkdir -p dist-android
	@VERSION="$$(node -p 'require("./package.json").version')" && \
	  (cd android && chmod +x gradlew && ./gradlew assembleDebug) && \
	  cp android/app/build/outputs/apk/debug/app-debug.apk "dist-android/cuyo-v$${VERSION}-android-debug.apk" && \
	  echo "OK: dist-android/cuyo-v$${VERSION}-android-debug.apk"

mobile-adb-install:
	@adb install -r android/app/build/outputs/apk/debug/app-debug.apk

ingest-brand-icon:
	@test -n "$(SRC)" || { echo "Usage: make ingest-brand-icon SRC=/path/to/icon.png" >&2; exit 1; }
	@node scripts/ingest-brand-icon.mjs "$(SRC)"

clean:
	rm -rf dist

distclean: clean
	rm -rf node_modules