import { describe, expect, it } from 'vitest'
import { buildIndex, findNode, parseNumber, resolveAnswer, type AnswerResult } from './answer.ts'
import { isLinked, nextKinds, nodeKey, nodeLabel, type Kind, type Node } from './graph.ts'
import { makeData } from './testData.ts'

const data = makeData({
  teams: [
    'Cincinnati Bengals',
    'New England Patriots',
    'Tampa Bay Buccaneers',
    'Buffalo Bills',
    'Los Angeles Chargers',
    'Houston Oilers',
    'Tennessee Titans',
    'Arizona Cardinals',
    'Chicago Cardinals',
    'St. Louis Cardinals',
    'New York Giants',
    'Green Bay Packers',
    'New York Jets',
    { name: 'Phil-Pitt Combine', nickname: null, aliases: ['Steagles'] },
  ],
  colleges: [
    { name: 'LSU', aliases: ['Louisiana State'] },
    'Michigan',
    'Wyoming',
    'Cincinnati',
    'Texas',
    'Georgia',
    'Fresno State',
    'Penn',
  ],
  players: [
    { name: "Ja'Marr Chase", teams: ['Cincinnati Bengals'], colleges: ['LSU'], numbers: [1] },
    { name: 'Tom Brady', teams: ['New England Patriots', 'Tampa Bay Buccaneers'], colleges: ['Michigan'], numbers: [12] },
    { name: 'Kyle Brady', teams: ['New England Patriots'], colleges: ['Penn'], numbers: [88] },
    { name: 'Josh Allen', teams: ['Buffalo Bills'], colleges: ['Wyoming'], numbers: [17] },
    { name: 'Keenan Allen', teams: ['Los Angeles Chargers'], numbers: [13] },
    { name: 'Allen Robinson', teams: ['Buffalo Bills'], numbers: [15] },
    { name: 'Earl Campbell', teams: ['Houston Oilers'], colleges: ['Texas'], numbers: [34] },
    { name: 'Joe Burrow', teams: ['Cincinnati Bengals'], colleges: ['LSU'], numbers: [9] },
    { name: 'Travis Kelce', teams: ['Cincinnati Bengals'], colleges: ['Cincinnati'], numbers: [87] },
    { name: 'Odell Beckham Jr.', teams: ['New York Giants'], colleges: ['LSU'], numbers: [13] },
    { name: 'Amon-Ra St. Brown', teams: ['Green Bay Packers'], numbers: [14] },
    { name: 'Morris Lewis', aliases: ['Mo Lewis'], teams: ['New York Jets'], colleges: ['Georgia'], numbers: [57] },
    { name: 'Larry Fitzgerald', teams: ['Arizona Cardinals'], numbers: [11] },
    { name: 'Ollie Matson', teams: ['Chicago Cardinals', 'St. Louis Cardinals'], numbers: [33] },
    { name: 'Mike Williams', teams: ['Los Angeles Chargers', 'New York Jets'], numbers: [81] },
    { name: 'Mike Williams', teams: ['New York Jets'], numbers: [17] },
    { name: 'Tomás Lavín', teams: ['Tennessee Titans'], numbers: [0] },
    { name: 'Al Wistert', teams: ['Phil-Pitt Combine'] },
    { name: 'Davante Adams', teams: ['Green Bay Packers', 'New York Jets'], colleges: ['Fresno State'], numbers: [17] },
  ],
})
const index = buildIndex(data)

function node(kind: Kind, name: string): Node {
  const n = findNode(index, kind, name)
  if (!n) throw new Error(`no ${kind} named ${name}`)
  return n
}
/** The nth player with this exact name (for duplicate names). */
function playerNamed(name: string, nth = 0): Node {
  const ids = data.players.flatMap((p, i) => (p.name === name ? [i] : []))
  return { kind: 'player', id: ids[nth] }
}

/** Resolve text after `current`, with `current` (plus any extras) already used. */
function answer(current: Node, text: string, alsoUsed: Node[] = []): AnswerResult {
  return resolveAnswer(index, current, text, new Set([current, ...alsoUsed].map(nodeKey)))
}
function expectValid(result: AnswerResult, expected: Node) {
  expect(result).toEqual({ status: 'valid', node: expected })
}
function expectInvalid(result: AnswerResult, reason: string) {
  expect(result.status).toBe('invalid')
  if (result.status === 'invalid') expect(result.reason).toBe(reason)
}
function expectAmbiguous(result: AnswerResult, expected: Node[]) {
  expect(result.status).toBe('ambiguous')
  if (result.status === 'ambiguous') {
    expect([...result.options].sort((a, b) => a.id - b.id)).toEqual([...expected].sort((a, b) => a.id - b.id))
  }
}

describe('graph', () => {
  it('lets only players link to teams, colleges and numbers', () => {
    expect(nextKinds('player')).toEqual(['team', 'college', 'number'])
    expect(nextKinds('team')).toEqual(['player'])
    expect(nextKinds('college')).toEqual(['player'])
    expect(nextKinds('number')).toEqual(['player'])
  })

  it('checks links in both directions', () => {
    const chase = node('player', "Ja'Marr Chase")
    const bengals = node('team', 'Cincinnati Bengals')
    expect(isLinked(data, chase, bengals)).toBe(true)
    expect(isLinked(data, bengals, chase)).toBe(true)
    expect(isLinked(data, chase, node('college', 'LSU'))).toBe(true)
    expect(isLinked(data, chase, { kind: 'number', id: 1 })).toBe(true)
    expect(isLinked(data, chase, { kind: 'number', id: 2 })).toBe(false)
    expect(isLinked(data, chase, node('team', 'Buffalo Bills'))).toBe(false)
  })

  it('never links two non-players or two players directly', () => {
    expect(isLinked(data, node('team', 'Cincinnati Bengals'), node('college', 'LSU'))).toBe(false)
    expect(isLinked(data, node('team', 'Cincinnati Bengals'), { kind: 'number', id: 1 })).toBe(false)
    expect(isLinked(data, node('player', "Ja'Marr Chase"), node('player', 'Joe Burrow'))).toBe(false)
  })

  it('labels nodes', () => {
    expect(nodeLabel(data, node('team', 'Houston Oilers'))).toBe('Houston Oilers')
    expect(nodeLabel(data, { kind: 'number', id: 12 })).toBe('#12')
  })
})

describe('player → team / college / number', () => {
  const brady = node('player', 'Tom Brady')

  it('accepts a team by full name, nickname or city', () => {
    const pats = node('team', 'New England Patriots')
    expectValid(answer(brady, 'New England Patriots'), pats)
    expectValid(answer(brady, 'Patriots'), pats)
    expectValid(answer(brady, 'new england'), pats)
    expectValid(answer(brady, 'Buccaneers'), node('team', 'Tampa Bay Buccaneers'))
    expectValid(answer(brady, 'tampa bay'), node('team', 'Tampa Bay Buccaneers'))
  })

  it('accepts a college by name or alias', () => {
    expectValid(answer(brady, 'Michigan'), node('college', 'Michigan'))
    const chase = node('player', "Ja'Marr Chase")
    expectValid(answer(chase, 'LSU'), node('college', 'LSU'))
    expectValid(answer(chase, 'Louisiana State'), node('college', 'LSU'))
  })

  it('accepts a jersey number in several formats', () => {
    for (const text of ['12', '#12', 'No. 12', 'number 12', ' 12 ']) {
      expectValid(answer(brady, text), { kind: 'number', id: 12 })
    }
  })

  it('accepts number 0 when the player wore it', () => {
    expectValid(answer(node('player', 'Tomás Lavín'), '0'), { kind: 'number', id: 0 })
  })

  it('rejects teams, colleges and numbers the player has no link to', () => {
    expectInvalid(answer(brady, 'Bills'), 'no-link')
    expectInvalid(answer(brady, 'LSU'), 'no-link')
    expectInvalid(answer(brady, '13'), 'no-link')
  })

  it('rejects another player after a player', () => {
    expectInvalid(answer(brady, 'Josh Allen'), 'wrong-kind')
  })

  it('uses historical team names: Oilers are not Titans', () => {
    const campbell = node('player', 'Earl Campbell')
    expectValid(answer(campbell, 'Oilers'), node('team', 'Houston Oilers'))
    expectValid(answer(campbell, 'Houston Oilers'), node('team', 'Houston Oilers'))
    expectInvalid(answer(campbell, 'Titans'), 'no-link')
  })

  it('accepts team aliases', () => {
    expectValid(answer(node('player', 'Al Wistert'), 'Steagles'), node('team', 'Phil-Pitt Combine'))
  })

  it('resolves a shared nickname to the one team the player was on', () => {
    expectValid(answer(node('player', 'Larry Fitzgerald'), 'Cardinals'), node('team', 'Arizona Cardinals'))
  })

  it('asks to pick when a shared nickname fits several of the player’s teams', () => {
    expectAmbiguous(answer(node('player', 'Ollie Matson'), 'Cardinals'), [
      node('team', 'Chicago Cardinals'),
      node('team', 'St. Louis Cardinals'),
    ])
  })

  it('resolves a word that is both a city and a college by what is linked', () => {
    // Chase played for the Bengals but went to LSU, so "Cincinnati" = Bengals.
    expectValid(answer(node('player', "Ja'Marr Chase"), 'Cincinnati'), node('team', 'Cincinnati Bengals'))
    // Kelce is linked to both the Bengals (in this test data) and Cincinnati: ask.
    expectAmbiguous(answer(node('player', 'Travis Kelce'), 'Cincinnati'), [
      node('team', 'Cincinnati Bengals'),
      node('college', 'Cincinnati'),
    ])
  })
})

describe('team / college / number → player', () => {
  it('accepts a full name', () => {
    expectValid(answer(node('team', 'Cincinnati Bengals'), "Ja'Marr Chase"), node('player', "Ja'Marr Chase"))
    expectValid(answer(node('college', 'Michigan'), 'Tom Brady'), node('player', 'Tom Brady'))
    expectValid(answer({ kind: 'number', id: 12 }, 'Tom Brady'), node('player', 'Tom Brady'))
  })

  it('accepts a last name when only one linked player has it (CLAUDE.md example)', () => {
    expectValid(answer(node('college', 'LSU'), 'chase'), node('player', "Ja'Marr Chase"))
    expectValid(answer(node('team', 'Buffalo Bills'), 'Allen'), node('player', 'Josh Allen'))
    expectValid(answer({ kind: 'number', id: 13 }, 'Allen'), node('player', 'Keenan Allen'))
  })

  it('asks to pick when a last name fits several linked players', () => {
    expectAmbiguous(answer(node('team', 'New England Patriots'), 'Brady'), [
      node('player', 'Tom Brady'),
      node('player', 'Kyle Brady'),
    ])
  })

  it('prefers a full-name match over last-name matches', () => {
    // On the Bills, "Allen" is Josh Allen's last name and Allen Robinson's first name;
    // the full name "Josh Allen" is unambiguous.
    expectValid(answer(node('team', 'Buffalo Bills'), 'Josh Allen'), node('player', 'Josh Allen'))
  })

  it('asks to pick between two players with the same full name', () => {
    expectAmbiguous(answer(node('team', 'New York Jets'), 'Mike Williams'), [
      playerNamed('Mike Williams', 0),
      playerNamed('Mike Williams', 1),
    ])
  })

  it('uses the link to tell same-named players apart', () => {
    expectValid(answer(node('team', 'Los Angeles Chargers'), 'Mike Williams'), playerNamed('Mike Williams', 0))
    expectValid(answer({ kind: 'number', id: 17 }, 'Mike Williams'), playerNamed('Mike Williams', 1))
  })

  it('rejects a real player who has no link', () => {
    expectInvalid(answer(node('team', 'Buffalo Bills'), 'Tom Brady'), 'no-link')
    expectInvalid(answer(node('college', 'LSU'), 'Brady'), 'no-link')
  })

  it('rejects a team, college or number after a team (must go through a player)', () => {
    const bengals = node('team', 'Cincinnati Bengals')
    expectInvalid(answer(bengals, 'LSU'), 'wrong-kind')
    expectInvalid(answer(bengals, '9'), 'wrong-kind')
    expectInvalid(answer(bengals, 'Bills'), 'wrong-kind')
    expectInvalid(answer(node('college', 'LSU'), 'Bengals'), 'wrong-kind')
    expectInvalid(answer({ kind: 'number', id: 9 }, '10'), 'wrong-kind')
  })
})

describe('forgiving name matching', () => {
  const lsu = node('college', 'LSU')
  const chase = node('player', "Ja'Marr Chase")

  it('ignores case, punctuation and spacing', () => {
    for (const text of ["JA'MARR CHASE", 'jamarr chase', 'Ja Marr Chase', 'ja’marr chase', '  jamarr   chase ']) {
      expectValid(answer(lsu, text), chase)
    }
  })

  it('ignores accents in both directions', () => {
    const titans = node('team', 'Tennessee Titans')
    const lavin = node('player', 'Tomás Lavín')
    expectValid(answer(titans, 'Tomas Lavin'), lavin)
    expectValid(answer(titans, 'Tomás Lavín'), lavin)
    expectValid(answer(titans, 'lavín'), lavin)
  })

  it('makes Jr./Sr./III optional', () => {
    const giants = node('team', 'New York Giants')
    const obj = node('player', 'Odell Beckham Jr.')
    expectValid(answer(giants, 'Odell Beckham'), obj)
    expectValid(answer(giants, 'Odell Beckham Jr'), obj)
    expectValid(answer(giants, 'Beckham'), obj)
    expectValid(answer(giants, 'Beckham Jr.'), obj)
  })

  it('handles multi-word and hyphenated last names', () => {
    const packers = node('team', 'Green Bay Packers')
    const arsb = node('player', 'Amon-Ra St. Brown')
    expectValid(answer(packers, 'St. Brown'), arsb)
    expectValid(answer(packers, 'st brown'), arsb)
    expectValid(answer(packers, 'Amon Ra St Brown'), arsb)
    expectValid(answer(packers, 'Brown'), arsb)
  })

  it('accepts alternate names', () => {
    expectValid(answer(node('team', 'New York Jets'), 'Mo Lewis'), node('player', 'Morris Lewis'))
    expectValid(answer(node('player', 'Morris Lewis'), 'Georgia'), node('college', 'Georgia'))
  })

  it('does not accept a first name alone or a partial name', () => {
    expectInvalid(answer(lsu, 'Jamarr'), 'unknown')
    expectInvalid(answer(lsu, 'Cha'), 'unknown')
  })

  it('rejects empty and nonsense input', () => {
    expectInvalid(answer(lsu, ''), 'empty')
    expectInvalid(answer(lsu, '   '), 'empty')
    expectInvalid(answer(lsu, "?!'"), 'empty')
    expectInvalid(answer(lsu, 'Zzyzx Qwerty'), 'unknown')
    expectInvalid(answer(node('player', 'Tom Brady'), '123'), 'unknown')
  })
})

describe('no repeats', () => {
  it('rejects a player already in the chain', () => {
    const chase = node('player', "Ja'Marr Chase")
    expectInvalid(answer(node('team', 'Cincinnati Bengals'), 'Chase', [node('college', 'LSU'), chase]), 'repeat')
  })

  it('rejects a team, college or number already in the chain', () => {
    const brady = node('player', 'Tom Brady')
    expectInvalid(answer(brady, 'Patriots', [node('team', 'New England Patriots')]), 'repeat')
    expectInvalid(answer(brady, 'Michigan', [node('college', 'Michigan')]), 'repeat')
    expectInvalid(answer(brady, '12', [{ kind: 'number', id: 12 }]), 'repeat')
  })

  it('rejects the starting link itself', () => {
    // Chain: LSU → Chase → (back to) LSU
    expectInvalid(answer(node('player', "Ja'Marr Chase"), 'LSU', [node('college', 'LSU')]), 'repeat')
  })

  it('skips used options when a name is ambiguous', () => {
    // Both Bradys were Patriots; Tom is already used, so "Brady" means Kyle.
    const pats = node('team', 'New England Patriots')
    expectValid(answer(pats, 'Brady', [node('player', 'Tom Brady')]), node('player', 'Kyle Brady'))
  })

  it('treats a number as one link no matter who wore it', () => {
    // Josh Allen wore 17; Davante Adams also wore 17. Once 17 is used it's used.
    const adams = node('player', 'Davante Adams')
    expectInvalid(answer(adams, '17', [{ kind: 'number', id: 17 }]), 'repeat')
  })
})

describe('parseNumber', () => {
  it('reads 0–99 with optional #, No. or "number"', () => {
    expect(parseNumber('0')).toBe(0)
    expect(parseNumber('7')).toBe(7)
    expect(parseNumber('07')).toBe(7)
    expect(parseNumber('#99')).toBe(99)
    expect(parseNumber('No. 1')).toBe(1)
    expect(parseNumber('number 23')).toBe(23)
  })

  it('rejects everything else', () => {
    expect(parseNumber('100')).toBeNull()
    expect(parseNumber('-1')).toBeNull()
    expect(parseNumber('twelve')).toBeNull()
    expect(parseNumber('12a')).toBeNull()
    expect(parseNumber('')).toBeNull()
  })
})
