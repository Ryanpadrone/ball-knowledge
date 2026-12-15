import { describe, expect, it } from 'vitest'
import { buildSuggestionIndex, maxTypos, suggestNames, typoDistance } from './suggest.ts'
import { makeData } from './testData.ts'

const data = makeData({
  teams: ['Green Bay Packers', 'Dallas Cowboys', 'Houston Oilers'],
  colleges: [{ name: 'LSU', aliases: ['Louisiana State'] }, 'Michigan', 'Alabama'],
  players: [
    { name: 'Aaron Rodgers', teams: ['Green Bay Packers'] },
    { name: 'Aaron Rogers', teams: ['Dallas Cowboys'] },
    { name: "Ja'Marr Chase", colleges: ['LSU'] },
    { name: 'Odell Beckham Jr.', colleges: ['LSU'] },
    { name: 'Tom Brady', colleges: ['Michigan'] },
    { name: 'Tim Brady', colleges: ['Michigan'] },
    { name: 'Jim Brady', colleges: ['Michigan'] },
  ],
})
const index = buildSuggestionIndex(data)
const players = (text: string) => suggestNames(index, ['player'], text)
const teamsColleges = (text: string) => suggestNames(index, ['team', 'college', 'number'], text)

describe('typoDistance', () => {
  it('counts a missing, extra, wrong or swapped letter as one typo', () => {
    expect(typoDistance('aronrodgers', 'aaronrodgers', 3)).toBe(1) // missing
    expect(typoDistance('aaaronrodgers', 'aaronrodgers', 3)).toBe(1) // extra
    expect(typoDistance('aaronrodgerz', 'aaronrodgers', 3)).toBe(1) // wrong
    expect(typoDistance('jerryrcie', 'jerryrice', 3)).toBe(1) // swapped
    expect(typoDistance('abc', 'abc', 3)).toBe(0)
    expect(typoDistance('', 'abc', 3)).toBe(3)
  })

  it('stops early once over the limit', () => {
    expect(typoDistance('aaaaaaaa', 'zzzzzzzz', 2)).toBe(3)
    expect(typoDistance('short', 'muchlongername', 2)).toBe(3)
  })
})

describe('maxTypos', () => {
  it('allows more typos in longer names, none in very short ones', () => {
    expect(maxTypos(3)).toBe(0)
    expect(maxTypos(5)).toBe(1)
    expect(maxTypos(9)).toBe(2)
    expect(maxTypos(12)).toBe(3)
  })
})

describe('suggestNames', () => {
  it('suggests the closest player for a misspelled full name', () => {
    expect(players('aron rodgers')).toContain('Aaron Rodgers')
    expect(players('jamar chase')).toEqual(["Ja'Marr Chase"])
  })

  it('only returns the closest matches', () => {
    // "aaron rodgerss" is 1 typo from Aaron Rodgers, 2 from Aaron Rogers.
    expect(players('aaron rodgerss')).toEqual(['Aaron Rodgers'])
  })

  it('returns several names when they are equally close', () => {
    // "tam brady" is one letter off Tom, Tim and Jim... Jim is two off.
    expect(players('tam brady').sort()).toEqual(['Tim Brady', 'Tom Brady'])
  })

  it('suggests last names on their own', () => {
    expect(players('chace')).toEqual(['Chase'])
  })

  it('shows the full name even when the typo skipped the suffix', () => {
    expect(players('odell beckam')).toEqual(['Odell Beckham Jr.'])
  })

  it('suggests teams by nickname or full name, and colleges by name or alias', () => {
    expect(teamsColleges('pakers')).toEqual(['Packers'])
    expect(teamsColleges('houston oillers')).toEqual(['Houston Oilers'])
    expect(teamsColleges('michgan')).toEqual(['Michigan'])
    expect(teamsColleges('louisianna state')).toEqual(['Louisiana State'])
  })

  it('only suggests kinds that can come next', () => {
    expect(players('michgan')).toEqual([])
    expect(teamsColleges('aron rodgers')).toEqual([])
  })

  it('suggests nothing for gibberish, very short input or exact names', () => {
    expect(players('zzzzzzzz')).toEqual([])
    expect(players('rdg')).toEqual([])
    expect(players('Aaron Rodgers')).toEqual([])
  })
})
