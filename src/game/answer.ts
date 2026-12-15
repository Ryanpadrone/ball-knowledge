import type { NflData } from '../data/types.ts'
import { normalizeName } from '../data/normalize.ts'
import { isLinked, nextKinds, nodeKey, type Kind, type Node } from './graph.ts'
import { buildSuggestionIndex, type SuggestionIndex } from './suggest.ts'

// Turns typed text into a chain link, following the rules in CLAUDE.md:
// forgiving name matching, last names only when unambiguous within the
// current link, ask the player to pick when it's still ambiguous, no repeats.

const SUFFIXES = new Set(['jr', 'sr', 'ii', 'iii', 'iv', 'v'])

/** Lookup tables built once from the data. Keys are normalized with spaces removed. */
export interface GameIndex {
  data: NflData
  playersByFullName: Map<string, number[]>
  playersByLastName: Map<string, number[]>
  teamsByName: Map<string, number[]>
  collegesByName: Map<string, number[]>
  /** Names to suggest for typos ("did you mean …?"). */
  suggestions: SuggestionIndex
}

export type InvalidReason =
  | 'empty' // nothing typed
  | 'unknown' // doesn't match any player, team, college or number
  | 'wrong-kind' // matches something, but not a kind that can follow (e.g. team → college)
  | 'no-link' // right kind, but not connected to the current link
  | 'repeat' // already used in this chain

export type AnswerResult =
  | { status: 'valid'; node: Node }
  | { status: 'ambiguous'; options: Node[] }
  | { status: 'invalid'; reason: InvalidReason; matches: Node[] }

/** Normalized, spaces removed: "Ja'Marr Chase" and "Ja Marr Chase" → "jamarrchase". */
function compact(text: string): string {
  return normalizeName(text).replace(/ /g, '')
}

/** Name words without generational suffixes: "Odell Beckham Jr." → ["odell", "beckham"]. */
function nameWords(text: string): string[] {
  const words = normalizeName(text).split(' ').filter(Boolean)
  while (words.length > 1 && SUFFIXES.has(words[words.length - 1])) words.pop()
  return words
}

function add(map: Map<string, number[]>, key: string, id: number) {
  if (!key) return
  const list = map.get(key)
  if (!list) map.set(key, [id])
  else if (!list.includes(id)) list.push(id)
}

export function buildIndex(data: NflData): GameIndex {
  const index: GameIndex = {
    data,
    playersByFullName: new Map(),
    playersByLastName: new Map(),
    teamsByName: new Map(),
    collegesByName: new Map(),
    suggestions: buildSuggestionIndex(data),
  }

  data.players.forEach((player, id) => {
    for (const name of [player.name, ...player.aliases]) {
      const words = nameWords(name)
      add(index.playersByFullName, compact(name), id)
      add(index.playersByFullName, words.join(''), id)
      // Every ending that leaves out the first name counts as a last name:
      // "Amon-Ra St. Brown" → "rastbrown", "stbrown", "brown".
      for (let i = 1; i < words.length; i++) add(index.playersByLastName, words.slice(i).join(''), id)
    }
  })

  data.teams.forEach((team, id) => {
    add(index.teamsByName, compact(team.name), id)
    for (const alias of team.aliases) add(index.teamsByName, compact(alias), id)
    if (team.nickname) {
      add(index.teamsByName, compact(team.nickname), id)
      // City: the name without the nickname ("Green Bay" from "Green Bay Packers").
      if (team.name.endsWith(' ' + team.nickname)) {
        add(index.teamsByName, compact(team.name.slice(0, -team.nickname.length - 1)), id)
      }
    }
  })

  data.colleges.forEach((college, id) => {
    add(index.collegesByName, compact(college.name), id)
    for (const alias of college.aliases) add(index.collegesByName, compact(alias), id)
  })

  return index
}

/** "12", "#12", "No. 12", "number 12" → 12. Returns null otherwise. */
export function parseNumber(text: string): number | null {
  const m = text.trim().match(/^(?:#|no\.?|number)?\s*(\d{1,2})$/i)
  return m ? Number(m[1]) : null
}

/**
 * Everything the text could mean, split into exact matches (full names,
 * team/college names, numbers) and weaker last-name-only matches.
 */
function findMatches(index: GameIndex, text: string): { exact: Node[]; lastName: Node[] } {
  const key = compact(text)
  const exact: Node[] = []
  const number = parseNumber(text)
  if (number !== null) exact.push({ kind: 'number', id: number })
  const nodes = (kind: Kind, ids: number[] | undefined) => (ids ?? []).map((id) => ({ kind, id }))
  exact.push(...nodes('team', index.teamsByName.get(key)))
  exact.push(...nodes('college', index.collegesByName.get(key)))
  const fullIds = new Set([...(index.playersByFullName.get(key) ?? []), ...(index.playersByFullName.get(nameWords(text).join('')) ?? [])])
  exact.push(...nodes('player', [...fullIds]))
  const lastName = nodes('player', index.playersByLastName.get(nameWords(text).join('')))
  return { exact, lastName }
}

/**
 * Check a typed answer against the current link.
 * @param used keys (see nodeKey) of every node already in the chain, including the current one.
 */
export function resolveAnswer(
  index: GameIndex,
  current: Node,
  text: string,
  used: ReadonlySet<string>,
): AnswerResult {
  if (!normalizeName(text)) return { status: 'invalid', reason: 'empty', matches: [] }

  const allowed = new Set(nextKinds(current.kind))
  const { exact, lastName } = findMatches(index, text)
  if (exact.length === 0 && lastName.length === 0) return { status: 'invalid', reason: 'unknown', matches: [] }

  const exactAllowed = exact.filter((n) => allowed.has(n.kind))
  const lastNameAllowed = lastName.filter((n) => allowed.has(n.kind))
  if (exactAllowed.length === 0 && lastNameAllowed.length === 0) {
    return { status: 'invalid', reason: 'wrong-kind', matches: [...exact, ...lastName] }
  }

  // Exact matches win over last-name matches; within a tier only linked nodes count.
  for (const tier of [exactAllowed, lastNameAllowed]) {
    const linked = tier.filter((n) => isLinked(index.data, current, n))
    if (linked.length === 0) continue
    const fresh = linked.filter((n) => !used.has(nodeKey(n)))
    if (fresh.length === 0) return { status: 'invalid', reason: 'repeat', matches: linked }
    if (fresh.length === 1) return { status: 'valid', node: fresh[0] }
    return { status: 'ambiguous', options: fresh }
  }

  return { status: 'invalid', reason: 'no-link', matches: [...exactAllowed, ...lastNameAllowed] }
}

/** Find a node by its exact display name (or a number), e.g. for a starting link. */
export function findNode(index: GameIndex, kind: Kind, name: string): Node | null {
  if (kind === 'number') {
    const n = parseNumber(name)
    return n === null ? null : { kind, id: n }
  }
  const list = kind === 'player' ? index.data.players : kind === 'team' ? index.data.teams : index.data.colleges
  const id = list.findIndex((x) => x.name === name)
  return id === -1 ? null : { kind, id }
}
