import { resolveAnswer, type GameIndex, type InvalidReason } from './answer.ts'
import { GAME_CONFIG } from './config.ts'
import { nextKinds, nodeKey, type Node } from './graph.ts'
import { suggestNames } from './suggest.ts'

// The Daily Chain rules as a pure state machine (no React, no real clock):
// time comes in as `now` on every action so it can be tested.
//   - Each link has LINK_SECONDS to answer.
//   - A wrong answer, a repeat or a timeout ends the run.
//   - An unknown name that is close to a real one ("aron rodgers") doesn't end
//     the run: the player sees "did you mean …?" and the clock keeps running.
//   - An ambiguous answer pauses the clock until the player picks an option.
//   - Score = number of links added after the starting link.

export const LINK_SECONDS = GAME_CONFIG.linkSeconds

export type EndReason = 'timeout' | Exclude<InvalidReason, 'empty'>

export interface GameEnd {
  reason: EndReason
  /** What the player typed (not set for timeouts). */
  input?: string
  /** What the input matched, if anything (e.g. the repeated node). */
  matches: Node[]
}

export interface GameState {
  status: 'playing' | 'picking' | 'over'
  /** Every link so far; chain[0] is the starting link. */
  chain: Node[]
  /** When the current link's time runs out (ms, same clock as `now`). */
  deadline: number
  /** Time that was left when the clock paused for picking; null otherwise. */
  pausedMs: number | null
  /** Options to pick from while status is 'picking'. */
  options: Node[]
  /** "Did you mean …?" names for the last answer, which wasn't recognized. */
  suggestions: string[]
  /** The unrecognized text the suggestions are for. */
  suggestedFor: string
  /** Set once status is 'over'. */
  end: GameEnd | null
}

export type GameAction =
  | { type: 'answer'; text: string; now: number }
  | { type: 'pick'; node: Node; now: number }
  | { type: 'tick'; now: number }

export function newGame(start: Node, now: number): GameState {
  return { status: 'playing', chain: [start], deadline: now + LINK_SECONDS * 1000, pausedMs: null, options: [], suggestions: [], suggestedFor: '', end: null }
}

export function currentNode(state: GameState): Node {
  return state.chain[state.chain.length - 1]
}

export function score(state: GameState): number {
  return state.chain.length - 1
}

export function usedKeys(state: GameState): Set<string> {
  return new Set(state.chain.map(nodeKey))
}

/** Milliseconds left on the current link (frozen while picking, 0 when over). */
export function timeLeft(state: GameState, now: number): number {
  if (state.status === 'over') return 0
  if (state.pausedMs !== null) return state.pausedMs
  return Math.max(0, state.deadline - now)
}

/** Give the current link a full clock starting at `now` (used after animations). */
export function restartClock(state: GameState, now: number): GameState {
  if (state.status !== 'playing') return state
  return { ...state, deadline: now + LINK_SECONDS * 1000, pausedMs: null }
}

function addLink(state: GameState, node: Node, now: number): GameState {
  return {
    status: 'playing',
    chain: [...state.chain, node],
    deadline: now + LINK_SECONDS * 1000,
    pausedMs: null,
    options: [],
    suggestions: [],
    suggestedFor: '',
    end: null,
  }
}

function endGame(state: GameState, end: GameEnd): GameState {
  return { ...state, status: 'over', options: [], suggestions: [], suggestedFor: '', end }
}

export function gameStep(index: GameIndex, state: GameState, action: GameAction): GameState {
  if (state.status === 'over') return state

  switch (action.type) {
    case 'tick':
      // The clock is paused while picking.
      if (state.status === 'playing' && action.now >= state.deadline) {
        return endGame(state, { reason: 'timeout', matches: [] })
      }
      return state

    case 'answer': {
      if (state.status !== 'playing') return state
      if (action.now >= state.deadline) return endGame(state, { reason: 'timeout', matches: [] })
      const result = resolveAnswer(index, currentNode(state), action.text, usedKeys(state))
      if (result.status === 'valid') return addLink(state, result.node, action.now)
      if (result.status === 'ambiguous') {
        // Pause the clock until the player picks (a pick is a new link, so it gets fresh time).
        return { ...state, status: 'picking', options: result.options, pausedMs: state.deadline - action.now, suggestions: [], suggestedFor: '' }
      }
      if (result.reason === 'empty') return state // ignore empty submissions
      if (result.reason === 'unknown') {
        const suggestions = suggestNames(index.suggestions, nextKinds(currentNode(state).kind), action.text)
        if (suggestions.length > 0) return { ...state, suggestions, suggestedFor: action.text.trim() }
      }
      return endGame(state, { reason: result.reason, input: action.text, matches: result.matches })
    }

    case 'pick': {
      if (state.status !== 'picking') return state
      const key = nodeKey(action.node)
      if (!state.options.some((o) => nodeKey(o) === key)) return state
      return addLink(state, action.node, action.now)
    }
  }
}
