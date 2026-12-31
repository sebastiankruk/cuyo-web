# Changelog

All notable changes, newest first. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[semver](https://semver.org/) with a `0.` major: anything may change until 1.0.

Versions are cut when the app is worth _using_, not when a group of tasks closes.
A version's entry says what a player can now do, because "42 tasks done" is not
something a player can tell.

## [Unreleased]

## [1.0.2] - 2026-12-31

### Fixed

- **Hex tiling outer-edge slivers:** gated `mkaSechseckKacheln.xpm` cross-cell seam
  facets on `hexContacts` and aligned active internal seam endpoints to
  `composeHexBody`'s `0.06` inset polygon, eliminating faint slanted slivers past open
  outer diagonal edges on connected hex tiles (`kacheln6.ld`). Archived the completed
  `fix-hex-tiling-rendering` OpenSpec change.
- **Hex material trim containment:** clamped `materialStrokes` (`blueprint`, `framed`,
  `beveled`, `gloss`, `striped`) strictly inside flat-top hexagon outlines on both
  falling and settled hex tiles so corner dashes no longer clip across angled edges.
- **Dev server progress gate:** defaulted `GATE_ON_PROGRESS` to `false` on local Vite
  dev servers (`make dev` / `make dev-lan`) via `virtual:build-stamp` while keeping
  production builds and tests gated (`CUYO_GATE_ON_PROGRESS` overrides either).
- **Generic domain docs and config:** replaced hardcoded `.kruk.me` deployment hostnames
  in docs, templates, `AGENTS.md`, and `vite.config.ts` with placeholders and
  `.env.local`-driven `CUYO_ALLOWED_HOSTS`. Archived `polish-hex-material-and-dev-config`.

## [1.0.1] - 2026-12-30

### Added

- **UX auditor skill and workflow:** added `cuyo-ux-auditor` skill and `ux-audit`
  workflow under `.agents/` (symlinked across all agent tools) covering playfield
  clarity, button density, action hierarchy, touch/tablet ergonomics, and
  Interaction Friction Maps.

### Fixed

- **Hex stagger parity and bottom-row containment:** aligned `cellOrigin`, `cellAt`,
  and `hexContactsFor` with upstream Cuyo (`spielfeld.cpp:910` and `HEX6_SHIFTED` /
  `HEX6_UNSHIFTED`), eliminating bottom-row clipping on hex levels and aligning visual
  diagonal adjacency with gameplay match rules.
- **Tiling cross-cell chevron artifacts:** replaced floating `^` chevron polylines in
  `resolveTilingOverride` (`mkaSechseckKacheln.xpm` sub-facets `1..5`) with flush
  2-point flat-top hex seam segments and stopped tiling-override cross-cell overlays
  from bleeding across different-coloured neighbours.

## [1.0.0] - 2026-12-30

### Changed

- **First stable release (`1.0.0`):** all 173/173 OpenSpec tasks across 15 groups
  are complete and archived into `openspec/specs/` (`cual-runtime`, `game-core`,
  `level-catalog`, `level-format`, `mobile-experience`, `presentation`). Cuyo Web
  ships all 79 levels, pure-TypeScript Cual scripting, original flat-vector geometric
  artwork across every track, procedural Web Audio SFX, responsive mobile & desktop
  controls, installable offline PWA, Capacitor 7 Android APK (`me.kruk.cuyo`), and
  production-ready Docker/Nginx/OpenObserve deployment.
- **Release CI hygiene:** upgraded `actions/setup-java` from `v4` to `v5`.

## [0.7.0] - 2026-12-30

### Added

- **Original flat-vector geometric art across all 79 levels:** every blob kind now
  has its own silhouette and crisp inner geometric motif (12 silhouettes × 18 motifs =
  216 unique shape pairs), ensuring zero shape collisions even on high-kind levels
  such as _Gaudy balls_ (`bunt.ld`, 153 kinds) and _PowerUps and -Downs_
  (`bonimali.ld`, 42 kinds).
- **Seamless square, hex and tiling compositors:** connected tiles fuse cleanly with
  countable edge seams across square (`schema16`, `schema5`, `schema4`,
  `schemaDiag16`, `schemaDiag2`), hex (`schemaHex4`, `schemaHex8`), and tessellation
  overrides (`kacheln4`, `kacheln6`, `kacheln5`, `kachelnR`), while goal and grey
  markers keep uncluttered centre symbols.
- **New brand identity & README graphics:** installed Nano Banana generated app icon
  across all PWA sizes and Android launcher mipmap densities (with `72%` safe-zone
  maskable padding on `#10131a`), added the hero banner and 3-panel gameplay feature
  strip to `README.md`, and stored the social preview card in `docs/images/`.
- **Growth skill and icon ingestion tooling:** added `cuyo-growth-strategist` skill,
  copy-ready prompts in `docs/brand-prompts.md`, and `make ingest-brand-icon`.

## [0.6.0] - 2026-12-30

### Added

- **Installable offline PWA:** add Cuyo to your home screen or desktop from any
  supported browser (`manifest.webmanifest` plus original geometric Cuyo blob icons in
  192 px, 512 px, maskable, Apple touch, and SVG formats).
- **Full offline play via service worker:** a build-hash precaching service worker
  caches the app shell, bundled font, icons, and all 79 levels so the game loads and
  plays cold with zero network requests (while skipping telemetry and health endpoints).
  A non-disruptive `"Update ready — Reload"` banner appears on non-playing screens when
  a new version is available so an active game is never interrupted.
- **Persistent local progress and safe recovery:** progress, settings, and catalogue
  UI state remain stored across reloads in versioned local keys (`cuyo.progress.v1`,
  `cuyo.settings.v1`, `cuyo.catalogue.v1`), and corrupted storage entries recover
  gracefully to defaults without crashing.
- **Offline Android APK (Capacitor 7):** Cuyo now packages its built web bundle into a
  self-contained offline Android app (`me.kruk.cuyo`) with original launcher icons
  across all mipmap densities, local build targets (`make mobile-android-apk`,
  `make mobile-adb-install`), and debug APK artifacts attached to GitHub Releases.

## [0.5.0] - 2026-12-30

### Added

- **Main menu, level introductions, pause menu and settings:** launch on a clean main
  menu with Play/Continue, Level Select, Settings, and Resume/Restart when a game is
  paused. First-time level launches show an introduction card (name, author, description)
  that is skipped once dismissed. Pausing preserves the exact live board across Settings
  and menu visits, and Settings saves mute, volume, reduced motion, portrait lock,
  left-handed layout, and the developer overlay toggle (with live blob count) locally.
- **Catalogue search, author filter, collection views and collapsible sections:** browse
  tracks in remembered collapsible sections, search by name, filter by author, switch
  between Track, Author, Completion, and Recently Played views (preserving progression
  unlock gates), and view inline track progress via the Progress button or long-press.
- **Presentation polish:** per-level cached rendering with image smoothing disabled,
  next-piece preview using the same draw path as the board, connection-mode and
  chain-reaction HUD badges, chase-border artwork overhang (`toppic`/`topoverlap`/
  `topstop`), blinking message reveal-then-hide wipe, win/loss score and time-bonus
  breakdown, and bundled `DejaVu Sans` board-scaled typography.
- **Unified mobile & desktop controls and procedural Web Audio SFX:** keyboard, touch
  gestures (pointer capture + duration-only swipe-down fast drop), and on-screen DAS
  buttons feed one shared intent stream. Layouts adapt cleanly across portrait phone,
  landscape phone, tablet, and desktop with safe-area insets, left-handed mirroring,
  reduced-motion suppression, optional portrait lock, and deferred Web Audio sound
  effects with mute and volume controls (zero binary audio assets).

## [0.4.0] - 2026-12-30

### Added

- **Per-level Cual scripting is wired to the live board** so level scripts execute
  every game step with beginning-of-step snapshots, procedure calls, neighbour reads,
  and system variables.
- **Hex parity (`hexflip`) now drives both rule connectivity and rendering**, so
  even/odd hex column shifts match the level definition in explosions and on screen.
- **Cross-cell draw operations composite in upstream order** (own-cell, then
  before-pass, then after-pass) with quarter clipping and a deterministic fallback
  icon if a draw op requests an out-of-range icon index (strict range checks remain
  in the runtime core).

- **Every level in the catalogue now has a picture of its own board.** The card shows a
  small tile of the level's start layout — its background colour, and its blobs in their
  real colours — so the list can be scanned by eye instead of read as 79 names. The
  tile follows the difficulty you have selected, so it answers "what am I about to
  play" rather than always showing the level as its author first wrote it.

  The tile is the level's _own_ board, not an illustration of it: the catalogue and the
  game resolve it through the same code, and a test loads all 79 levels and compares
  every cell. What it cannot be is a prediction of your next game — Cuyo deliberately
  starts each attempt differently, so the drawn blobs are one of the arrangements the
  level allows. The fixed ones, the background, and the colours are exact.

- **The level list now remembers what you have finished.** A level you have won is
  ticked and carries your best score for the difficulty you are looking at; a level you
  have not reached yet says which one to finish first; and the track header counts what
  you have done. Finishing a level is recorded, so the catalogue updates without a
  reload.

  A level that cannot be started yet is **shown and dimmed rather than hidden**, and
  still tells you which level opens it. A level this engine genuinely cannot play says
  so in its own words instead — those two are different problems and the stylesheet
  gives them different borders, because one is something to do and the other is a
  limitation no amount of progress will fix.

  **Nothing is hidden behind the gate.** Every level stays reachable: playing whatever
  is unlocked reaches all 78 playable ones, which `progress.test.ts` walks to a fixed
  point to prove. Note that this does change what the catalogue _looks_ like — a fresh
  install has 3 of the 59 Standard levels playable, which is what a track gate means. If
  you would rather see all 79 at once, that is `GATE_ON_PROGRESS` in
  `engine/progress/progress.ts`, and a test asserts the resulting number either way — but
  flipping it fails about nine tests, because they describe the gated behaviour rather
  than the rule behind it. Worth knowing before assuming it is a one-line change.

- The **level introduction** is implemented and tested (task 6.6) but still not on
  screen: it is the last part of the progress work 9.4 leaves showing, and it arrives
  with the menus.

### Fixed

- A level writing a background colour outside 0–255 now paints the same colour in the
  game as it does in the catalogue. Both readers clamped it before; only the game's
  did, so the two could disagree about a level's own colour.

### Changed

- `make coverage` reports coverage per tier and fails when a tier falls under its
  floor. The floors are `engine/` at 90% of statements and 85% of branches, and
  `render/` at 80% of statements; `app/` has none, because a component's percentage
  measures how much markup it has rather than whether it works. Note that
  **`make check` does not enforce them** — that needs a coverage run, which CI does
  not do yet.

## [0.3.0] - 2026-10-02

The board is readable and the rules no longer kill you. Progress is stored from this
version onwards, so what you finish is remembered even before you can see it.

### Changed

- **The licence is now AGPL-3.0-or-later**, was GPL-2.0-or-later. The AGPL is GPL plus
  one clause: a modified version of this program that you let other people use over a
  network has to offer them its source. Copies already released under GPL-2.0-or-later
  keep that grant permanently - it cannot be withdrawn - so this applies from the next
  version onwards. It is permitted because Cuyo is GPL-2.0-**or-later**; it would not be
  permitted against GPL-2.0-**only** material, so a patch offered under v2-only cannot be
  accepted. See [LICENSING.md](LICENSING.md).
- **The catalogue screen now carries a licence notice**, because AGPL section 5(d)
  requires one and plain GPL-2 did not: who holds the copyright, that the work is free
  software under the AGPL, that there is no warranty, where to read the licence, and a
  link to the source. That last one is also how this project honours section 13 for
  itself.
- **"How to play" is now a dialog that pauses the game.** It was a dropdown that did not
  stop anything, so reading the rules mid-fall was a way to lose a piece you were watching
  - which is exactly when you want to check them. It closes on Escape, on the backdrop, or
  on a button; it keeps keyboard focus inside itself and gives focus back when it closes;
  and it is set in a slightly smaller face than the bar above it, because a dialog is a
  distraction from the board and should not read as part of it.
- **Every level in a board now has its own colour, chosen so that no two kinds in a level
  look the same.** Colours used to be derived from each picture's name, independently,
  which meant two kinds in one level could come out nearly identical — across the 79
  levels, 17 pairs were under 25° apart and the worst was 2°, in a level whose kinds are
  arrows. A palette is a set of colours for a level's kinds, so it is now chosen as one.
  You will see a level with six kinds change colour entirely, and the same six kinds look
  the same in every level, which they did not before.
- **Colours are picked by perceptual distance, not by hue.** Hue is one dimension and a
  level can have as many kinds as it likes. In the 14-colour level, spreading hue evenly
  still left two kinds 13° apart — which sounds fine and is not: measured as colour
  difference, those two are 6.5 ΔE, and nobody can tell them apart. Colours are now
  chosen to be as far apart as possible in CIELAB, which for that level gives 38.6.
  Dark-background levels get their own set, chosen to be visible against the board.
- **Levels with more than about forty colours are still hard to read, and the game says so
  rather than pretending.** Two of the 79 have more: one with 42 and one with **153**.
  Colour cannot separate 153 things — that needs distinct shapes, which is the next piece
  of work on the roadmap. Every other level is verified to keep its kinds at least 20 ΔE
  apart, which is a difference you can see at cell size.
- **The blobs that say "clear me" and the ones that say "grey" are marked with a mark
  again, rather than being mostly mark.** The mark was 91% as wide as the blob it sat
  on, so a row of goal blobs read as a row of white circles in green pills. The shape
  still distinguished goal from grey, so nothing looked broken — it just stopped looking
  like a marked blob, which is the whole point of the mark. It is now 43% of the blob.
- **The shading on every blob — the highlight along the top, the seam between touching
  blobs — now weighs the same whatever colour it is on.** The darkening was a fixed step
  rather than a fraction of the way to the darker end, so a dark blob got a seam that
  was effectively invisible (ΔE 1 against its own fill) and a pale one got a heavy black
  line (ΔE 22). Both are now a steady weight. You will see the seams on dark blobs
  clearly for the first time, and the highlights on pale blobs will be gentler.
- **The mark is now dark on a pale blob and light on a dark one**, whichever gives more
  contrast, instead of always being near-white. On the palest grey the mark was ΔE 14
  from the blob it sat on — at six pixels across, not something to rely on. It is ΔE 30
  or better on every colour the game draws.
- **The colours are now chosen to be clear of the goal and grey colours too, not only
  clear of each other.** The goal colour is a fixed green, and the ordinary colours used
  to be chosen without reference to it and then have it dropped in beside them. Whether
  you could tell a goal blob from an ordinary one was therefore luck: in _Frightened
  balls_ the goal green sat ΔE 10 from an ordinary kind — close to the same colour. The
  ordinary colours now avoid it, and that level's is ΔE 40.

### Fixed

- **The "How to play" rules opened off the left edge of the screen**, so every line of
  them lost its first few characters and the first word of the panel was cut in half. It
  was positioned relative to the button that opens it, which sits a couple of hundred
  pixels from the left of a phone screen, while the panel is up to 20rem wide — so it
  began about 30px off-screen and the play area's own clipping finished the job. It is
  now positioned against the screen, centred, inset from both edges, and scrolls if it is
  taller than the space under the bar. Narrower phones were worse, not better.
- **The level's name was missing from the play screen on a phone.** It had been hidden to
  make room for the score, which is exactly the screen where you want to know which level
  you are in. It now truncates with an ellipsis, the author drops first, and the "How to
  play" button becomes a `?` because the words did not fit.
- **Swiping rotated the piece.** Touching the board rotated it, and so did every swipe,
  because the gesture decoder was asked what to do with the tiny `pointermove` events a
  browser sends the instant a finger lands, and it answered "rotate" — a short press _is_
  a tap. A tap now turns the piece exactly once, decided when you lift your finger, and a
  swipe steers. An upward flick also rotates, since a piece cannot rise and there is
  nothing else that gesture could mean.
- `make check` was red on `main` for a reason unrelated to any change: `openspec` was
  not a dependency, so `npx openspec` resolved from a global install locally and from
  nothing in CI. It is now pinned as a devDependency and invoked with `--no-install`, so
  the spec check can never quietly validate against a different version than the
  repository declares.

## [0.2.0] - 2026-10-01

The first version that plays the real game.

### Playable

- All 79 upstream levels, from the catalogue in `summary.ld`, grouped by track with
  Standard first.
- A level's `.ld` file is fetched when it is chosen and cached for the session.
- Real rules: per-difficulty `numexplode`, `chaingrass`, neighbour modes, the chase
  border, greys and goal blobs.
- Start layouts are built from the level's own `startdist`, with upstream's
  neighbour-avoidance heuristic applied so a layout does not hand the player a free
  group on the first move.
- Explosions, chain reactions, gravity, grey spawning and the time bonus.

### Touch

- Drag the board to steer, one cell per cell width, following your finger and stopping
  at a wall.
- Tap to rotate.
- Drag down to drop.
- On-screen pads with delayed auto-repeat, for one-handed play.
- Chase border and board follow the visible viewport, so the browser's own bars never
  cover the bottom of the board.

### Readable

- Goal and grey blobs are marked on the board, as a dot and a square.
- A "How to play" panel states how the level connects, how many blobs detonate, and
  what has to be cleared. `Hormones` connects diagonally; that used to be invisible.
- Each level's own description is on its card.

### Known gaps

- Artwork is generated from each picture's name, not upstream's sprites. Kinds are
  usually distinguishable but are not always, and nothing looks like the original.
- `DreiD` needs a third board dimension and is listed but not playable. The catalogue
  says so rather than offering it.
- `UnterWasser` is in no track in `summary.ld` and so is unreachable from the upstream
  menu. It is listed.
- No menus, pause, settings, audio, progress saving or offline play.
- Levels with a Cual block (`rollenspiel.ld` and others) ignore it.

[Unreleased]: https://github.com/sebastiankruk/cuyo-web/compare/v1.0.2...HEAD
[1.0.2]: https://github.com/sebastiankruk/cuyo-web/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/sebastiankruk/cuyo-web/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/sebastiankruk/cuyo-web/compare/v0.7.0...v1.0.0
[0.7.0]: https://github.com/sebastiankruk/cuyo-web/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/sebastiankruk/cuyo-web/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/sebastiankruk/cuyo-web/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/sebastiankruk/cuyo-web/compare/v0.3.0...v0.4.0
[0.2.0]: https://github.com/sebastiankruk/cuyo-web/releases/tag/v0.2.0
