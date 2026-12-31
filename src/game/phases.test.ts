import { describe, expect, it } from 'vitest'
import { buildIndex, findNode } from './answer.ts'
import { LINK_SECONDS } from './chainGame.ts'
import { GAME_CONFIG } from './config.ts'
import type { Kind, Node } from './graph.ts'
import { canAnswer, clockMs, clockRunning, isOver, newPlay, playStep, type PlayAction, type PlayState } from './phases.ts'
import { makeData } from './testData.ts'

const data = makeData({
  teams: ['Cincinnati Bengals', 'New England Patriots', 'Tampa Bay Buccaneers'],
  colleges: ['LSU', 'Michigan', 'Penn'],
  players: [
    { name: "Ja'Marr Chase", teams: ['Cincinnati Bengals'], colleges: ['LSU'], numbers: [1] },
    { name: 'Joe Burrow', teams: ['Cincinnati Bengals'], colleges: ['LSU'], numbers: [9] },
    { name: 'Tom Brady', teams: ['New England Patriots', 'Tampa Bay Buccaneers'], colleges: ['Michigan'], numbers: [12] },
    { name: 'Kyle Brady', teams: ['New England Patriots'], colleges: ['Penn'], numbers: [88] },
  ],
})
const index = buildIndex(data)
const node = (kind: Kind, name: string): Node => findNode(index, kind, name)!
const SEC = 1000
const LIMIT = LINK_SECONDS * SEC
const { kickoff, gain, tackle, measurement } = GAME_CONFIG.animations

/** Apply actions in order. */
function run(state: PlayState, ...actions: PlayAction[]): PlayState {
  return actions.reduce((s, a) => playStep(index, s, a), state)
}
/** Report the current animation as finished at `now`. */
const done = (state: PlayState, now: number) => run(state, { type: 'animationDone', id: state.animation!.id, now })
const answer = (text: string, now: number): PlayAction => ({ type: 'answer', text, now })
const tick = (now: number): PlayAction => ({ type: 'tick', now })

/** A game past the kickoff: answering since t = 1s, starting from LSU. */
function answering(): PlayState {
  return done(newPlay(node('college', 'LSU'), 0), 1 * SEC)
}

describe('phases: kickoff', () => {
  it('starts in the intro with the kickoff animation and a full, stopped clock', () => {
    const state = newPlay(node('college', 'LSU'), 0)
    expect(state.phase).toBe('intro')
    expect(state.animation?.name).toBe('kickoff')
    expect(clockRunning(state)).toBe(false)
    expect(clockMs(state, 5 * SEC)).toBe(LIMIT)
  })

  it('ignores answers until the kickoff is done', () => {
    const state = run(newPlay(node('college', 'LSU'), 0), answer('chase', 1 * SEC), answer('chase', 2 * SEC))
    expect(state.phase).toBe('intro')
    expect(state.game.chain).toHaveLength(1)
  })

  it('starts the clock when the kickoff finishes, not when the game was created', () => {
    const state = done(newPlay(node('college', 'LSU'), 0), 5 * SEC)
    expect(state.phase).toBe('answering')
    expect(clockRunning(state)).toBe(true)
    expect(clockMs(state, 5 * SEC)).toBe(LIMIT)
    // 19.9s after the input was ready: still alive.
    expect(run(state, tick(5 * SEC + LIMIT - 100)).phase).toBe('answering')
    // 20s after: time's up.
    expect(run(state, tick(5 * SEC + LIMIT)).phase).toBe('tackled')
  })

  it('never shows more than a full clock, even with a slightly old "now"', () => {
    const state = done(newPlay(node('college', 'LSU'), 0), 5 * SEC)
    expect(clockMs(state, 5 * SEC - 40)).toBe(LIMIT)
  })

  it('can be skipped', () => {
    const state = run(newPlay(node('college', 'LSU'), 0), { type: 'skip', now: 500 })
    expect(state.phase).toBe('answering')
    expect(clockMs(state, 500)).toBe(LIMIT)
  })

  it('finishes on its own if the screen never reports it (safety limit)', () => {
    const start = newPlay(node('college', 'LSU'), 0)
    expect(run(start, tick(kickoff.maxMs - 1)).phase).toBe('intro')
    const state = run(start, tick(kickoff.maxMs))
    expect(state.phase).toBe('answering')
    expect(clockMs(state, kickoff.maxMs)).toBe(LIMIT) // the stuck time didn't cost the player
  })
})

describe('phases: correct answers', () => {
  it('plays the gain animation for the new link with the clock frozen at full', () => {
    const state = run(answering(), answer('chase', 4 * SEC))
    expect(state.phase).toBe('gaining')
    expect(state.animation).toMatchObject({ name: 'gain', link: 1 })
    expect(clockRunning(state)).toBe(false)
    expect(clockMs(state, 4 * SEC)).toBe(LIMIT)
    expect(canAnswer(state)).toBe(false)
  })

  it('never times out during the animation, however long the old clock would have run', () => {
    // Answer with 1s left; the animation takes 3s. The old deadline passes mid-animation.
    let state = run(answering(), answer('chase', 1 * SEC + LIMIT - SEC))
    state = run(state, tick(1 * SEC + LIMIT + 2 * SEC))
    expect(state.phase).toBe('gaining')
    expect(state.game.status).toBe('playing')
  })

  it('restarts the clock with full time when the animation finishes', () => {
    let state = run(answering(), answer('chase', 4 * SEC))
    state = done(state, 7 * SEC)
    expect(state.phase).toBe('answering')
    expect(clockMs(state, 7 * SEC)).toBe(LIMIT)
    expect(run(state, tick(7 * SEC + LIMIT - 1)).phase).toBe('answering')
    expect(run(state, tick(7 * SEC + LIMIT)).phase).toBe('tackled')
  })

  it('ignores a second submit while the animation plays (no double links)', () => {
    const state = run(answering(), answer('chase', 4 * SEC), answer('bengals', 4 * SEC + 50), answer('bengals', 4 * SEC + 90))
    expect(state.game.chain).toHaveLength(2)
    expect(state.phase).toBe('gaining')
  })

  it('cannot be skipped (it is short)', () => {
    const state = run(answering(), answer('chase', 4 * SEC), { type: 'skip', now: 4 * SEC + 10 })
    expect(state.phase).toBe('gaining')
  })

  it('finishes on its own after the safety limit', () => {
    const state = run(answering(), answer('chase', 4 * SEC), tick(4 * SEC + gain.maxMs))
    expect(state.phase).toBe('answering')
    expect(clockMs(state, 4 * SEC + gain.maxMs)).toBe(LIMIT)
  })

  it('plays a chain of links, one animation each', () => {
    let state = answering()
    let t = 2 * SEC
    for (const text of ['chase', 'bengals', 'burrow', '9']) {
      state = run(state, answer(text, t))
      expect(state.phase).toBe('gaining')
      state = done(state, t + 800)
      t += 2 * SEC
    }
    expect(state.phase).toBe('answering')
    expect(state.game.chain).toHaveLength(5)
  })
})

describe('phases: animation reports', () => {
  it('ignores a report for the wrong animation id', () => {
    const state = run(answering(), answer('chase', 4 * SEC))
    const stale = run(state, { type: 'animationDone', id: state.animation!.id - 1, now: 5 * SEC })
    expect(stale.phase).toBe('gaining')
    const future = run(state, { type: 'animationDone', id: state.animation!.id + 1, now: 5 * SEC })
    expect(future.phase).toBe('gaining')
  })

  it('ignores a repeated report (e.g. an effect that runs twice)', () => {
    let state = run(answering(), answer('chase', 4 * SEC))
    const id = state.animation!.id
    state = run(state, { type: 'animationDone', id, now: 5 * SEC })
    const deadline = state.game.deadline
    state = run(state, { type: 'animationDone', id, now: 9 * SEC })
    expect(state.phase).toBe('answering')
    expect(state.game.deadline).toBe(deadline) // the clock wasn't restarted again
  })

  it('ignores a late report after the safety limit already moved on', () => {
    let state = run(answering(), answer('chase', 4 * SEC))
    const id = state.animation!.id
    state = run(state, tick(4 * SEC + gain.maxMs), answer('bengals', 9 * SEC))
    expect(state.phase).toBe('gaining')
    state = run(state, { type: 'animationDone', id, now: 9 * SEC + 10 })
    expect(state.phase).toBe('gaining') // still the new animation
    expect(state.game.chain).toHaveLength(3)
  })

  it('gives every animation a new id', () => {
    let state = newPlay(node('college', 'LSU'), 0)
    const ids = [state.animation!.id]
    state = done(state, SEC)
    state = run(state, answer('chase', 2 * SEC))
    ids.push(state.animation!.id)
    state = done(state, 3 * SEC)
    state = run(state, answer('nonsense zzz', 4 * SEC))
    ids.push(state.animation!.id)
    expect(new Set(ids).size).toBe(3)
    expect(ids).toEqual([...ids].sort((a, b) => a - b))
  })
})

describe('phases: picking', () => {
  it('pauses the clock while picking, then plays the gain for the pick', () => {
    const start = done(newPlay(node('team', 'New England Patriots'), 0), 0)
    let state = run(start, answer('brady', 5 * SEC))
    expect(state.phase).toBe('picking')
    expect(clockRunning(state)).toBe(false)
    expect(clockMs(state, 5 * SEC)).toBe(LIMIT - 5 * SEC)
    state = run(state, tick(5 * SEC + 2 * LIMIT))
    expect(state.phase).toBe('picking') // no timeout while choosing
    expect(run(state, answer('chase', 70 * SEC)).phase).toBe('picking') // answers ignored
    state = run(state, { type: 'pick', node: node('player', 'Tom Brady'), now: 70 * SEC })
    expect(state.phase).toBe('gaining')
    state = done(state, 71 * SEC)
    expect(clockMs(state, 71 * SEC)).toBe(LIMIT)
  })

  it('ignores picks outside picking', () => {
    const state = run(answering(), { type: 'pick', node: node('player', "Ja'Marr Chase"), now: 2 * SEC })
    expect(state.phase).toBe('answering')
    expect(state.game.chain).toHaveLength(1)
  })
})

describe('phases: staying in answering', () => {
  it('keeps the clock running through "did you mean" (no free time for typos)', () => {
    const state = run(answering(), answer('ja marr chsae', 4 * SEC))
    expect(state.phase).toBe('answering')
    expect(state.game.suggestions.length).toBeGreaterThan(0)
    expect(state.animation).toBeNull()
    expect(clockMs(state, 4 * SEC)).toBe(LIMIT - 3 * SEC)
  })

  it('ignores an empty submit', () => {
    const state = run(answering(), answer('   ', 4 * SEC))
    expect(state.phase).toBe('answering')
    expect(clockMs(state, 4 * SEC)).toBe(LIMIT - 3 * SEC)
  })
})

describe('phases: game over', () => {
  it('a wrong answer plays the tackle, then the measurement, then results', () => {
    let state = run(answering(), answer('tom brady', 3 * SEC))
    expect(state.phase).toBe('tackled')
    expect(isOver(state)).toBe(true)
    expect(state.game.end?.reason).toBe('no-link')
    expect(clockMs(state, 3 * SEC)).toBe(0)
    state = done(state, 4 * SEC)
    expect(state.phase).toBe('measuring')
    expect(state.animation?.name).toBe('measurement')
    state = done(state, 10 * SEC)
    expect(state.phase).toBe('results')
    expect(state.animation).toBeNull()
  })

  it('a timeout ends the run the same way', () => {
    const state = run(answering(), tick(1 * SEC + LIMIT))
    expect(state.phase).toBe('tackled')
    expect(state.game.end?.reason).toBe('timeout')
  })

  it('a repeat ends the run', () => {
    const state = run(answering(), answer('chase', 2 * SEC))
    const after = run(done(state, 3 * SEC), answer('lsu', 4 * SEC))
    expect(after.phase).toBe('tackled')
    expect(after.game.end?.reason).toBe('repeat')
  })

  it('the tackle cannot be skipped, the measurement can', () => {
    let state = run(answering(), answer('tom brady', 3 * SEC), { type: 'skip', now: 3 * SEC + 10 })
    expect(state.phase).toBe('tackled')
    state = run(done(state, 4 * SEC), { type: 'skip', now: 5 * SEC })
    expect(state.phase).toBe('results')
  })

  it('tackle and measurement also have safety limits', () => {
    let state = run(answering(), answer('tom brady', 3 * SEC))
    state = run(state, tick(3 * SEC + tackle.maxMs))
    expect(state.phase).toBe('measuring')
    state = run(state, tick(3 * SEC + tackle.maxMs + measurement.maxMs))
    expect(state.phase).toBe('results')
  })

  it('ignores answers and picks once the run is over', () => {
    let state = run(answering(), answer('tom brady', 3 * SEC))
    state = run(state, answer('chase', 3 * SEC + 10))
    expect(state.phase).toBe('tackled')
    expect(state.game.chain).toHaveLength(1)
    state = run(done(done(state, 4 * SEC), 5 * SEC), answer('chase', 6 * SEC), tick(99 * SEC), { type: 'skip', now: 99 * SEC })
    expect(state.phase).toBe('results')
    expect(state.game.chain).toHaveLength(1)
  })
})
