// Runs the link validation against the real generated data (public/data/nfl.json).
// These catch data-build regressions as well as logic bugs. Facts here are
// checked against NFL history; if a rebuild breaks one, look at the data first.

import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import type { NflData } from '../src/data/types.ts'
import { buildIndex, findNode, resolveAnswer, type AnswerResult } from '../src/game/answer.ts'
import { dailyStart, DAILY_POOL, resolvePool } from '../src/game/daily.ts'
import { linkedNodes, nodeDetail, nodeKey, nodeLabel, type Kind, type Node } from '../src/game/graph.ts'
import { suggestNames } from '../src/game/suggest.ts'

const DATA_FILE = path.join(import.meta.dirname, '..', 'public', 'data', 'nfl.json')
const hasData = fs.existsSync(DATA_FILE)

describe.skipIf(!hasData)('real data', () => {
  const data: NflData = hasData ? JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')) : null!
  const index = hasData ? buildIndex(data) : null!

  function node(kind: Kind, name: string): Node {
    const n = findNode(index, kind, name)
    if (!n) throw new Error(`no ${kind} named ${name}`)
    return n
  }
  function answer(kind: Kind, name: string, text: string, used: Node[] = []): AnswerResult {
    const current = node(kind, name)
    return resolveAnswer(index, current, text, new Set([current, ...used].map(nodeKey)))
  }
  function label(result: AnswerResult): string {
    if (result.status === 'valid') return nodeLabel(data, result.node)
    if (result.status === 'ambiguous') return result.options.map((n) => nodeLabel(data, n)).sort().join(' | ')
    return `invalid: ${result.reason}`
  }

  it('has the expected size', () => {
    expect(data.players.length).toBeGreaterThan(30_000)
    expect(data.teams.length).toBeGreaterThan(100)
    expect(data.colleges.length).toBeGreaterThan(900)
  })

  it('accepts the CLAUDE.md example: "chase" after LSU', () => {
    expect(label(answer('college', 'LSU', 'chase'))).toBe("Ja'Marr Chase")
  })

  it('links modern stars to teams, colleges and numbers', () => {
    expect(label(answer('player', 'Tom Brady', 'Patriots'))).toBe('New England Patriots')
    expect(label(answer('player', 'Tom Brady', 'Bucs'))).toBe('Tampa Bay Buccaneers')
    expect(label(answer('player', 'Tom Brady', 'Michigan'))).toBe('Michigan')
    expect(label(answer('player', 'Tom Brady', '12'))).toBe('#12')
    expect(label(answer('player', 'Patrick Mahomes', 'Texas Tech'))).toBe('Texas Tech')
    expect(label(answer('player', "Ja'Marr Chase", 'Cincinnati'))).toBe('Cincinnati Bengals')
    expect(label(answer('number', '12', 'Tom Brady'))).toBe('Tom Brady')
  })

  it('includes mid-season trades (weekly rosters)', () => {
    expect(label(answer('player', 'Christian McCaffrey', 'Niners'))).toBe('San Francisco 49ers')
    expect(label(answer('player', 'Davante Adams', 'Jets'))).toBe('New York Jets')
  })

  it('keeps historical team names separate', () => {
    expect(label(answer('player', 'Earl Campbell', 'Oilers'))).toBe('Houston Oilers')
    expect(label(answer('player', 'Earl Campbell', 'Titans'))).toBe('invalid: no-link')
    expect(label(answer('team', 'Decatur Staleys', 'Halas'))).toBe('George Halas')
    expect(label(answer('player', 'Jim Thorpe', 'Oorang Indians'))).toBe('Oorang Indians')
  })

  it('asks to pick when a name really is ambiguous', () => {
    expect(label(answer('team', 'New England Patriots', 'Brady'))).toBe('Kyle Brady | Tom Brady')
    expect(label(answer('player', 'Jim Thorpe', 'Indians'))).toBe('Cleveland Indians | Oorang Indians')
    // Once Tom Brady is used, "Brady" on the Patriots can only be Kyle.
    expect(label(answer('team', 'New England Patriots', 'Brady', [node('player', 'Tom Brady')]))).toBe('Kyle Brady')
  })

  it('accepts full names even when the last name is common', () => {
    expect(label(answer('team', 'Buffalo Bills', 'Josh Allen'))).toBe('Josh Allen')
  })

  it('keeps Tom Mack and Tommy McDonald apart (shared headshot in source)', () => {
    expect(label(answer('player', 'Tom Mack', 'Eagles'))).toBe('invalid: no-link')
    expect(label(answer('player', 'Tommy McDonald', 'Eagles'))).toBe('Philadelphia Eagles')
  })

  it('rejects links that skip the player', () => {
    expect(label(answer('team', 'Pittsburgh Steelers', 'Pitt'))).toBe('invalid: wrong-kind')
    expect(label(answer('college', 'LSU', 'Bengals'))).toBe('invalid: wrong-kind')
  })

  it('has consistent forward and reverse indexes', () => {
    data.playerTeams.forEach((teams, p) => {
      for (const t of teams) expect(data.teamPlayers[t]).toContain(p)
    })
    data.playerColleges.forEach((colleges, p) => {
      for (const c of colleges) expect(data.collegePlayers[c]).toContain(p)
    })
    data.playerNumbers.forEach((numbers, p) => {
      for (const n of numbers) expect(data.numberPlayers[n]).toContain(p)
    })
  })

  it('suggests the right name for common typos', () => {
    const players = (text: string) => suggestNames(index.suggestions, ['player'], text)
    const others = (text: string) => suggestNames(index.suggestions, ['team', 'college', 'number'], text)
    expect(players('aron rodgers')).toEqual(['Aaron Rodgers'])
    expect(players('jamar chase')).toEqual(["Ja'Marr Chase"])
    expect(players('patrick mahommes')).toEqual(['Patrick Mahomes'])
    expect(players('travis kelsey')).toEqual(['Travis Kelce'])
    expect(players('brett farve')).toEqual(['Brett Favre'])
    expect(players('odell beckam')).toEqual(['Odell Beckham Jr.'])
    expect(others('pakers')).toEqual(['Packers'])
    expect(others('michgan')).toEqual(['Michigan'])
  })

  it('suggests quickly', () => {
    const start = performance.now()
    for (let i = 0; i < 10; i++) suggestNames(index.suggestions, ['player'], 'patrick mahommes')
    expect((performance.now() - start) / 10).toBeLessThan(100)
  })

  it('validates answers quickly', () => {
    const current = node('team', 'Buffalo Bills')
    const start = performance.now()
    for (let i = 0; i < 1000; i++) resolveAnswer(index, current, 'Allen', new Set())
    expect(performance.now() - start).toBeLessThan(500)
  })

  describe('daily chain', () => {
    it('finds every pool entry in the data', () => {
      const missing = DAILY_POOL.filter(([kind, name]) =>
        kind === 'player' ? !data.players.some((p) => p.name === name) : !findNode(index, kind, name),
      )
      expect(missing).toEqual([])
      expect(resolvePool(index)).toHaveLength(DAILY_POOL.length)
    })

    it('picks the famous player when a name is shared', () => {
      const pool = resolvePool(index)
      const detail = (name: string) =>
        nodeDetail(data, pool.find((n) => n.kind === 'player' && data.players[n.id].name === name)!)
      expect(detail('Steve Smith')).toBe('WR · 2001–2016')
      expect(detail('Steve Young')).toMatch(/^QB/)
      expect(detail('Jim Kelly')).toMatch(/^QB/)
      expect(detail('Cam Newton')).toMatch(/^QB/)
      expect(detail('Justin Jefferson')).toMatch(/^WR/)
      expect(detail('Lamar Jackson')).toMatch(/^QB/)
      expect(detail('Reggie White')).toMatch(/^DL/)
    })

    it('gives every start plenty of answers', () => {
      for (const start of resolvePool(index)) {
        expect(linkedNodes(data, start, new Set([nodeKey(start)])).length, nodeLabel(data, start)).toBeGreaterThanOrEqual(3)
      }
    })

    // The schedule is fixed: everyone, everywhere, gets these. Adding or removing
    // pool entries reshuffles every day, so this test fails on purpose then.
    it('keeps the published schedule', () => {
      const firstWeek = [1, 2, 3, 4, 5, 6, 7].map((d) => nodeLabel(data, dailyStart(index, d)))
      expect(firstWeek).toEqual(['Dan Marino', 'Philadelphia Eagles', '#21', 'Pittsburgh Steelers', 'Warren Sapp', 'Alabama', 'Maryland'])
    })
  })
})
