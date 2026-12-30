// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PlayScreen } from "./PlayScreen.tsx";
import { catalogue, loadLevel } from "./levels.ts";
import {
  DIFFICULTIES,
  describeDifficulty,
} from "../engine/level-format/index-data.ts";
import { tileSvg } from "../render/tile.ts";
import { cardState, canStart, cardsInTrack } from "./level-cards.ts";
import type { LevelCardState, TrackProgressSummary } from "./level-cards.ts";
import {
  CATALOGUE_VIEW_MODES,
  DEFAULT_CATALOGUE_PREFS,
  LONG_PRESS_MS,
  NO_LONG_PRESS,
  buildCatalogueView,
  collectAuthors,
  isSectionOpen,
  moveLongPress,
  readCataloguePrefs,
  startLongPress,
  toggleSectionOpen,
  writeCataloguePrefs,
} from "./catalogue-views.ts";
import type { CataloguePrefs, CatalogueViewMode, LongPressState } from "./catalogue-views.ts";
import {
  completeAndStore,
  emptyState,
  markIntroductionSeen,
  readState,
  recordRecentPlay,
} from "./progress-storage.ts";
import type { StoredState } from "./progress-storage.ts";
import {
  DEFAULT_SETTINGS,
  readSettings,
  writeSettings,
} from "./settings-storage.ts";
import type { Settings } from "./settings-storage.ts";
import { syncPortraitLock } from "./orientation.ts";
import { createInstallController, registerPwa } from "./pwa.ts";
import type { InstallState } from "./pwa.ts";
import {
  currentScreen,
  initialRouter,
  popScreen,
  pushScreen,
  resetRouter,
} from "./router.ts";
import type { RouterState } from "./router.ts";
import type { Progress } from "../engine/progress/progress.ts";
import type { LevelDef } from "../engine/level-format/level-data.ts";
import type {
  Difficulty,
  LevelIndexEntry,
} from "../engine/level-format/index-data.ts";

/** How a level was chosen, so the loading screen can name it. */
interface Chosen {
  readonly entry: LevelIndexEntry;
  readonly difficulty: Difficulty;
}

interface ActiveGame {
  readonly level: LevelDef;
  readonly chosen: Chosen;
  readonly runKey: number;
}

type LoadError = {
  readonly chosen: Chosen;
  readonly message: string;
};

type BlockedInfo = {
  readonly entry: LevelIndexEntry;
  readonly reason: string;
};

/**
 * Find the next unlocked playable level in the Standard track (or first
 * unlocked across the index) for the Main Menu's Play/Continue button.
 */
function nextPlayableEntry(progress: Progress): LevelIndexEntry | null {
  const index = catalogue();
  const mainCards = cardsInTrack(progress, index, "main", () => "normal");
  const uncompleted = mainCards.find((c) => canStart(c) && !c.completed);
  if (uncompleted !== undefined) return uncompleted.entry;
  const firstOpen = mainCards.find((c) => canStart(c));
  if (firstOpen !== undefined) return firstOpen.entry;
  return index.levels.find((e) => e.supported) ?? null;
}

/**
 * Application shell.
 *
 * React owns screens, the router stack, and the HUD; the simulation runs on
 * its own loop inside `PlayScreen`, bridged via `GameStore`. Keeping
 * `activeGame` mounted while the router shows Pause or Settings preserves the
 * exact live board (tasks 9.1, 9.5).
 */
export function App() {
  const [router, setRouter] = useState<RouterState>(() => initialRouter("menu"));
  const [seed] = useState(() => (Date.now() & 0xffff) | 1);
  const [stored, setStored] = useState<StoredState>(emptyState);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [pendingIntro, setPendingIntro] = useState<Chosen | null>(null);
  const [loading, setLoading] = useState<Chosen | null>(null);
  const [loadError, setLoadError] = useState<LoadError | null>(null);
  const [blocked, setBlocked] = useState<BlockedInfo | null>(null);
  const [activeGame, setActiveGame] = useState<ActiveGame | null>(null);
  const [canInstall, setCanInstall] = useState(false);
  const [updateReady, setUpdateReady] = useState(false);
  const installRef = useRef<InstallState | null>(null);
  const runCounter = useRef(1);

  const screen = currentScreen(router);

  useEffect(() => {
    setStored(readState());
    setSettings(readSettings());
    const install = createInstallController(setCanInstall);
    installRef.current = install;
    void registerPwa({ onUpdateReady: () => setUpdateReady(true) });
    return () => {
      install.dispose();
      installRef.current = null;
    };
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next: Settings = { ...prev, ...patch };
      writeSettings(next);
      return next;
    });
  }, []);

  const fetchAndPlay = useCallback((chosen: Chosen) => {
    setBlocked(null);
    setLoadError(null);
    setPendingIntro(null);
    setLoading(chosen);
    setStored(recordRecentPlay(chosen.entry.id));
    loadLevel(chosen.entry.id, chosen.difficulty).then(
      (loaded) => {
        setLoading(null);
        const runKey = runCounter.current;
        runCounter.current += 1;
        setActiveGame({ level: loaded.level, chosen, runKey });
        setRouter((r) => {
          const base = currentScreen(r) === "intro" ? popScreen(r) : r;
          return pushScreen(base, "playing");
        });
      },
      (error: unknown) => {
        setLoading(null);
        setLoadError({ chosen, message: (error as Error).message });
      },
    );
  }, []);

  const start = useCallback(
    (entry: LevelIndexEntry, difficulty: Difficulty) => {
      const card = cardState(stored.progress, catalogue(), entry, difficulty);
      if (!canStart(card)) {
        setBlocked({ entry, reason: card.blockDetail });
        return;
      }
      const chosen: Chosen = { entry, difficulty };
      if (!stored.seen.has(entry.id)) {
        setBlocked(null);
        setLoadError(null);
        setPendingIntro(chosen);
        setRouter((r) => pushScreen(r, "intro"));
        return;
      }
      fetchAndPlay(chosen);
    },
    [stored.progress, stored.seen, fetchAndPlay],
  );

  const confirmIntro = useCallback(() => {
    if (pendingIntro === null) return;
    setStored(markIntroductionSeen(pendingIntro.entry.id));
    fetchAndPlay(pendingIntro);
  }, [pendingIntro, fetchAndPlay]);

  const onWin = useCallback((id: string, difficulty: Difficulty, score: number) => {
    setStored(completeAndStore(id, difficulty, score));
  }, []);

  const pauseGame = useCallback(() => {
    setRouter((r) => pushScreen(r, "paused"));
  }, []);

  const resumeGame = useCallback(() => {
    setRouter((r) => (currentScreen(r) === "paused" ? popScreen(r) : r));
  }, []);

  const abandonGame = useCallback(() => {
    setActiveGame(null);
    setBlocked(null);
    setLoadError(null);
    setPendingIntro(null);
    setLoading(null);
    setRouter((r) => (r.stack.includes("catalogue") ? resetRouter("catalogue") : resetRouter("menu")));
  }, []);

  const leaveToCatalogue = useCallback(() => {
    setActiveGame(null);
    setBlocked(null);
    setLoadError(null);
    setPendingIntro(null);
    setLoading(null);
    setRouter(pushScreen(initialRouter("menu"), "catalogue"));
  }, []);

  const openSettings = useCallback(() => {
    setRouter((r) => pushScreen(r, "settings"));
  }, []);

  const goBack = useCallback(() => {
    setBlocked(null);
    setLoadError(null);
    setLoading(null);
    setPendingIntro(null);
    setRouter((r) => popScreen(r));
  }, []);

  // Escape backs out of non-playing shell screens (loading, failed, blocked,
  // settings, intro). PlayScreen handles Escape itself while active.
  useEffect(() => {
    if (screen === "playing" || screen === "paused" || screen === "menu") return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") goBack();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [screen, goBack]);

  const nextEntry =
    screen === "menu" ? nextPlayableEntry(stored.progress) : null;
  const showPlay =
    activeGame !== null && (screen === "playing" || screen === "paused");

  useEffect(() => {
    void syncPortraitLock(showPlay && settings.portraitLock);
  }, [settings.portraitLock, showPlay]);

  return (
    <div
      className="appRoot"
      data-reduced-motion={settings.reducedMotion ? "true" : "false"}
      data-handedness={settings.leftHanded ? "left" : "right"}
    >
      {activeGame !== null && (
        <div className="playHost" hidden={!showPlay}>
          <PlayScreen
            key={activeGame.runKey}
            level={activeGame.level}
            seed={seed}
            paused={screen === "paused"}
            onPause={pauseGame}
            onResume={resumeGame}
            onOpenSettings={openSettings}
            onAbandon={abandonGame}
            onExit={leaveToCatalogue}
            onWin={(score) =>
              onWin(
                activeGame.chosen.entry.id,
                activeGame.chosen.difficulty,
                score,
              )
            }
            onRestart={() => fetchAndPlay(activeGame.chosen)}
            reducedMotion={settings.reducedMotion}
            leftHanded={settings.leftHanded}
            showDevOverlay={settings.devOverlay}
            muted={settings.muted}
            volume={settings.volume}
          />
        </div>
      )}

      {!showPlay && blocked !== null && (
        <main className="shell">
          <header className="shell__header">
            <h1>{blocked.entry.name}</h1>
            <p>{blocked.reason}</p>
          </header>
          <button
            type="button"
            className="btn"
            onClick={() => setBlocked(null)}
          >
            ‹ Levels
          </button>
        </main>
      )}

      {!showPlay && blocked === null && (loading !== null || loadError !== null) && (
        <main className="shell">
          <header className="shell__header">
            <h1>{(loading ?? loadError?.chosen)?.entry.name}</h1>
            <p>
              {loading !== null
                ? "Loading the level file…"
                : loadError?.message}
            </p>
          </header>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setLoading(null);
              setLoadError(null);
            }}
          >
            ‹ Levels
          </button>
        </main>
      )}

      {updateReady && screen !== "playing" && (
        <div className="updateBanner" role="status">
          <span>Update ready</span>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => window.location.reload()}
          >
            Reload
          </button>
        </div>
      )}

      {!showPlay &&
        blocked === null &&
        loading === null &&
        loadError === null &&
        screen === "menu" && (
          <MainMenu
            hasPausedGame={activeGame !== null}
            nextLevelName={nextEntry?.name ?? null}
            canInstall={canInstall}
            onInstall={() => {
              void installRef.current?.promptInstall();
            }}
            onPlay={() => {
              if (nextEntry !== null) start(nextEntry, "normal");
            }}
            onResume={() => setRouter((r) => pushScreen(r, "playing"))}
            onRestart={() => {
              if (activeGame !== null) fetchAndPlay(activeGame.chosen);
            }}
            onLevelSelect={() => setRouter((r) => pushScreen(r, "catalogue"))}
            onSettings={openSettings}
          />
        )}

      {!showPlay &&
        blocked === null &&
        loading === null &&
        loadError === null &&
        screen === "intro" &&
        pendingIntro !== null && (
          <LevelIntro
            entry={pendingIntro.entry}
            difficulty={pendingIntro.difficulty}
            onStart={confirmIntro}
            onSkip={confirmIntro}
            onBack={goBack}
          />
        )}

      {!showPlay &&
        blocked === null &&
        loading === null &&
        loadError === null &&
        screen === "settings" && (
          <SettingsScreen
            settings={settings}
            onChange={updateSettings}
            onBack={goBack}
          />
        )}

      {!showPlay &&
        blocked === null &&
        loading === null &&
        loadError === null &&
        screen === "catalogue" && (
          <Catalogue
            progress={stored.progress}
            recent={stored.recent}
            onPick={start}
            onBack={() => setRouter(resetRouter("menu"))}
          />
        )}
    </div>
  );
}

/** Landing menu screen (task 9.3). */
function MainMenu({
  hasPausedGame,
  nextLevelName,
  canInstall,
  onInstall,
  onPlay,
  onResume,
  onRestart,
  onLevelSelect,
  onSettings,
}: {
  readonly hasPausedGame: boolean;
  readonly nextLevelName: string | null;
  readonly canInstall: boolean;
  readonly onInstall: () => void;
  readonly onPlay: () => void;
  readonly onResume: () => void;
  readonly onRestart: () => void;
  readonly onLevelSelect: () => void;
  readonly onSettings: () => void;
}) {
  return (
    <main className="shell shell--menu">
      <header className="shell__header">
        <h1>Cuyo</h1>
        <p>A browser reimplementation of the abstract falling-blob puzzle game.</p>
      </header>
      <nav className="menu__actions" aria-label="Main menu">
        {hasPausedGame && (
          <>
            <button
              type="button"
              className="btn btn--primary"
              onClick={onResume}
            >
              Resume
            </button>
            <button type="button" className="btn" onClick={onRestart}>
              Restart
            </button>
          </>
        )}
        {!hasPausedGame && nextLevelName !== null && (
          <button type="button" className="btn btn--primary" onClick={onPlay}>
            Play {nextLevelName}
          </button>
        )}
        <button type="button" className="btn" onClick={onLevelSelect}>
          Level Select
        </button>
        <button type="button" className="btn" onClick={onSettings}>
          Settings
        </button>
        {canInstall && (
          <button type="button" className="btn" onClick={onInstall}>
            Install App
          </button>
        )}
      </nav>
      <LicenceFooter />
    </main>
  );
}

/** Pre-level introduction card shown until dismissed (task 6.6). */
function LevelIntro({
  entry,
  difficulty,
  onStart,
  onSkip,
  onBack,
}: {
  readonly entry: LevelIndexEntry;
  readonly difficulty: Difficulty;
  readonly onStart: () => void;
  readonly onSkip: () => void;
  readonly onBack: () => void;
}) {
  return (
    <main className="shell shell--intro">
      <header className="shell__header">
        <p className="intro__eyebrow">
          {describeDifficulty(difficulty).name} difficulty
        </p>
        <h1>{entry.name}</h1>
        {entry.author !== "" && <p className="levelCard__author">{entry.author}</p>}
        <p>{entry.description || "Clear all goal blobs to finish the level."}</p>
      </header>
      <div className="intro__actions">
        <button type="button" className="btn btn--primary" onClick={onStart}>
          Start
        </button>
        <button type="button" className="btn" onClick={onSkip}>
          Skip
        </button>
        <button type="button" className="btn" onClick={onBack}>
          ‹ Back
        </button>
      </div>
    </main>
  );
}

/** Player preferences screen (tasks 9.6, 9.7). */
function SettingsScreen({
  settings,
  onChange,
  onBack,
}: {
  readonly settings: Settings;
  readonly onChange: (patch: Partial<Settings>) => void;
  readonly onBack: () => void;
}) {
  return (
    <main className="shell shell--settings">
      <header className="shell__header">
        <h1>Settings</h1>
        <p>Preferences are saved locally on this device.</p>
      </header>
      <div className="settings__list">
        <label className="settings__row">
          <span>Mute audio</span>
          <input
            type="checkbox"
            checked={settings.muted}
            onChange={(e) => onChange({ muted: e.target.checked })}
          />
        </label>
        <label className="settings__row">
          <span>Volume ({Math.round(settings.volume * 100)}%)</span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(settings.volume * 100)}
            onChange={(e) => onChange({ volume: Number(e.target.value) / 100 })}
          />
        </label>
        <label className="settings__row">
          <span>Reduced motion</span>
          <input
            type="checkbox"
            checked={settings.reducedMotion}
            onChange={(e) => onChange({ reducedMotion: e.target.checked })}
          />
        </label>
        <label className="settings__row">
          <span>Portrait lock</span>
          <input
            type="checkbox"
            checked={settings.portraitLock}
            onChange={(e) => onChange({ portraitLock: e.target.checked })}
          />
        </label>
        <label className="settings__row">
          <span>Left-handed layout</span>
          <input
            type="checkbox"
            checked={settings.leftHanded}
            onChange={(e) => onChange({ leftHanded: e.target.checked })}
          />
        </label>
        <label className="settings__row">
          <span>Developer overlay</span>
          <input
            type="checkbox"
            checked={settings.devOverlay}
            onChange={(e) => onChange({ devOverlay: e.target.checked })}
          />
        </label>
      </div>
      <div className="settings__actions">
        <button type="button" className="btn btn--primary" onClick={onBack}>
          ‹ Back
        </button>
      </div>
    </main>
  );
}

/** Shared AGPL-3.0 legal notice rendered on menu and catalogue. */
function LicenceFooter() {
  return (
    <footer className="shell__footer">
      <p>
        Keys: ← → move · ↑ or X rotate · ↓ or Space fast fall · R restart ·
        Esc pause/back. On a phone: drag to steer, tap to rotate, drag down to drop.
      </p>
      <p className="shell__licence">
        Cuyo-web © 2026 Sebastian Ryszard Kruk ·{" "}
        <a href="https://github.com/sebastiankruk/cuyo-web">source</a> · free
        software under the{" "}
        <a href="https://www.gnu.org/licenses/agpl-3.0.html">
          GNU Affero General Public License v3 or later
        </a>
        , no warranty
      </p>
    </footer>
  );
}

/** The level list, with collapsible sections, search, author filter and views. */
function Catalogue({
  progress,
  recent,
  onPick,
  onBack,
}: {
  readonly progress: Progress;
  readonly recent: readonly string[];
  readonly onPick: (entry: LevelIndexEntry, difficulty: Difficulty) => void;
  readonly onBack: () => void;
}) {
  const index = catalogue();
  const [chosen, setChosen] = useState<ReadonlyMap<string, Difficulty>>(
    () => new Map(),
  );
  const [prefs, setPrefs] = useState<CataloguePrefs>(DEFAULT_CATALOGUE_PREFS);
  const [query, setQuery] = useState("");
  const [author, setAuthor] = useState("");
  const [inlineTrack, setInlineTrack] = useState<string | null>(null);

  useEffect(() => {
    setPrefs(readCataloguePrefs());
  }, []);

  const updatePrefs = useCallback((next: CataloguePrefs) => {
    setPrefs(next);
    writeCataloguePrefs(next);
  }, []);

  const pick = useCallback((id: string, difficulty: Difficulty) => {
    setChosen((prev) => new Map(prev).set(id, difficulty));
  }, []);

  const difficultyOf = (entry: LevelIndexEntry): Difficulty =>
    chosen.get(entry.id) ?? "normal";

  const authors = collectAuthors(index);
  const groups = buildCatalogueView(
    prefs.view,
    progress,
    index,
    difficultyOf,
    recent,
    { query, author },
  );
  const allSectionIds = groups.flatMap((g) => g.sections.map((s) => s.id));
  const tracks = index.tracks.filter((t) => t !== "all");
  const filtering = query.trim() !== "" || author.trim() !== "";

  return (
    <main className="shell">
      <header className="shell__header">
        <button type="button" className="chip shell__back" onClick={onBack}>
          ‹ Menu
        </button>
        <h1>Cuyo</h1>
        <p>
          A browser reimplementation of the abstract falling-blob puzzle game.{" "}
          {index.levels.length} levels, in {tracks.length} tracks.
        </p>
      </header>

      <div className="catalogue__toolbar" role="region" aria-label="Filter levels">
        <input
          type="search"
          className="catalogue__search"
          placeholder="Search levels…"
          aria-label="Search levels"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          className="catalogue__select"
          aria-label="Filter by author"
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
        >
          <option value="">All authors</option>
          {authors.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        <div className="catalogue__views" role="group" aria-label="Collection view">
          {CATALOGUE_VIEW_MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              className="catalogue__viewBtn"
              aria-pressed={prefs.view === mode}
              onClick={() => updatePrefs({ ...prefs, view: mode })}
            >
              {viewModeLabel(mode)}
            </button>
          ))}
        </div>
      </div>

      {groups.length === 0 && (
        <p className="catalogue__empty">No levels match the current filter.</p>
      )}

      {groups.map((group) => {
        const counts = group.summary;
        const expanded = inlineTrack === group.id;
        return (
          <section key={group.id} className="track">
            <h2 className="track__name">
              {group.title}
              {counts.completed > 0 && (
                <span className="track__count">
                  {counts.completed} of {counts.total} won
                </span>
              )}
              <button
                type="button"
                className="track__progressBtn"
                aria-expanded={expanded}
                onClick={() => setInlineTrack(expanded ? null : group.id)}
              >
                Progress
              </button>
            </h2>
            {expanded && (
              <InlineTrackSummary title={group.title} summary={counts} />
            )}
            {group.sections.map((section) => {
              const open =
                filtering ||
                group.sections.length === 1 ||
                isSectionOpen(prefs, section.id, true);
              return (
                <div key={section.id} className="track__section">
                  {group.sections.length > 1 && (
                    <button
                      type="button"
                      className="track__sectionToggle"
                      aria-expanded={open}
                      onClick={() =>
                        updatePrefs(
                          toggleSectionOpen(prefs, section.id, allSectionIds),
                        )
                      }
                    >
                      <span>{open ? "▾" : "▸"} Levels {section.title}</span>
                      <span className="track__sectionCount">
                        {section.summary.completed}/{section.summary.total}
                      </span>
                    </button>
                  )}
                  {open && (
                    <ul className="levels">
                      {section.cards.map((card) => (
                        <li key={`${group.id}-${card.entry.id}`}>
                          <LevelCard
                            card={card}
                            chosen={difficultyOf(card.entry)}
                            onChoose={(difficulty) =>
                              pick(card.entry.id, difficulty)
                            }
                            onPick={onPick}
                            onShowTrackProgress={() => setInlineTrack(group.id)}
                            showInlineProgress={expanded}
                            trackTitle={group.title}
                            trackSummary={counts}
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </section>
        );
      })}

      <LicenceFooter />
    </main>
  );
}

/**
 * One level. The whole card is the thing you press.
 *
 * A 79-entry list where you have to hit a small pill is a list you use one-handed and
 * mis-tap, so the card is the target. It is done with an absolutely positioned
 * `<button>` covering the card rather than by making the card itself a button, for two
 * reasons:
 *
 * - A button inside a button is invalid HTML, and the card needs the difficulty control
 *   inside it.
 * - `role="button"` on a container that holds focusable children is worse: assistive
 *   technology reports one control and then finds nested controls inside it.
 *
 * A single real button, stretched over the card, is both valid and correctly
 * focusable, and its accessible name says what pressing it does. The difficulty control
 * sits above it in the stacking order, so choosing a difficulty does not also start the
 * level - which is what would happen with a naive `onClick` on the card.
 */
function InlineTrackSummary({
  title,
  summary,
}: {
  readonly title: string;
  readonly summary: TrackProgressSummary;
}) {
  return (
    <div className="track__inlineProgress" role="status">
      <strong>{title} progress:</strong> {summary.completed} of {summary.total}{" "}
      won · {summary.unlocked} unlocked
    </div>
  );
}

function viewModeLabel(mode: CatalogueViewMode): string {
  switch (mode) {
    case "track":
      return "Track";
    case "author":
      return "Author";
    case "completion":
      return "Completion";
    case "recent":
      return "Recent";
  }
}

function LevelCard({
  card,
  chosen,
  onChoose,
  onPick,
  onShowTrackProgress,
  showInlineProgress,
  trackTitle,
  trackSummary,
}: {
  readonly card: LevelCardState;
  readonly chosen: Difficulty;
  readonly onChoose: (difficulty: Difficulty) => void;
  readonly onPick: (entry: LevelIndexEntry, difficulty: Difficulty) => void;
  readonly onShowTrackProgress?: () => void;
  readonly showInlineProgress?: boolean;
  readonly trackTitle?: string;
  readonly trackSummary?: TrackProgressSummary;
}) {
  const { entry } = card;
  const pressRef = useRef<LongPressState>(NO_LONG_PRESS);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearLongPress = useCallback(() => {
    pressRef.current = NO_LONG_PRESS;
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);
  useEffect(() => clearLongPress, [clearLongPress]);
  const offered = DIFFICULTIES.filter((d) => entry.difficulties.has(d));
  const shown =
    entry.difficulties.get(chosen) ?? entry.difficulties.get("normal");
  const described = describeDifficulty(chosen);
  const tile = useMemo(
    () =>
      shown === undefined
        ? ""
        : tileSvg(shown.tile, catalogue().palettes[shown.tile.palette] ?? ""),
    [shown],
  );
  return (
    <div
      className={
        card.blockReason === "unsupported"
          ? "levelCard levelCard--unsupported"
          : "levelCard"
      }
      onPointerDown={(e) => {
        if (onShowTrackProgress === undefined) return;
        pressRef.current = startLongPress(entry.id, e.clientX, e.clientY);
        timerRef.current = setTimeout(() => {
          if (pressRef.current.active) onShowTrackProgress();
          clearLongPress();
        }, LONG_PRESS_MS);
      }}
      onPointerMove={(e) => {
        pressRef.current = moveLongPress(pressRef.current, e.clientX, e.clientY);
        if (!pressRef.current.active) clearLongPress();
      }}
      onPointerUp={clearLongPress}
      onPointerCancel={clearLongPress}
    >
      {showInlineProgress &&
        trackTitle !== undefined &&
        trackSummary !== undefined && (
          <span className="levelCard__inlineTrack" aria-hidden="true">
            {trackTitle}: {trackSummary.completed}/{trackSummary.total}
          </span>
        )}
      {/*
        The hit target exists if and only if the card is playable — task 9.4.

        **`canStart(card)`, not `entry.supported`.** The old condition predates the gate:
        it asked only whether this engine can run the level, so a locked level got a
        full-card button that started it. The one field is what both this and `App`'s
        loader read, so the button and the loader cannot disagree about a level.
      */}
      {canStart(card) ? (
        <button
          type="button"
          className="levelCard__hit"
          onClick={() => onPick(entry, chosen)}
        >
          Play {entry.name}
        </button>
      ) : (
        /*
          No hit target at all rather than a disabled one. A disabled button is
          unreachable by keyboard, so a screen-reader user could not find out *why* the
          level is unavailable - and the reason is the only interesting thing about it.
          The reason is in the card's text instead.
        */
        <span className="levelCard__blocked" role="note">
          {card.blockDetail}
        </span>
      )}
      {/*
        The tick, for a level won at any difficulty.

        **A tick rather than dimming or a strike-through**, because this is the one piece
        of progress feedback the card carries and it has to survive a glance down a list of
        79. It is placed on the name rather than beside the tags so that a card's own head
        line says "finished" without the reader having to check which row of small pills
        it belongs to.

        `aria-label` rather than the bare glyph: a tick is announced as "check mark" or
        not at all, and what a player needs to hear is that they have finished this level.
      */}
      {card.completed && (
        <span className="levelCard__tick" role="img" aria-label={`${entry.name} won`}>
          ✓
        </span>
      )}
      {/*
        The tile, before the text, so the grid's source order and reading order agree.

        It follows the *chosen* difficulty, because that is the question it answers — "what
        am I about to play" — and a tile that always showed `normal` would quietly
        contradict the button next to it. `shown` is the resolved entry for that choice,
        which can be undefined for a level that offers the difficulty but resolves to
        nothing; the tile is then omitted rather than drawn empty, since an empty board is
        not the level.
      */}
      {shown !== undefined && (
        <div
          className="levelCard__tile"
          // The SVG arrives as a string rather than as elements. React elements for 79
          // cards' worth of rectangles would be reconciled on every render of a list
          // whose pictures never change, and `dangerouslySetInnerHTML` is the one place
          // that risk is acceptable: the string comes from `tileSvg`, whose only inputs
          // are the generated index, and it filters both its colours through a pattern
          // before interpolating them into an attribute.
          dangerouslySetInnerHTML={{ __html: tile }}
        />
      )}
      {/*
        The card's text, in two groups rather than one, and that split is the whole layout.

        The tile goes beside the *name*, and everything else runs the full width of the
        card. When the text was a single group the only two ways to place the tile were
        both wrong: a grid column made the column as wide as the tile for the card's
        entire height, so the description and the tags were squeezed beside empty space
        they were nowhere near; and a `float` was supposed to say "beside this for a
        while, then full width", which depends on whether a float intrudes into a
        `display: grid` container — and it does not, so the text either ignored the tile or
        was narrowed by something subtler. Two screenshots and no browser to measure with
        is a poor place to be relying on that.

        Naming the areas removes the question. `head` is beside the tile, `rest` spans both
        columns, `act` spans both. The description is full width because the stylesheet says
        `rest rest` in two places, not because of how a float happens to interact with a
        grid.
      */}
      <span className="levelCard__head">
        {/*
          The lock, on the name's line — from a screenshot.

          **The gate was working and the screenshot could not tell.** Every locked card was
          distinguished only by the *absence* of a Play pill, a 1px dashed border, and a
          name going from `#e8ecf5` to `#97a1b8`. That is three subtractions, and the
          report on that screenshot was "I don't see much difference" — which is the
          correct report of a state expressed only by what is missing.

          A glyph says it positively. It sits beside the name rather than replacing it,
          because the level exists and is findable; a card that hid itself or showed a
          lock *instead of* a name would make 56 levels look like they do not exist,
          which is a different message from "not yet" and is not what is true.

          Drawn rather than an emoji: 🔒 is a colour glyph that renders differently on
          every platform and cannot be given the card's own muted colour, which is the
          whole of the visual language here.
        */}
        {card.blockReason !== "none" && (
          <span
            className="levelCard__lock"
            role="img"
            aria-label={
              card.blockReason === "unsupported"
                ? `${entry.name} cannot be played by this version`
                : `${entry.name} is locked`
            }
            // **The one place `dangerouslySetInnerHTML` is right for a constant.** Written
            // as a child it renders as visible `<svg viewBox=…>` text — the markup,
            // escaped — so every locked card would carry a line of source in it. Caught by
            // `level-cards.dom.test.tsx` asserting `innerHTML` contains `<svg`, which is
            // the assertion that only passes if React parsed it rather than escaped it.
            //
            // Safe because `LOCK_GLYPH` is a module constant with nothing interpolated
            // into it; the tile's use of this is riskier and says so.
            dangerouslySetInnerHTML={{ __html: LOCK_GLYPH }}
          />
        )}
        <span className="levelCard__name">{entry.name}</span>
        {entry.author !== "" && (
          <span className="levelCard__author">{entry.author}</span>
        )}
      </span>
      <span className="levelCard__rest">
        {/*
          The blocked reason, promoted above the description — from a screenshot.

          It was rendering last, below the tags and below the Easy/Normal control, which
          made it read as another item in the difficulty row rather than as the card's
          status. It is the one sentence on the card that says what to do next, so it is
          now the first thing in `rest`: above the description, because the description
          is about the level and the blocker is about the player.

          **Not removed from where it was** — `levelCard__blocked` is the only element
          carrying the reason in the accessible tree for a blocked card's hit target, and
          the stylesheet keys the dashed and dotted borders off it. This is a second,
          visible rendering of the same string rather than a move.
        */}
        {card.blockReason !== "none" && (
          <span className="levelCard__why">{card.blockDetail}</span>
        )}
        {entry.description !== "" && (
          <span className="levelCard__desc">{entry.description}</span>
        )}
        <span className="levelCard__tags">
          {coloursAt(entry) > 0 && <span>{coloursAt(entry)} colours</span>}
          <span>{neighbourLabel(shown)}</span>
          {shown?.chainGrass === true && <span>chain grass</span>}
        </span>
        {/*
          What the chosen difficulty does — but only when it is not the default.

          It was on every card, and for `normal` it is the same sentence 79 times: "The
          level as its author wrote it, with no difficulty qualifier." Repeated that often
          it stops being information and becomes furniture, and it was two lines of a card
          that did not need them — a screenshot showed Octopi's wrapping to two lines
          beside a third of the card left empty.

          So it appears when the choice is not the default, which is the only time it
          answers a question. `normal` is the level as written, which the card already says
          by not qualifying it; `easy` and `hard` change the level, and that is worth a
          sentence. Task 6.3 asked for these descriptions and they are still here — the
          change is when they are shown, not whether they exist.
        */}
        {chosen !== "normal" && (
          <span className="levelCard__difficultyNote">{described.description}</span>
        )}
        {/*
          The best score, as a tag among the tags — task 9.4.

          **Only when there is one.** `null` is "never won at this difficulty", and
          printing "best —" or "best 0" for the 79 cards that have never been won would
          make the two that have look like they lost points. It is the *chosen*
          difficulty's score, so a player who beat this on Easy and is looking at the Hard
          row is not answered about Easy; `cardState` returns null there rather than
          falling back, which is the same distinction `LevelRecord.bestScore` draws.

          A tag and not a heading: it is one fact in a row of small facts, and a number
          given prominence would read as the level's rating rather than the player's own
          best attempt.
        */}
        {card.bestScore !== null && (
          <span className="levelCard__best">Best {card.bestScore}</span>
        )}
      </span>
      <span className="levelCard__actions">
        {/*
          The difficulty control stays on a locked card.

          **Deliberately, and this is the one judgement in 9.4 that could go the other
          way.** Choosing a difficulty changes which level `Play` would load and which
          best score is shown, both of which are still true for a locked level — and a
          player reading a locked card is often reading it *because* they intend to play
          it, so hiding the control removes the only thing they can usefully do.

          The gate is unaffected either way: this control calls `onChoose`, never
          `onPick`, and `App.start` re-checks `canStart` regardless of how it was reached.
        */}
        {entry.supported && offered.length > 1 && (
          <span
            className="levelCard__difficulties"
            role="group"
            aria-label={`${entry.name} difficulty`}
          >
            {offered.map((difficulty) => (
              <button
                key={difficulty}
                type="button"
                className="levelCard__difficulty"
                aria-pressed={difficulty === chosen}
                onClick={() => onChoose(difficulty)}
              >
                {describeDifficulty(difficulty).name}
              </button>
            ))}
          </span>
        )}
        {/*
          An affordance, not a control. The card's own button is the hit target, so
          this only says what pressing the card does and repeats the chosen difficulty
          where the finger is about to land.

          **`canStart`, not `entry.supported`** — a "Play" pill on a locked card is a
          promise the card does not keep, and it is the most misleading thing the card
          could say. A locked level shows its blocked reason instead.
        */}
        {canStart(card) && (
          <span className="levelCard__play" aria-hidden="true">
            Play
            {chosen !== "normal" && (
              <span className="levelCard__playSuffix">
                {" "}
                {describeDifficulty(chosen).name}
              </span>
            )}
          </span>
        )}
      </span>
    </div>
  );
}

/**
 * A padlock, as three rectangles rather than an emoji.
 *
 * **Inline SVG rather than 🔒** for two reasons that both came from looking at it. A
 * colour emoji renders differently on every platform, so the lock in a screenshot from
 * one machine says nothing about the lock on another; and it cannot be given the card's
 * own `--muted`, so it would sit on the dimmed card as the brightest thing in it —
 * louder than the level name it is qualifying.
 *
 * Drawn in a 1em box so it scales with whatever it sits beside, and `currentColor` so
 * the one place that sets a colour is the stylesheet.
 */
const LOCK_GLYPH =
  '<svg viewBox="0 0 12 14" width="11" height="13" fill="none" ' +
  'stroke="currentColor" stroke-width="1.5" aria-hidden="true" focusable="false">' +
  '<rect x="1.5" y="6.5" width="9" height="6" rx="1.2" />' +
  '<path d="M3.75 6.5V4.75a2.25 2.25 0 0 1 4.5 0V6.5" />' +
  "</svg>";

/**
 * How many colour kinds the level has at its normal difficulty.
 *
 * The index records the total kind count rather than a breakdown, because a breakdown
 * per level would triple the size of a generated file for a number the catalogue shows
 * in one line. `0` when the level has no normal difficulty, which is a level the card
 * cannot usefully describe.
 */
function coloursAt(entry: LevelIndexEntry): number {
  const total = entry.difficulties.get("normal")?.kinds ?? 0;
  const nonColours = entry.goalKinds.length + (entry.greyKinds > 0 ? 1 : 0);
  return Math.max(0, total - nonColours - 1);
}

/** How the board connects, in words a player can act on. */
function neighbourLabel(
  described: ReturnType<LevelIndexEntry["difficulties"]["get"]>,
): string {
  switch (described?.neighbours) {
    case 0:
      return "sides";
    case 1:
      return "diagonals";
    case 2:
      return "hex";
    case 3:
      return "hex sides";
    case 4:
      return "knight";
    case 5:
      return "sides and diagonals";
    default:
      return `mode ${String(described?.neighbours ?? 0)}`;
  }
}
