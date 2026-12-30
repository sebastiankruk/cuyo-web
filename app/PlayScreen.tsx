// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { GameLoop } from "./game-loop.ts";
import { GameStore } from "./game-store.ts";
import { WinRecorder } from "./record-once.ts";
import { RulesDialog } from "./RulesDialog.tsx";
import { Simulation } from "../engine/game-core/simulation.ts";
import type { LevelDef } from "../engine/level-format/level-data.ts";
import { GRX, GRY } from "../engine/game-core/constants.ts";
import { render } from "../render/board.ts";
import { boardHeight, boardSizing, boardWidth } from "../render/geometry.ts";
import { getLevelRenderCache } from "../render/cache.ts";
import { colourFor as paletteColourFor } from "../render/palette.ts";
import { renderNextPiece } from "../render/preview.ts";
import {
  NO_MESSAGE,
  advanceMessageWipe,
} from "../render/message.ts";
import type { MessageWipeState } from "../render/message.ts";
import {
  COMMIT as BUILD_COMMIT,
  DIRTY as BUILD_DIRTY,
} from "virtual:build-stamp";
import {
  NO_TOUCH,
  moveTouch,
  pressTouch,
  releaseTouch,
} from "./gestures.ts";
import type { TouchState } from "./gestures.ts";
import { applyIntent, intentForGesture, intentForKey } from "./intent.ts";
import type { Intent } from "./intent.ts";
import { SoundEngine } from "./audio.ts";
import { goalSummary, goalSummaryLines } from "./goals.ts";
import { HoldRepeat, actionForKey } from "./hold-repeat.ts";
import type { HeldAction } from "./hold-repeat.ts";

/*
 * The held-direction repeat timings live in `hold-repeat.ts` as `DAS_DELAY` and `DAS_RATE`, next to
 * the machine that uses them. They used to be here, wrapped around `window.setTimeout` and
 * `window.setInterval` inside a `useCallback`, which meant 13.5's four claims — immediate move,
 * delayed repeat, rate, cancellation on the opposite direction — were untestable: every one of them
 * is about time, and a real timer makes each either slow or flaky in the direction that hides bugs.
 */

/**
 * The kind constant for a goal kind's name.
 *
 * The summary carries names and the board stores constants, so the swatch needs the
 * translation. `-1` when the name is not in the table, which the palette answers with
 * its fallback rather than throwing - a missing swatch is not worth failing a frame for.
 */
function goalKindIndex(level: LevelDef, name: string | null): number {
  if (name === null) return -1;
  return level.kinds.findIndex((k) => k.name === name);
}

interface Props {
  level: LevelDef;
  seed: number;
  onExit: () => void;
  /**
   * Restarts the same level from the catalogue.
   *
   * Separate from `onExit` because restarting and leaving are different: leaving goes
   * back to the list, restarting re-loads this level. Reloading matters for a real
   * level - its start layout is randomised at load time, so a restart is a new board,
   * not the one the player just failed.
   */
  onRestart?: () => void;
  /**
   * Called once when the level is won, with the final score — task 9.4.
   *
   * **The score only.** Which level and which difficulty is `App`'s knowledge, not the
   * screen's: `PlayScreen` is handed a `LevelDef`, which carries no difficulty, and
   * passing it one to echo back would be a way to record a win against the wrong
   * difficulty if the two ever disagreed. `App` knows both because it chose them.
   *
   * **Once**, which is the whole difficulty: `phase` stays `won` for every frame after
   * the win, so an effect keyed on it alone would record a completion on every one of
   * them, writing the device once a frame for as long as the overlay is up. The ref
   * below is what makes "once" a fact about the transition rather than about the value.
   *
   * Optional because `PlayScreen` is mounted in `PlayScreen.dom.test.tsx` with a level
   * and nothing else, and a screen that cannot record anything should still mount.
   */
  onWin?: (score: number) => void;
  /** External pause state controlled by the shell router (task 9.5). */
  paused?: boolean;
  onPause?: () => void;
  onResume?: () => void;
  onOpenSettings?: () => void;
  onAbandon?: () => void;
  reducedMotion?: boolean;
  leftHanded?: boolean;
  showDevOverlay?: boolean;
  muted?: boolean;
  volume?: number;
}

const PREVIEW_CELL_PX = 20;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function PlayScreen({
  level,
  seed,
  onExit,
  onRestart,
  onWin,
  paused = false,
  onPause,
  onResume,
  onOpenSettings,
  onAbandon,
  reducedMotion,
  leftHanded = false,
  showDevOverlay = true,
  muted = false,
  volume = 0.7,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const messageRef = useRef<MessageWipeState>(NO_MESSAGE);
  const loopRef = useRef<GameLoop | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);
  if (soundRef.current === null) soundRef.current = new SoundEngine();
  const sound = soundRef.current;
  /**
   * The held-key machine, in a ref because it outlives renders and must not be rebuilt.
   *
   * A `useState` would be wrong on both counts: re-creating it on every render would drop a held
   * key, and putting it in state would mean a render per repeat for something no render reads.
   */
  const held = useRef(new HoldRepeat());
  /**
   * Cell size in CSS pixels, shared with the gesture decoder.
   *
   * Written by the sizing effect below and read by the pointer handler, which is a
   * separate effect. A ref rather than state because the handler must see the
   * current value without re-subscribing every time the board is resized.
   */
  const sizeRef = useRef(32);

  // Bumping runId rebuilds the simulation + GameStore, which is how restart works.
  const [runId, setRunId] = useState(0);
  const simRef = useRef<{ sim: Simulation; store: GameStore; id: number } | null>(
    null,
  );
  if (simRef.current === null || simRef.current.id !== runId) {
    const nextSim = new Simulation(level, { seed: seed + runId });
    const nextLoop = new GameLoop(nextSim);
    simRef.current = {
      sim: nextSim,
      store: new GameStore(nextSim, nextLoop),
      id: runId,
    };
  }
  const sim = simRef.current.sim;
  const store = simRef.current.store;
  const hud = useSyncExternalStore(store.subscribe, store.getSnapshot);

  // Whether the rules dialog is open, and therefore whether the game is running.
  //
  // Held here rather than inside the dialog because the loop is the thing that has to
  // stop, and the loop lives outside React. A dialog that paused the game by itself would
  // have to know about the loop, which is the coupling worth avoiding.
  const [rulesOpen, setRulesOpen] = useState(false);
  const effectiveReducedMotion = reducedMotion ?? prefersReducedMotion();
  const reducedMotionRef = useRef(effectiveReducedMotion);
  reducedMotionRef.current = effectiveReducedMotion;

  useEffect(() => {
    sound.setMuted(muted);
    sound.setVolume(volume);
  }, [sound, muted, volume]);

  const dispatchIntent = useCallback(
    (intent: Intent): boolean => {
      sound.unlock();
      const target = {
        moveLeft: () => sim.moveLeft(),
        moveRight: () => sim.moveRight(),
        rotate: () => sim.rotate(),
        setFast: (f: boolean) => sim.setFast(f),
        toggleFast: () => sim.toggleFast(),
        onPause: () => {
          if (paused && onResume !== undefined) onResume();
          else if (!paused && onPause !== undefined) onPause();
          else onExit();
        },
        onRestart: () => {
          if (onRestart !== undefined) onRestart();
          else setRunId((n) => n + 1);
        },
      };
      const applied = applyIntent(target, intent);
      if (applied) {
        if (intent === "left" || intent === "right") sound.play("move");
        else if (intent === "rotate") sound.play("rotate");
      }
      return applied;
    },
    [sim, sound, paused, onPause, onResume, onExit, onRestart],
  );

  const release = useCallback(() => {
    held.current.clear();
  }, []);

  useEffect(() => release, [release]);

  const hold = useCallback(
    (dir: -1 | 1) => {
      sound.unlock();
      for (const event of held.current.press(
        performance.now(),
        dir === -1 ? "left" : "right",
      )) {
        dispatchIntent(event.action);
      }
    },
    [sound, dispatchIntent],
  );

  const applyAction = useCallback(
    (action: HeldAction): void => {
      dispatchIntent(action);
    },
    [dispatchIntent],
  );

  const drainHeld = useCallback(() => {
    for (const event of held.current.advanceTo(performance.now())) applyAction(event.action);
  }, [applyAction]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null) return;
    const ctx = canvas.getContext("2d");
    if (ctx === null) return;

    const parent = canvas.parentElement;
    /**
     * Resizes the canvas from the space actually available.
     *
     * The canvas is sized from the available box, not from its own width. The
     * renderer works in whole cells and derives the board's height as 20 * size,
     * so sizing it by width alone produced a board four times taller than the
     * canvas - only the top five of twenty rows were visible, and since both
     * levels put every blob in the bottom row the board looked empty.
     *
     * Returns the cell size, which the frame loop closes over; `sizeRef` keeps the
     * gesture decoder in step when the board is later resized.
     */
    const resize = (): number => {
      const availableWidth =
        parent?.clientWidth ?? canvas.clientWidth ?? GRX * 32;
      const availableHeight =
        parent?.clientHeight ?? canvas.clientHeight ?? GRY * 32;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const sizing = boardSizing(availableWidth, availableHeight, dpr);
      sizeRef.current = sizing.size;
      // Assigning width or height clears the canvas, so both happen before the
      // transform is set again or every frame would be drawn untransformed.
      canvas.width = sizing.pixelsX;
      canvas.height = sizing.pixelsY;
      // The element's own box is set explicitly, in CSS pixels, to exactly the
      // board's size.
      //
      // This used to be left to CSS: `aspect-ratio: 1 / 2` plus `max-width` and
      // `max-height` on a canvas whose intrinsic size is its backing store. That
      // is ambiguous, and on a tablet it resolved badly - the board came out
      // roughly square in the middle of a large landscape viewport, with a wide
      // band of dead space above it, because the two clamps fought each other over
      // an element whose intrinsic size was in device pixels. Saying "the element
      // is exactly this many CSS pixels, and the backing store is that times the
      // device ratio" leaves nothing for the stylesheet to disagree about.
      canvas.style.width = `${boardWidth(sizing.size)}px`;
      canvas.style.height = `${boardHeight(sizing.size)}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return sizing.size;
    };

    let size = resize();

    // A ResizeObserver rather than a window resize listener, because the box that
    // matters is the board container, not the window: rotating a tablet, the
    // on-screen keyboard appearing, or the browser's toolbar collapsing on scroll
    // all change it without a window resize. Without this the canvas kept the size
    // it had on mount, so rotating left the board stretched or cropped.
    const observer = new ResizeObserver(() => {
      size = resize();
    });
    if (parent !== null) observer.observe(parent);
    else observer.observe(canvas);

    const loop = store.loop;
    loopRef.current = loop;
    messageRef.current = NO_MESSAGE;

    let lastFrameAt = performance.now();
    let prevPhase = sim.phase;
    let prevHadFall = sim.fall !== null;
    const previewCtx = previewRef.current?.getContext("2d") ?? null;
    if (previewCtx !== null) renderNextPiece(previewCtx, sim, PREVIEW_CELL_PX);

    const unsubscribe = loop.subscribe((s) => {
      const now = performance.now();
      const deltaMs = Math.max(0, now - lastFrameAt);
      lastFrameAt = now;
      if (s.playedSamples.length > 0) {
        sound.play("sample");
        s.playedSamples.length = 0;
      }
      if (s.phase !== prevPhase) {
        if (s.phase === "exploding") sound.play("explode", s.chainReaction ? 2 : 0);
        else if (s.phase === "won") sound.play("win");
        else if (s.phase === "lost") sound.play("lose");
        prevPhase = s.phase;
      }
      const hasFall = s.fall !== null;
      if (prevHadFall && !hasFall && s.phase !== "won" && s.phase !== "lost") {
        sound.play("land");
      }
      prevHadFall = hasFall;
      messageRef.current = advanceMessageWipe(
        messageRef.current,
        s.message,
        deltaMs,
      );
      render(ctx, s, size, {
        message: messageRef.current,
        reducedMotion: reducedMotionRef.current,
      });
      if (previewCtx !== null) renderNextPiece(previewCtx, s, PREVIEW_CELL_PX);
      // **The repeat is pumped here, so it obeys the loop.** A held arrow key moves the piece at
      // `DAS_RATE`, and it stops when the game is paused — an interval would have kept firing
      // behind the rules dialog.
      drainHeld();
      store.publish(now);
    });

    store.publish(lastFrameAt, true);
    loop.start();
    return () => {
      observer.disconnect();
      unsubscribe();
      loop.stop();
      held.current.clear();
      loopRef.current = null;
    };
  }, [sim, store, sound, drainHeld]);

  // Pause the loop while the dialog or pause menu is open.
  //
  // On the loop rather than through React state: the loop is created in an effect and
  // lives outside React, and routing the pause through state would make closing the
  // dialog and resuming the game two separate updates that could disagree for a frame.
  // Assigning `paused` is idempotent and takes effect on the next tick.
  useEffect(() => {
    if (loopRef.current !== null) {
      loopRef.current.paused = rulesOpen;
      if (paused) loopRef.current.paused = true;
    }
    store.publish(performance.now(), true);
  }, [rulesOpen, paused, store]);

  /**
   * Record the win, once — task 9.4.
   *
   * `recordOnce` owns the "once", because a ref inline in an effect is a claim no test
   * can check: the effect body is only reachable by driving a real `Simulation` to a
   * win, which needs 2500 steps and a frame clock, and the claim is about *how many
   * times* it fires rather than *whether* it fires at all. See `app/record-once.ts`.
   */
  const recorder = useRef(WinRecorder());
  useEffect(() => {
    recorder.current = WinRecorder();
  }, [runId]);
  useEffect(() => {
    if (onWin === undefined) return;
    if (recorder.current.claim(hud.phase, hud.score)) onWin(hud.score);
  }, [hud.phase, hud.score, onWin]);


  // Touch, on the board itself. `touch-action: none` on the canvas means the
  // browser hands over the whole gesture instead of scrolling, and pointer capture
  // keeps the drag alive if the finger leaves the canvas mid-swipe - without it a
  // fast flick that overshoots stops registering halfway.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null) return;
    // The touch state is one value, not two nullable locals, and every decision about
    // what a press means is made by the pure functions in `gestures.ts`. What is left
    // here is only plumbing: read the pointer, apply what comes back.
    //
    // That decision used to live in this handler, where nothing could test it - and
    // the bug it produced was in this wiring, not in the gesture decoding. A browser
    // fires `pointermove` the instant a finger lands, at a distance of a couple of
    // pixels, and the handler was asking `readGesture` what to do with it. The answer
    // was "rotate", because a short press *is* a tap. So every touch rotated on its
    // first event and again on release: swipes appeared to rotate, and taps rotated
    // twice.
    let touch: TouchState = NO_TOUCH;
    let fastByGesture = false;

    const onDown = (e: PointerEvent): void => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      sound.unlock();
      touch = pressTouch({ x: e.offsetX, y: e.offsetY });
      canvas.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent): void => {
      const result = moveTouch(
        touch,
        { x: e.offsetX, y: e.offsetY },
        {
          cellSize: sizeRef.current,
        },
      );
      const intents = intentForGesture(result.gesture);
      let applied = false;
      for (const intent of intents) {
        if (intent === "fastStart") fastByGesture = true;
        if (dispatchIntent(intent)) applied = true;
      }
      // Applied, the anchor follows the finger; refused, it stays where it was.
      touch = applied ? result.state : result.held;
    };
    const onUp = (e: PointerEvent): void => {
      if (fastByGesture) {
        dispatchIntent("fastStop");
        fastByGesture = false;
      }
      for (const intent of intentForGesture(releaseTouch(touch).gesture)) {
        dispatchIntent(intent);
      }
      touch = NO_TOUCH;
      if (canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
    };

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    return () => {
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
    };
  }, [sound, dispatchIntent]);

  // Keyboard, so the game is playable on a desktop too.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      sound.unlock();
      const action = actionForKey(e.key);
      if (action !== null) {
        for (const event of held.current.press(
          performance.now(),
          action,
          e.repeat,
        )) {
          applyAction(event.action);
        }
        e.preventDefault();
        return;
      }
      const intent = intentForKey(e.key);
      if (intent === null) return;
      dispatchIntent(intent);
      e.preventDefault();
    };
    const onBlur = (): void => held.current.clear();
    const onKeyUp = (e: KeyboardEvent): void => {
      const action = actionForKey(e.key);
      if (action !== null) held.current.release(action);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [sound, dispatchIntent, applyAction]);

  const finished = hud.phase === "won" || hud.phase === "lost";
  const goals = goalSummary(level, {
    targetRemaining: hud.goals,
    greys: hud.greys,
  });

  return (
    <div
      className="play"
      data-reduced-motion={effectiveReducedMotion ? "true" : "false"}
      data-handedness={leftHanded ? "left" : "right"}
    >
      <header className="play__hud">
        <button type="button" className="chip" onClick={onExit}>
          ‹ Levels
        </button>
        {/*
          `title` because the name truncates on a narrow phone, and a truncated name
          is not a name. The browser's own tooltip is the one tooltip on this screen
          that cannot be clipped by the HUD, is reachable by keyboard, and costs
          nothing.
        */}
        <div className="play__title" title={level.name}>
          <strong>{level.name}</strong>
          {level.author !== "" && <span>{level.author}</span>}
        </div>
        {/*
          The rules, one tap away. They were previously a bare `10` with a tooltip, which
          answers "how many are left" and none of "of what", "how many make a group", or -
          the one that made `Hormones` look unwinnable - "do diagonals count".
        */}
        {/*
          The rules, one tap away, in a dialog that pauses the game.

          This was a `<details>` dropdown, which was fine as markup and wrong as
          behaviour: opening it mid-fall did not pause, so reading the rules was a way to
          lose a piece you were watching. A modal is the honest answer - it is a
          distraction, so it stops the game being a distraction.

          A button rather than `<details>` because the open state now means something the
          browser cannot know: the loop has to be paused. And the focus handling is
          applied from `dialog.ts`, which is where it can be tested - a focus trap cannot
          be seen in a screenshot and a keyboard user finds out immediately.
        */}
        <button
          type="button"
          className="chip"
          onClick={() => setRulesOpen(true)}
        >
          How to play
        </button>
        {onPause !== undefined && (
          <button
            type="button"
            className="chip"
            onClick={paused && onResume !== undefined ? onResume : onPause}
          >
            {paused ? "Resume" : "Pause"}
          </button>
        )}
        <div className="play__badges">
          <span className="play__badge" title={goals.connection.detail}>
            {goals.connection.label}
          </span>
          {goals.targetNeedsChain && (
            <span
              className="play__badge play__badge--chain"
              title="Goal blobs require a chain reaction"
            >
              Chain
            </span>
          )}
        </div>
        <div className="play__preview" aria-label="Next piece preview">
          <canvas
            ref={previewRef}
            className="play__previewCanvas"
            width={PREVIEW_CELL_PX * 2}
            height={PREVIEW_CELL_PX}
          />
        </div>
        <div className="play__stats">
          <span title="Score">{hud.score}</span>
          <span title="Goal blobs remaining">{hud.goals}</span>
          {hud.greys > 0 && <span title="Grey blobs">{hud.greys}</span>}
        </div>
      </header>

      {rulesOpen && (
        <RulesDialog
          targetColour={
            goals.targetArtKey === null
              ? null
              : paletteColourFor(
                  getLevelRenderCache(level).palette,
                  goalKindIndex(level, goals.targetName),
                )
          }
          targetName={goals.targetName}
          targetNeedsChain={goals.targetNeedsChain}
          lines={goalSummaryLines(goals)}
          onClose={() => setRulesOpen(false)}
        />
      )}
      <div className="play__board">
        <canvas ref={canvasRef} className="play__canvas" />
        {/*
          A hint, not a blocker. The board is 1:2, so in landscape on a wide
          screen it can only be about a quarter of the width - not a layout bug,
          just the shape of the thing. Portrait gives roughly four times the board
          area, which is worth saying rather than leaving the layout to imply that
          sideways is the intended way to play.

          Hidden by CSS in portrait, so it costs nothing there, and `aria-hidden`
          because it is advice about the device rather than about the game state.
        */}
        <p className="play__rotate" aria-hidden="true">
          <strong>Turn your device upright</strong>
          The board is twice as tall as it is wide, so portrait gives a much
          larger one.
        </p>
        {paused && !finished && (
          <div className="play__overlay play__overlay--pause" role="dialog" aria-label="Paused">
            <h2>Paused</h2>
            <p className="play__overlayLevel">{level.name}</p>
            <div className="play__overlayActions play__overlayActions--stack">
              {onResume !== undefined && (
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={onResume}
                >
                  Resume
                </button>
              )}
              <button
                type="button"
                className="btn"
                onClick={() => {
                  if (onRestart !== undefined) onRestart();
                  else setRunId((n) => n + 1);
                }}
              >
                Restart
              </button>
              {onOpenSettings !== undefined && (
                <button type="button" className="btn" onClick={onOpenSettings}>
                  Settings
                </button>
              )}
              <button
                type="button"
                className="btn"
                onClick={onAbandon ?? onExit}
              >
                Abandon
              </button>
            </div>
          </div>
        )}
        {finished && (
          <div className="play__overlay">
            <h2>{hud.phase === "won" ? "Level complete" : "Game over"}</h2>
            <p className="play__overlayLevel">{level.name}</p>
            {hud.phase === "won" ? (
              <dl className="play__breakdown">
                <dt>Base score</dt>
                <dd>{hud.scoreBeforeBonus || hud.score - hud.timeBonusPoints}</dd>
                <dt>Time bonus</dt>
                <dd>{hud.timeBonusPoints}</dd>
                <dt>Total</dt>
                <dd>{hud.score}</dd>
              </dl>
            ) : (
              <p>Score {hud.score}</p>
            )}
            <div className="play__overlayActions">
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  if (onRestart !== undefined) onRestart();
                  else setRunId((n) => n + 1);
                }}
              >
                Play again
              </button>
              <button type="button" className="btn" onClick={onExit}>
                Levels
              </button>
            </div>
          </div>
        )}
      </div>

      <nav className="play__controls">
        <button
          type="button"
          className="pad"
          aria-label="Move left"
          onPointerDown={() => hold(-1)}
          onPointerUp={release}
          onPointerLeave={release}
          onPointerCancel={release}
        >
          ◀
        </button>
        <button
          type="button"
          className="pad pad--wide"
          aria-label="Rotate"
          onPointerDown={() => dispatchIntent("rotate")}
        >
          Rotate
        </button>
        <button
          type="button"
          className="pad"
          aria-label="Move right"
          onPointerDown={() => hold(1)}
          onPointerUp={release}
          onPointerLeave={release}
          onPointerCancel={release}
        >
          ▶
        </button>
        <button
          type="button"
          className="pad pad--wide"
          aria-label="Fast fall"
          onPointerDown={() => dispatchIntent("fastToggle")}
        >
          Fast
        </button>
      </nav>

      {showDevOverlay && (
        <footer className="play__dev">
          {/*
            The failure, **in the dev overlay rather than hidden**, because 24 of the 79 levels
            throw as soon as their Cual code runs and the loop now stops stepping instead of
            throwing once a frame forever. A frozen board with no explanation is the report I
            cannot act on; this names the cause, in place, on the board that froze.
          */}
          {hud.failure !== null && (
            <span className="play__dev-failure">
              stopped: {hud.failure}
            </span>
          )}
          <span>
            {hud.phase} · step {hud.steps} · {hud.frameMs.toFixed(0)} ms/frame ·{" "}
            {hud.blobCount} blobs
          </span>
          <span>
            {GRX}×{GRY} · seed {seed + runId} ·{" "}
            {/*
              Which build this is, so a screenshot settles it. Twice now a report of "it
              looks the same" has turned out to be indistinguishable between a stale page
              and a fix that did not work, and the only way to tell them apart was to ask
              whether the page had been reloaded. A `dirty` marker matters as much as the
              hash: a dev server started before a commit keeps serving the old modules.
            */}
            {BUILD_COMMIT}
            {BUILD_DIRTY ? "*" : ""}
          </span>
        </footer>
      )}
    </div>
  );
}
