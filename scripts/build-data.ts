// Builds public/data/nfl.json from nflverse data. Run: npm run build-data
// (add -- --refresh to re-download everything instead of using data/raw/).
//
// Sources (all from https://github.com/nflverse/nflverse-data releases):
//   rosters/roster_YYYY         one row per player-team-season, 1920+
//   weekly_rosters/...          one row per player-team-week, 2002+ (catches mid-season trades)
//   players/players             master player list (fills colleges for 1970s+)
//   draft_picks/draft_picks     draft picks 1980+ (more colleges)
//
// Rules (see CLAUDE.md):
//   - Practice squad (status DEV) does not count as being on a team.
//   - AFL and AAFC teams count.
//   - Jersey number 0 before 2023 means "unknown" in this data, not a real 0.
//   - Missing data is logged in data/build-report.md, never invented.

import fs from 'node:fs'
import path from 'node:path'
import { normalizeName } from '../src/data/normalize.ts'
import type { College, League, NflData, Player, Team } from '../src/data/types.ts'
import { COLLEGE_EXTRA_ALIASES, looseCollegeKey, mergeCollegeVariants, parseColleges } from './lib/colleges.ts'
import { parseCSV } from './lib/csv.ts'
import { fetchCSV } from './lib/download.ts'
import { resolveTeam, teamAliases, teamNickname } from './lib/teams.ts'

const ROOT = path.resolve(import.meta.dirname, '..')
const CACHE_DIR = path.join(ROOT, 'data', 'raw')
const OUT_JSON = path.join(ROOT, 'public', 'data', 'nfl.json')
const REPORT = path.join(ROOT, 'data', 'build-report.md')
const REFRESH = process.argv.includes('--refresh')

const FIRST_SEASON = 1920
const FIRST_WEEKLY_SEASON = 2002
const FIRST_SEASON_WITH_NUMBER_ZERO = 2023
const EXCLUDED_STATUSES = new Set(['DEV']) // practice squad

// ---------------------------------------------------------------------------
// Identity: rows that share a key belong to the same person (union-find).
// Keys, most reliable first: gsis_id, pfr_id, name+birth date, headshot URL.
// Ids and name+birth always merge (birth dates have typos: Phil Simms appears
// as 1954 and 1955). A headshot-only merge is refused when the birth dates are
// clearly different people (one headshot is shared by Tommy McDonald and Tom Mack).
// ---------------------------------------------------------------------------

const parent = new Map<string, string>()
const groupBirth = new Map<string, string>()
const identityConflicts = new Set<string>()

/** True when two birth dates could be the same person with a typo. */
function birthDatesCompatible(a: string, b: string): boolean {
  if (a === b || a.slice(0, 4) === b.slice(0, 4) || a.slice(5) === b.slice(5)) return true
  const days = Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000
  return days <= 31
}

function find(key: string): string {
  let root = key
  while (parent.get(root) !== root) root = parent.get(root)!
  // Path compression: point everything on the way directly at the root.
  let k = key
  while (k !== root) {
    const next = parent.get(k)!
    parent.set(k, root)
    k = next
  }
  return root
}

function addKey(key: string, birth: string) {
  if (!parent.has(key)) parent.set(key, key)
  const root = find(key)
  if (birth && !groupBirth.has(root)) groupBirth.set(root, birth)
}

/** Merge the group of `b` into the group of `a` (the row's primary key). */
function union(a: string, b: string, label: string): boolean {
  const ra = find(a)
  const rb = find(b)
  if (ra === rb) return true
  const ba = groupBirth.get(ra)
  const bb = groupBirth.get(rb)
  if (b.startsWith('h:') && ba && bb && !birthDatesCompatible(ba, bb)) {
    identityConflicts.add(`${label}, born ${ba}, shares a headshot with a player born ${bb}`)
    return false
  }
  parent.set(rb, ra)
  if (!ba && bb) groupBirth.set(ra, bb)
  return true
}

interface IdFields {
  gsis?: string
  pfr?: string
  name?: string
  birth?: string
  headshot?: string
}

function identityKeys(f: IdFields): string[] {
  const keys: string[] = []
  if (f.gsis) keys.push('g:' + f.gsis)
  if (f.pfr) keys.push('p:' + f.pfr)
  if (f.name && f.birth) keys.push('nb:' + normalizeName(f.name) + '|' + f.birth)
  if (f.headshot) keys.push('h:' + f.headshot)
  return keys
}

// ---------------------------------------------------------------------------
// Facts collected per row group (keyed by each row's primary key, resolved to
// the identity root at the end).
// ---------------------------------------------------------------------------

interface Facts {
  teams: Set<string>
  numbers: Set<number>
  colleges: Set<string>
  names: Map<string, number> // name → latest season seen
  positions: Map<string, number> // position → counted rows
  first: number
  last: number
  counted: boolean // has at least one non-practice-squad row
}

const facts = new Map<string, Facts>()
function factsFor(key: string): Facts {
  let f = facts.get(key)
  if (!f) {
    f = { teams: new Set(), numbers: new Set(), colleges: new Set(), names: new Map(), positions: new Map(), first: Infinity, last: -Infinity, counted: false }
    facts.set(key, f)
  }
  return f
}

const teamInfo = new Map<string, { leagues: Set<League>; first: number; last: number }>()
const collegeSpellings = new Map<string, Set<string>>() // canonical → raw spellings
const unmappedTeams = new Map<string, number>() // "CODE season" → rows
let rowsWithoutKeys = 0
let numberZeroTreatedUnknown = 0

function noteCollege(name: string, raw: string) {
  let s = collegeSpellings.get(name)
  if (!s) collegeSpellings.set(name, (s = new Set()))
  s.add(raw)
}

function addRosterRow(r: Record<string, string>, season: number) {
  const name = r.full_name?.trim()
  if (!name) return
  const keys = identityKeys({ gsis: r.gsis_id, pfr: r.pfr_id, name, birth: r.birth_date, headshot: r.headshot_url })
  if (keys.length === 0) {
    rowsWithoutKeys++
    keys.push(`x:${normalizeName(name)}|${r.team}|${season}`)
  }
  for (const k of keys) addKey(k, r.birth_date)
  for (const k of keys.slice(1)) union(keys[0], k, name)

  const f = factsFor(keys[0])
  f.names.set(name, Math.max(f.names.get(name) ?? -Infinity, season))
  for (const c of parseColleges(r.college ?? '')) {
    f.colleges.add(c.name)
    noteCollege(c.name, c.raw)
  }

  if (EXCLUDED_STATUSES.has(r.status)) return
  const team = resolveTeam(r.team, season)
  if (!team) {
    const k = `${r.team} ${season}`
    unmappedTeams.set(k, (unmappedTeams.get(k) ?? 0) + 1)
    return
  }
  f.counted = true
  f.teams.add(team.name)
  f.first = Math.min(f.first, season)
  f.last = Math.max(f.last, season)
  if (r.position) f.positions.set(r.position, (f.positions.get(r.position) ?? 0) + 1)

  const n = Number(r.jersey_number)
  if (r.jersey_number !== '' && Number.isInteger(n) && n >= 0 && n <= 99) {
    if (n === 0 && season < FIRST_SEASON_WITH_NUMBER_ZERO) numberZeroTreatedUnknown++
    else f.numbers.add(n)
  }

  let t = teamInfo.get(team.name)
  if (!t) teamInfo.set(team.name, (t = { leagues: new Set(), first: season, last: season }))
  t.leagues.add(team.league)
  t.first = Math.min(t.first, season)
  t.last = Math.max(t.last, season)
}

/** Attach extra facts (colleges, names) to a player we already know from rosters. */
function attachExtra(f: IdFields, colleges: string, altName: string | undefined): boolean {
  const keys = identityKeys(f).filter((k) => parent.has(k))
  if (keys.length === 0) return false
  const root = find(keys[0])
  const birth = groupBirth.get(root)
  if (f.birth && birth && !birthDatesCompatible(f.birth, birth)) return false
  const target = factsFor(root)
  for (const c of parseColleges(colleges)) {
    target.colleges.add(c.name)
    noteCollege(c.name, c.raw)
  }
  if (altName) target.names.set(altName, target.names.get(altName) ?? -Infinity)
  return true
}

// ---------------------------------------------------------------------------

async function main() {
  const loaded = { seasons: [] as number[], weekly: [] as number[], rows: 0, weeklyRows: 0 }
  const thisYear = new Date().getFullYear()

  for (let season = FIRST_SEASON; season <= thisYear + 1; season++) {
    const text = await fetchCSV(CACHE_DIR, 'rosters', `roster_${season}`, REFRESH)
    if (!text) {
      if (season <= thisYear - 1) throw new Error(`Missing roster file for ${season}`)
      continue
    }
    const rows = parseCSV(text)
    for (const r of rows) addRosterRow(r, season)
    loaded.seasons.push(season)
    loaded.rows += rows.length
    process.stdout.write(`\rrosters ${season} `)
  }

  for (let season = FIRST_WEEKLY_SEASON; season <= thisYear + 1; season++) {
    const text = await fetchCSV(CACHE_DIR, 'weekly_rosters', `roster_weekly_${season}`, REFRESH)
    if (!text) continue
    const rows = parseCSV(text)
    for (const r of rows) addRosterRow(r, season)
    loaded.weekly.push(season)
    loaded.weeklyRows += rows.length
    process.stdout.write(`\rweekly rosters ${season} `)
  }
  console.log()

  if (unmappedTeams.size > 0) {
    const list = [...unmappedTeams].map(([k, n]) => `  ${k} (${n} rows)`).join('\n')
    throw new Error(`Unmapped team codes — add them to scripts/lib/teams.ts:\n${list}`)
  }

  let playersMatched = 0
  const playersText = await fetchCSV(CACHE_DIR, 'players', 'players', REFRESH)
  const playersRows = playersText ? parseCSV(playersText) : []
  for (const r of playersRows) {
    const ok = attachExtra(
      { gsis: r.gsis_id, pfr: r.pfr_id, name: r.display_name, birth: r.birth_date, headshot: r.headshot },
      r.college_name ?? '',
      r.display_name,
    )
    if (ok) playersMatched++
  }

  let draftMatched = 0
  const draftText = await fetchCSV(CACHE_DIR, 'draft_picks', 'draft_picks', REFRESH)
  const draftRows = draftText ? parseCSV(draftText) : []
  for (const r of draftRows) {
    if (attachExtra({ gsis: r.gsis_id, pfr: r.pfr_player_id }, r.college ?? '', r.pfr_player_name)) draftMatched++
  }

  // --- Merge facts by identity root --------------------------------------
  const merged = new Map<string, Facts>()
  for (const [key, f] of facts) {
    const root = find(key)
    const m = merged.get(root)
    if (!m) {
      merged.set(root, f)
      continue
    }
    for (const t of f.teams) m.teams.add(t)
    for (const n of f.numbers) m.numbers.add(n)
    for (const c of f.colleges) m.colleges.add(c)
    for (const [n, s] of f.names) m.names.set(n, Math.max(m.names.get(n) ?? -Infinity, s))
    for (const [p, c] of f.positions) m.positions.set(p, (m.positions.get(p) ?? 0) + c)
    m.first = Math.min(m.first, f.first)
    m.last = Math.max(m.last, f.last)
    m.counted ||= f.counted
  }

  // All keys per root, to choose a stable id.
  const keysByRoot = new Map<string, string[]>()
  for (const key of parent.keys()) {
    const root = find(key)
    let list = keysByRoot.get(root)
    if (!list) keysByRoot.set(root, (list = []))
    list.push(key)
  }
  const stableId = (root: string): string => {
    const keys = (keysByRoot.get(root) ?? [root]).sort()
    for (const prefix of ['g:', 'p:', 'h:', 'nb:', 'x:']) {
      const k = keys.find((x) => x.startsWith(prefix))
      if (!k) continue
      if (prefix === 'g:' || prefix === 'p:') return k.slice(2)
      if (prefix === 'h:') return 'h-' + (k.split('/').at(-1) ?? k)
      return prefix.slice(0, -1) + '-' + normalizeName(k.slice(prefix.length)).replace(/ /g, '-')
    }
    return root
  }

  // --- Build output ---------------------------------------------------------
  const teamNames = [...teamInfo.keys()].sort()
  const teamIndex = new Map(teamNames.map((n, i) => [n, i]))
  const teams: Team[] = teamNames.map((name) => {
    const t = teamInfo.get(name)!
    return {
      id: normalizeName(name).replace(/ /g, '-'),
      name,
      nickname: teamNickname(name),
      aliases: teamAliases(name),
      leagues: (['NFL', 'AFL', 'AAFC'] as League[]).filter((l) => t.leagues.has(l)),
      seasons: [t.first, t.last],
    }
  })

  const people = [...merged].filter(([, f]) => f.counted && f.teams.size > 0)

  // Colleges: count players per cleaned name, merge variants, then collect
  // every spelling that led to each final name as an alias.
  const collegeCounts = new Map<string, number>()
  for (const [, f] of people) for (const c of f.colleges) collegeCounts.set(c, (collegeCounts.get(c) ?? 0) + 1)
  const finalCollege = mergeCollegeVariants(collegeCounts)
  const collegeAliasSets = new Map<string, Set<string>>()
  for (const [cleaned, final] of finalCollege) {
    let s = collegeAliasSets.get(final)
    if (!s) collegeAliasSets.set(final, (s = new Set()))
    for (const spelling of [cleaned, ...(collegeSpellings.get(cleaned) ?? [])]) {
      if (normalizeName(spelling) !== normalizeName(final)) s.add(spelling)
    }
  }
  for (const [, f] of people) f.colleges = new Set([...f.colleges].map((c) => finalCollege.get(c)!))
  const collegeNames = [...collegeAliasSets.keys()].sort((a, b) => a.localeCompare(b))
  const collegeIndex = new Map(collegeNames.map((n, i) => [n, i]))
  const colleges: College[] = collegeNames.map((name) => ({
    name,
    // Several spellings can normalize alike ("Carson Newman" / "Carson-Newman"); keep one.
    aliases: [...new Map([...collegeAliasSets.get(name)!, ...(COLLEGE_EXTRA_ALIASES[name] ?? [])].filter((a) => normalizeName(a) !== normalizeName(name)).sort().map((a) => [normalizeName(a), a])).values()],
  }))

  const players: Player[] = []
  const playerTeams: number[][] = []
  const playerColleges: number[][] = []
  const playerNumbers: number[][] = []
  const usedIds = new Set<string>()
  const rows = people
    .map(([root, f]) => {
      const names = [...f.names].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      const primary = names[0][0]
      const seen = new Set([normalizeName(primary)])
      const aliases: string[] = []
      for (const [n] of names) {
        const norm = normalizeName(n)
        if (!seen.has(norm)) {
          seen.add(norm)
          aliases.push(n)
        }
      }
      const position = [...f.positions].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ''
      return { root, f, primary, aliases, position }
    })
    .sort((a, b) => a.primary.localeCompare(b.primary) || a.f.first - b.f.first)

  for (const { root, f, primary, aliases, position } of rows) {
    let id = stableId(root)
    while (usedIds.has(id)) id += '_'
    usedIds.add(id)
    players.push({ id, name: primary, aliases, position, seasons: [f.first, f.last] })
    playerTeams.push([...f.teams].map((t) => teamIndex.get(t)!).sort((a, b) => a - b))
    playerColleges.push([...f.colleges].map((c) => collegeIndex.get(c)!).sort((a, b) => a - b))
    playerNumbers.push([...f.numbers].sort((a, b) => a - b))
  }

  const teamPlayers: number[][] = teams.map(() => [])
  const collegePlayers: number[][] = colleges.map(() => [])
  const numberPlayers: Record<string, number[]> = {}
  players.forEach((_, p) => {
    for (const t of playerTeams[p]) teamPlayers[t].push(p)
    for (const c of playerColleges[p]) collegePlayers[c].push(p)
    for (const n of playerNumbers[p]) (numberPlayers[n] ??= []).push(p)
  })

  const data: NflData = {
    generatedAt: new Date().toISOString(),
    teams,
    colleges,
    players,
    playerTeams,
    playerColleges,
    playerNumbers,
    teamPlayers,
    collegePlayers,
    numberPlayers,
  }
  fs.mkdirSync(path.dirname(OUT_JSON), { recursive: true })
  const json = JSON.stringify(data)
  fs.writeFileSync(OUT_JSON, json)

  // --- Report ---------------------------------------------------------------
  const byDecade = new Map<number, { n: number; college: number; number: number }>()
  players.forEach((p, i) => {
    const d = Math.floor(p.seasons[0] / 10) * 10
    let s = byDecade.get(d)
    if (!s) byDecade.set(d, (s = { n: 0, college: 0, number: 0 }))
    s.n++
    if (playerColleges[i].length) s.college++
    if (playerNumbers[i].length) s.number++
  })
  const pct = (a: number, b: number) => `${Math.round((100 * a) / b)}%`

  const conflicts = [...identityConflicts].sort()

  const looseGroups = new Map<string, string[]>()
  for (const name of collegeNames) {
    const k = looseCollegeKey(name)
    if (!k) continue
    let g = looseGroups.get(k)
    if (!g) looseGroups.set(k, (g = []))
    g.push(name)
  }
  const possibleDupes = [...looseGroups.values()].filter((g) => g.length > 1)

  const report = `# Data build report

Generated ${data.generatedAt} by \`npm run build-data\`. Source: nflverse-data releases.

## Loaded
- Season rosters: ${loaded.seasons[0]}–${loaded.seasons.at(-1)} (${loaded.seasons.length} files, ${loaded.rows.toLocaleString()} rows)
- Weekly rosters: ${loaded.weekly[0]}–${loaded.weekly.at(-1)} (${loaded.weekly.length} files, ${loaded.weeklyRows.toLocaleString()} rows)
- players.csv: ${playersRows.length.toLocaleString()} rows, ${playersMatched.toLocaleString()} matched to roster players
- draft_picks.csv: ${draftRows.length.toLocaleString()} rows, ${draftMatched.toLocaleString()} matched to roster players

## Output
- \`public/data/nfl.json\`: ${(json.length / 1024 / 1024).toFixed(2)} MB
- ${players.length.toLocaleString()} players, ${teams.length} teams, ${colleges.length} colleges, ${Object.keys(numberPlayers).length} jersey numbers

## Coverage by debut decade
Share of players with at least one known college / jersey number. Gaps are in the source data; nothing is filled in by hand.

| Decade | Players | College | Number |
|---|---:|---:|---:|
${[...byDecade].sort((a, b) => a[0] - b[0]).map(([d, s]) => `| ${d}s | ${s.n.toLocaleString()} | ${pct(s.college, s.n)} | ${pct(s.number, s.n)} |`).join('\n')}

## Known gaps
- Jersey number \`0\` before ${FIRST_SEASON_WITH_NUMBER_ZERO} is a placeholder for "unknown" in nflverse, so it is ignored (${numberZeroTreatedUnknown.toLocaleString()} rows). Real pre-${FIRST_SEASON_WITH_NUMBER_ZERO} wearers of 0 or 00 (e.g. Jim Otto) are lost.
- Before ${FIRST_WEEKLY_SEASON} only season rosters exist, which list most players under one team per season, so some mid-season trades are missing.
- Rows with no id, headshot or birth date (each treated as its own player): ${rowsWithoutKeys}.

## Identity merges refused (${conflicts.length})
Players who share a headshot URL with someone born on a clearly different date. They were kept as separate players.

${conflicts.slice(0, 100).map((c) => `- ${c}`).join('\n') || '- none'}
${conflicts.length > 100 ? `- …and ${conflicts.length - 100} more` : ''}

## Colleges to review (${possibleDupes.length})
Names that look alike but were not merged. If two are the same school, add the spelling to \`CANONICAL\` in \`scripts/lib/colleges.ts\`.

${possibleDupes.map((g) => `- ${g.join(' | ')}`).join('\n') || '- none'}
`
  fs.writeFileSync(REPORT, report)

  console.log(`Wrote ${path.relative(ROOT, OUT_JSON)} (${(json.length / 1024 / 1024).toFixed(2)} MB): ${players.length} players, ${teams.length} teams, ${colleges.length} colleges`)
  console.log(`Wrote ${path.relative(ROOT, REPORT)} (${conflicts.length} identity conflicts, ${possibleDupes.length} colleges to review)`)
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
