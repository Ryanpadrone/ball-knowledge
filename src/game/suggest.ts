import type { NflData } from '../data/types.ts'
import { normalizeName } from '../data/normalize.ts'
import type { Kind } from './graph.ts'

// "Did you mean …?" for answers that match no known name.
// Suggestions come from every name of the right kind, not only valid answers,
// so they never reveal whether a link is correct.

interface Entry {
  /** Normalized name with spaces removed, compared against the input. */
  key: string
  /** What to show and submit, e.g. "Aaron Rodgers" or "Rodgers". */
  label: string
  /** Tie-breaker between equally close names (higher = more familiar). */
  weight: number
}

export type SuggestionIndex = Record<Exclude<Kind, 'number'>, Entry[]>

const SUFFIX_WORDS = new Set(['jr', 'sr', 'ii', 'iii', 'iv', 'v'])

const compact = (s: string) => normalizeName(s).replace(/ /g, '')

/** Add `label` under the key for `keyText` (defaults to the label itself). */
function addEntry(map: Map<string, Entry>, label: string, weight: number, keyText = label) {
  const key = compact(keyText)
  if (!key) return
  const existing = map.get(key)
  if (!existing || existing.weight < weight) map.set(key, { key, label, weight })
}

export function buildSuggestionIndex(data: NflData): SuggestionIndex {
  const players = new Map<string, Entry>()
  data.players.forEach((p) => {
    const weight = p.seasons[1] - p.seasons[0] + 1
    for (const name of [p.name, ...p.aliases]) {
      const words = name.split(' ').filter(Boolean)
      while (words.length > 1 && SUFFIX_WORDS.has(compact(words[words.length - 1]))) words.pop()
      addEntry(players, name, weight)
      // Without "Jr."/"III", but still shown with it: "odell beckam" → "Odell Beckham Jr."
      addEntry(players, name, weight, words.join(' '))
      // Last names ("Rodgers", "St. Brown") so a misspelled last name gets a suggestion too.
      for (let i = 1; i < words.length; i++) addEntry(players, words.slice(i).join(' '), 0)
    }
  })

  const teams = new Map<string, Entry>()
  for (const t of data.teams) {
    const weight = t.seasons[1] - t.seasons[0] + 1
    addEntry(teams, t.name, weight)
    for (const a of t.aliases) addEntry(teams, a, weight)
    if (t.nickname) addEntry(teams, t.nickname, weight)
  }

  const colleges = new Map<string, Entry>()
  data.colleges.forEach((c, i) => {
    const weight = data.collegePlayers[i]?.length ?? 0
    addEntry(colleges, c.name, weight)
    for (const a of c.aliases) addEntry(colleges, a, weight)
  })

  return { player: [...players.values()], team: [...teams.values()], college: [...colleges.values()] }
}

/** How many typos to allow for an input of this length. */
export function maxTypos(length: number): number {
  if (length <= 3) return 0
  if (length <= 5) return 1
  if (length <= 10) return 2
  return 3
}

/**
 * Edit distance counting a missing, extra, wrong or swapped letter as one typo
 * (optimal string alignment). Gives up early and returns limit + 1 once the
 * distance must exceed `limit`.
 */
export function typoDistance(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1
  let prev2: number[] = []
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    let rowMin = i
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let d = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, prev2[j - 2] + 1)
      cur.push(d)
      rowMin = Math.min(rowMin, d)
    }
    if (rowMin > limit) return limit + 1
    prev2 = prev
    prev = cur
  }
  return prev[b.length]
}

/**
 * Up to `limit` names closest to `text` among the given kinds, all at the
 * smallest typo distance found. Empty when nothing is close enough.
 */
export function suggestNames(index: SuggestionIndex, kinds: Kind[], text: string, limit = 3): string[] {
  const input = compact(text)
  const allowed = maxTypos(input.length)
  if (allowed === 0) return []

  let best = allowed
  let found: Entry[] = []
  for (const kind of kinds) {
    if (kind === 'number') continue
    for (const entry of index[kind]) {
      const d = typoDistance(input, entry.key, best)
      if (d < best) {
        best = d
        found = [entry]
      } else if (d === best && d <= allowed) {
        found.push(entry)
      }
    }
  }
  if (best === 0) return [] // an exact match isn't a typo (shouldn't happen for unknown input)
  const labels = found.sort((a, b) => b.weight - a.weight || a.label.localeCompare(b.label)).map((e) => e.label)
  return [...new Set(labels)].slice(0, limit)
}
