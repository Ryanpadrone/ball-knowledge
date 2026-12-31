import type { GameIndex } from './answer.ts'
import { gameStep, LINK_SECONDS, newGame, restartClock, timeLeft, type GameState } from './chainGame.ts'
import { GAME_CONFIG, type AnimationName } from './config.ts'
import type { Node } from './graph.ts'

// The gameplay phases around the chain rules (chainGame.ts), as a pure state
// machine. chainGame decides what's valid; this decides *when* things may
// happen, so animations can play without unfair timers or double inputs:
//
//   intro ──(kickoff done)──▶ answering ◀──(gain done)── gaining
//                              │    ▲                      ▲
//              ambiguous name  │    │                      │ correct answer / pick
//                              ▼    │                      │
//                             picking ─────────────────────┘
//   answering / picking ──(wrong, repeat, timeout)──▶ tackled ──▶ measuring ──▶ results
//
// Rules:
//   - The answer clock runs only in `answering`. Leaving an animation always
//     restarts it with full time, from the moment the input is ready.
//     (In `picking` the clock is paused, as chainGame already does.)
//   - Answers are only accepted in `answering`, picks only in `picking`, so a
//     double submit during an animation does nothing.
//   - Each animation has an id. The screen reports `animationDone` with that id;
//     a late or repeated report for an older animation is ignored.
//   - If no report arrives within the animation's maxMs (config.ts), a tick
//     finishes it, so a stuck animation can't freeze the game.

export type Phase = 'intro' | 'answering' | 'picking' | 'gaining' | 'tackled' | 'measuring' | 'results'

/** Phases that play an animation, and which one. */
const ANIMATION_FOR: Partial<Record<Phase, AnimationName>> = {
  intro: 'kickoff',
  gaining: 'gain',
  tackled: 'tackle',
  measuring: 'measurement',
}

export interface Animation {
  id: number
  name: AnimationName
  startedAt: number
  /** The safety limit: a tick at or after this finishes the animation. */
  endsBy: number
  skippable: boolean
  /** For 'gain': the chain index of the link just added. */
  link?: number
}

export interface PlayState {
  phase: Phase
  game: GameState
  /** The animation playing now; null in answering, picking and results. */
  animation: Animation | null
  /** Last animation id handed out (ids only go up). */
  lastAnimationId: number
}

export type PlayAction =
  | { type: 'answer'; text: string; now: number }
  | { type: 'pick'; node: Node; now: number }
  | { type: 'tick'; now: number }
  | { type: 'animationDone'; id: number; now: number }
  | { type: 'skip'; now: number }

export function newPlay(start: Node, now: number): PlayState {
  return enter({ phase: 'intro', game: newGame(start, now), animation: null, lastAnimationId: 0 }, 'intro', now)
}

export function playStep(index: GameIndex, state: PlayState, action: PlayAction): PlayState {
  switch (action.type) {
    case 'answer':
      if (state.phase !== 'answering') return state
      return afterGame(state, gameStep(index, state.game, action), action.now)

    case 'pick':
      if (state.phase !== 'picking') return state
      return afterGame(state, gameStep(index, state.game, action), action.now)

    case 'tick':
      if (state.animation) return action.now >= state.animation.endsBy ? finish(state, action.now) : state
      if (state.phase === 'answering') return afterGame(state, gameStep(index, state.game, action), action.now)
      return state

    case 'animationDone':
      if (!state.animation || action.id !== state.animation.id) return state
      return finish(state, action.now)

    case 'skip':
      if (!state.animation?.skippable) return state
      return finish(state, action.now)
  }
}

/** Is the run over (tackle, measurement or results)? */
export function isOver(state: PlayState): boolean {
  return state.phase === 'tackled' || state.phase === 'measuring' || state.phase === 'results'
}

/** Can the player submit an answer right now? */
export function canAnswer(state: PlayState): boolean {
  return state.phase === 'answering'
}

/**
 * Milliseconds to show on the clock. Full during the kickoff and gain
 * animations (the next link starts with full time), frozen while picking,
 * 0 once the run is over.
 */
export function clockMs(state: PlayState, now: number): number {
  const full = LINK_SECONDS * 1000
  if (state.phase === 'intro' || state.phase === 'gaining') return full
  // Capped: the screen's `now` can be a few ms older than a clock restart.
  return Math.min(full, timeLeft(state.game, now))
}

/** Is the clock counting down right now? */
export function clockRunning(state: PlayState): boolean {
  return state.phase === 'answering'
}

// ---- internals ----

/** Apply a chainGame result and move to the phase it leads to. */
function afterGame(state: PlayState, game: GameState, now: number): PlayState {
  if (game === state.game) return state
  const next = { ...state, game }
  if (game.status === 'over') return enter(next, 'tackled', now)
  if (game.chain.length > state.game.chain.length) return enter(next, 'gaining', now)
  return enter(next, game.status === 'picking' ? 'picking' : 'answering', now)
}

/** The current animation is done (reported, skipped or timed out): move on. */
function finish(state: PlayState, now: number): PlayState {
  switch (state.phase) {
    case 'intro':
    case 'gaining':
      return enter(state, 'answering', now)
    case 'tackled':
      return enter(state, 'measuring', now)
    case 'measuring':
      return enter(state, 'results', now)
    default:
      return state
  }
}

function enter(state: PlayState, phase: Phase, now: number): PlayState {
  const name = ANIMATION_FOR[phase]
  let { game } = state
  // Coming out of an animation into answering: the clock starts now, with full time.
  if (phase === 'answering' && state.animation) game = restartClock(game, now)
  if (!name) return { ...state, phase, game, animation: null }
  const config = GAME_CONFIG.animations[name]
  const id = state.lastAnimationId + 1
  return {
    ...state,
    phase,
    game,
    lastAnimationId: id,
    animation: {
      id,
      name,
      startedAt: now,
      endsBy: now + config.maxMs,
      skippable: config.skippable,
      ...(phase === 'gaining' ? { link: game.chain.length - 1 } : {}),
    },
  }
}
