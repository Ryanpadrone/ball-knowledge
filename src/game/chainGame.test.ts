import { describe, expect, it } from 'vitest'
import { buildIndex, findNode } from './answer.ts'
import { currentNode, gameStep, LINK_SECONDS, newGame, score, timeLeft, type GameAction, type GameState } from './chainGame.ts'
import { possibleAnswers, nodeDetail, nodeKey, type Kind, type Node } from './graph.ts'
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
const step = (state: GameState, action: GameAction) => gameStep(index, state, action)
const node = (kind: Kind, name: string): Node => findNode(index, kind, name)!
const SEC = 1000
const LIMIT = LINK_SECONDS * SEC

/** Play a list of answers, one second apart, starting at t=0. */
function play(start: Node, answers: string[]): GameState {
  let state = newGame(start, 0)
  answers.forEach((text, i) => {
    state = step(state, { type: 'answer', text, now: (i + 1) * SEC })
  })
  return state
}

describe('chain game', () => {
  it('starts with the starting link, score 0 and full time', () => {
    const state = newGame(node('college', 'LSU'), 0)
    expect(state.status).toBe('playing')
    expect(state.chain).toEqual([node('college', 'LSU')])
    expect(score(state)).toBe(0)
    expect(timeLeft(state, 0)).toBe(LIMIT)
  })

  it('builds a chain from valid answers and scores each link', () => {
    const state = play(node('college', 'LSU'), ['Chase', 'Bengals', 'Burrow', '9'])
    expect(state.status).toBe('playing')
    expect(state.chain.map((n) => n.kind)).toEqual(['college', 'player', 'team', 'player', 'number'])
    expect(currentNode(state)).toEqual({ kind: 'number', id: 9 })
    expect(score(state)).toBe(4)
  })

  it('resets the clock after every valid link', () => {
    let state = newGame(node('college', 'LSU'), 0)
    state = step(state, { type: 'answer', text: 'Chase', now: 15 * SEC })
    expect(timeLeft(state, 15 * SEC)).toBe(LIMIT)
    expect(timeLeft(state, 25 * SEC)).toBe(10 * SEC)
  })

  it('ends on a wrong answer and remembers why', () => {
    const state = play(node('college', 'LSU'), ['Chase', 'Patriots'])
    expect(state.status).toBe('over')
    expect(state.end?.reason).toBe('no-link')
    expect(state.end?.input).toBe('Patriots')
    expect(score(state)).toBe(1)
  })

  it('ends on an unknown name with nothing close to it', () => {
    const state = play(node('college', 'LSU'), ['Zzyzx'])
    expect(state.end?.reason).toBe('unknown')
  })

  describe('did you mean', () => {
    it('keeps playing and suggests a name for a typo', () => {
      const state = play(node('college', 'LSU'), ['jamar chase'])
      expect(state.status).toBe('playing')
      expect(state.suggestions).toEqual(["Ja'Marr Chase"])
      expect(state.suggestedFor).toBe('jamar chase')
      expect(score(state)).toBe(0)
    })

    it('does not pause the clock', () => {
      const state = step(newGame(node('college', 'LSU'), 0), { type: 'answer', text: 'jamar chase', now: 5 * SEC })
      expect(timeLeft(state, 5 * SEC)).toBe(15 * SEC)
      expect(step(state, { type: 'tick', now: LIMIT }).end?.reason).toBe('timeout')
    })

    it('accepts the suggestion when submitted, and clears it', () => {
      const state = play(node('college', 'LSU'), ['jamar chase', "Ja'Marr Chase"])
      expect(currentNode(state)).toEqual(node('player', "Ja'Marr Chase"))
      expect(state.suggestions).toEqual([])
    })

    it('still checks the link: a suggested name that is not linked ends the run', () => {
      // Tom Brady is a real player, so he is suggested, but he didn't go to LSU.
      const state = play(node('college', 'LSU'), ['tom bradey', 'Tom Brady'])
      expect(state.end?.reason).toBe('no-link')
    })

    it('clears suggestions on the next answer', () => {
      const state = play(node('college', 'LSU'), ['jamar chase', 'Chase'])
      expect(state.suggestions).toEqual([])
      expect(score(state)).toBe(1)
    })

    it('lets the player keep retyping while time remains', () => {
      const state = play(node('college', 'LSU'), ['jamar chase', 'jamarr chace', 'Chase'])
      expect(score(state)).toBe(1)
    })
  })

  it('ends on a link of the wrong kind', () => {
    const state = play(node('college', 'LSU'), ['Bengals'])
    expect(state.end?.reason).toBe('wrong-kind')
  })

  it('ends on a repeat', () => {
    const state = play(node('college', 'LSU'), ['Chase', 'LSU'])
    expect(state.end?.reason).toBe('repeat')
    expect(state.end?.matches).toEqual([node('college', 'LSU')])
  })

  it('ignores empty submissions', () => {
    const before = newGame(node('college', 'LSU'), 0)
    const after = step(before, { type: 'answer', text: '   ', now: SEC })
    expect(after).toBe(before)
  })

  it('ends when time runs out', () => {
    let state = newGame(node('college', 'LSU'), 0)
    state = step(state, { type: 'tick', now: LIMIT - 1 })
    expect(state.status).toBe('playing')
    state = step(state, { type: 'tick', now: LIMIT })
    expect(state.status).toBe('over')
    expect(state.end?.reason).toBe('timeout')
    expect(timeLeft(state, LIMIT)).toBe(0)
  })

  it('rejects an answer that arrives after the deadline, even before a tick', () => {
    const state = step(newGame(node('college', 'LSU'), 0), { type: 'answer', text: 'Chase', now: LIMIT + 1 })
    expect(state.end?.reason).toBe('timeout')
  })

  describe('ambiguous answers', () => {
    const pats = node('team', 'New England Patriots')
    const tom = node('player', 'Tom Brady')
    const kyle = node('player', 'Kyle Brady')

    it('asks to pick and pauses the clock', () => {
      const state = step(newGame(pats, 0), { type: 'answer', text: 'Brady', now: 5 * SEC })
      expect(state.status).toBe('picking')
      expect(state.options.map(nodeKey).sort()).toEqual([tom, kyle].map(nodeKey).sort())
      // Paused at 15s left, no matter how long the player takes to pick.
      expect(timeLeft(state, 5 * SEC)).toBe(15 * SEC)
      expect(timeLeft(state, 60 * SEC)).toBe(15 * SEC)
      expect(step(state, { type: 'tick', now: 60 * SEC }).status).toBe('picking')
    })

    it('adds the picked option and gives fresh time', () => {
      let state = step(newGame(pats, 0), { type: 'answer', text: 'Brady', now: 5 * SEC })
      state = step(state, { type: 'pick', node: kyle, now: 30 * SEC })
      expect(state.status).toBe('playing')
      expect(currentNode(state)).toEqual(kyle)
      expect(timeLeft(state, 30 * SEC)).toBe(LIMIT)
    })

    it('ignores a pick that was not offered, and typing while picking', () => {
      const picking = step(newGame(pats, 0), { type: 'answer', text: 'Brady', now: SEC })
      expect(step(picking, { type: 'pick', node: node('player', 'Joe Burrow'), now: 2 * SEC })).toBe(picking)
      expect(step(picking, { type: 'answer', text: 'Tom Brady', now: 2 * SEC })).toBe(picking)
    })
  })

  it('ignores everything once the game is over', () => {
    const over = play(node('college', 'LSU'), ['Zzyzx'])
    expect(step(over, { type: 'answer', text: 'Chase', now: 3 * SEC })).toBe(over)
    expect(step(over, { type: 'tick', now: 99 * SEC })).toBe(over)
  })
})

describe('game-over helpers', () => {
  it('suggests unused answers that would have worked', () => {
    const lsu = node('college', 'LSU')
    const used = new Set([nodeKey(lsu), nodeKey(node('player', "Ja'Marr Chase"))])
    expect(possibleAnswers(data, lsu, used)).toEqual([node('player', 'Joe Burrow')])
    expect(possibleAnswers(data, node('player', 'Tom Brady'), new Set(), 10)).toHaveLength(4) // 2 teams, 1 college, 1 number
  })

  it('describes options so same-named players can be told apart', () => {
    expect(nodeDetail(data, node('player', 'Kyle Brady'))).toBe('QB · 2000–2020')
    expect(nodeDetail(data, node('college', 'LSU'))).toBe('College')
    expect(nodeDetail(data, { kind: 'number', id: 12 })).toBe('Jersey number')
  })
})
