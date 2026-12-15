import { normalizeName } from '../../src/data/normalize.ts'

// College names arrive in many spellings across nflverse sources
// ("Louisiana State" / "LSU", "Ohio St." / "Ohio State", "Albany State, Ga.").
// Two steps:
//   1. cleanCollege(): per-spelling rules that are always safe.
//   2. mergeCollegeVariants(): merges that need to see every name in the data.
// Anything still doubtful is listed in data/build-report.md for a human.

const PLACEHOLDERS = new Set(['', 'na', 'n a', 'none', 'unknown', 'no college'])

// Normalized spelling → canonical name. Only merges we are sure of.
const CANONICAL: Record<string, string> = {
  'louisiana state': 'LSU',
  lsu: 'LSU',
  'southern california': 'USC',
  usc: 'USC',
  'brigham young': 'BYU',
  byu: 'BYU',
  'texas christian': 'TCU',
  tcu: 'TCU',
  'southern methodist': 'SMU',
  smu: 'SMU',
  'central florida': 'UCF',
  ucf: 'UCF',
  'north carolina state': 'NC State',
  'nc state': 'NC State',
  miami: 'Miami (FL)',
  'miami fl': 'Miami (FL)',
  'miami florida': 'Miami (FL)',
  'miami oh': 'Miami (OH)',
  'miami ohio': 'Miami (OH)',
  'miami o': 'Miami (OH)',
  mississippi: 'Ole Miss',
  'ole miss': 'Ole Miss',
  ucla: 'UCLA',
  'california los angeles': 'UCLA',
  unlv: 'UNLV',
  'nevada las vegas': 'UNLV',
  utep: 'UTEP',
  'texas el paso': 'UTEP',
  utsa: 'UTSA',
  'texas san antonio': 'UTSA',
  uab: 'UAB',
  'alabama birmingham': 'UAB',
  uconn: 'UConn',
  connecticut: 'UConn',
  umass: 'UMass',
  massachusetts: 'UMass',
  pitt: 'Pittsburgh',
  'virginia polytechnic institute': 'Virginia Tech',
  citadel: 'The Citadel',
  'texas a and m university kingsville': 'Texas A&M-Kingsville',
  'houston baptist': 'Houston Christian', // renamed in 2022
  // "X State" that is the same school as "X" (most pairs like this are NOT the same school).
  'austin peay state': 'Austin Peay',
  'bowling green state': 'Bowling Green',
  grambling: 'Grambling State',
  'middle tennessee state': 'Middle Tennessee',
  'stephen f austin state': 'Stephen F. Austin',
  'towson state': 'Towson',
  'fort hays': 'Fort Hays State',
  'grand valley': 'Grand Valley State',
  'saginaw valley': 'Saginaw Valley State',
  'southeast missouri': 'Southeast Missouri State',
  'missouri southern': 'Missouri Southern State',
  'missouri western': 'Missouri Western State',
  'southeastern oklahoma': 'Southeastern Oklahoma State',
  'central missouri state': 'Central Missouri',
  'east stroudsburg state': 'East Stroudsburg',
  'west chester state': 'West Chester',
  'southern utah state': 'Southern Utah',
  'eastern oregon state': 'Eastern Oregon',
  'eastern oregon state university': 'Eastern Oregon',
  'concordia college st paul': 'Concordia-St. Paul',
  'concordia st paul': 'Concordia-St. Paul',
  'concordia university quebec': 'Concordia (QB)',
  'southern university': 'Southern',
  'shorter college': 'Shorter',
  'shorter university': 'Shorter',
  'mercer university atlanta': 'Mercer',
  'georgetown college ky': 'Georgetown (KY)',
  'georgetown dc': 'Georgetown',
  'northwestern college ia': 'Northwestern (IA)',
}

// Short forms fans use that may not appear in the data: canonical name → aliases.
export const COLLEGE_EXTRA_ALIASES: Record<string, string[]> = {
  Pittsburgh: ['Pitt'],
  Alabama: ['Bama'],
  California: ['Cal', 'Cal Berkeley'],
  Virginia: ['UVA'],
  'North Carolina': ['UNC'],
  'Florida State': ['FSU'],
  'Florida International': ['FIU'],
  'Florida Atlantic': ['FAU'],
  'Southern Mississippi': ['Southern Miss'],
  'Ole Miss': ['Mississippi'],
  'Miami (FL)': ['Miami', 'Miami Florida'],
  'Miami (OH)': ['Miami Ohio'],
  'NC State': ['North Carolina State'],
  LSU: ['Louisiana State'],
  USC: ['Southern California', 'Southern Cal'],
  UCF: ['Central Florida'],
  BYU: ['Brigham Young'],
  TCU: ['Texas Christian'],
  SMU: ['Southern Methodist'],
  UConn: ['Connecticut'],
  UMass: ['Massachusetts'],
}

// AP-style and other state abbreviations → postal codes.
const STATES: Record<string, string> = {
  ala: 'AL', al: 'AL', ariz: 'AZ', az: 'AZ', ark: 'AR', ar: 'AR', calif: 'CA', cal: 'CA', ca: 'CA',
  colo: 'CO', co: 'CO', conn: 'CT', ct: 'CT', del: 'DE', de: 'DE', fla: 'FL', fl: 'FL', ga: 'GA',
  ia: 'IA', iowa: 'IA', ill: 'IL', il: 'IL', ind: 'IN', in: 'IN', kan: 'KS', kans: 'KS', ks: 'KS',
  ky: 'KY', la: 'LA', md: 'MD', mass: 'MA', ma: 'MA', mich: 'MI', mi: 'MI', minn: 'MN', mn: 'MN',
  miss: 'MS', ms: 'MS', mo: 'MO', mont: 'MT', mt: 'MT', neb: 'NE', nebr: 'NE', ne: 'NE', nev: 'NV',
  nv: 'NV', nh: 'NH', nj: 'NJ', nm: 'NM', ny: 'NY', nc: 'NC', nd: 'ND', o: 'OH', oh: 'OH', ohio: 'OH',
  okla: 'OK', ok: 'OK', ore: 'OR', or: 'OR', pa: 'PA', ri: 'RI', sc: 'SC', sd: 'SD', tenn: 'TN',
  tn: 'TN', tex: 'TX', tx: 'TX', va: 'VA', vt: 'VT', wash: 'WA', wa: 'WA', wva: 'WV', wv: 'WV',
  wis: 'WI', wisc: 'WI', wi: 'WI', wyo: 'WY', wy: 'WY',
}
const stateCode = (s: string): string | undefined => STATES[s.toLowerCase().replace(/[.\s]/g, '')]

/** Per-spelling cleanup; returns null for placeholders. */
export function cleanCollege(raw: string): string | null {
  let name = raw.trim().replace(/\s+/g, ' ').replace(/[–—]/g, '-')
  if (PLACEHOLDERS.has(normalizeName(name))) return null

  // Country / state qualifiers in one style: "Regina, Can." → "Regina (Canada)",
  // "Albany State, Ga." / "Albany State (Ga.)" → "Albany State (GA)".
  name = name.replace(/,? \(?(Can\.|Canada)\)?$/, ' (Canada)')
  name = name.replace(/(?:, | \()([A-Za-z. ]{1,6}?)\)?$/, (m, s: string) => {
    const code = stateCode(s)
    return code ? ` (${code})` : m
  })

  // Abbreviations: "Ohio St." → "Ohio State", "Boston Col." → "Boston College",
  // "Boston Univ." → "Boston University".
  name = name.replace(/ St\.?(?=$| \()/, ' State')
  name = name.replace(/ Col\.?(?=$| \()/, ' College')
  name = name.replace(/ Univ\.?(?=$| \()/, ' University')
  // "Mississippi Valley State University" → "Mississippi Valley State"
  name = name.replace(/ State University(?=$| \()/, ' State')
  // "University of South Florida" → "South Florida"
  name = name.replace(/^University of /, '')

  return CANONICAL[normalizeName(name)] ?? name
}

/**
 * Split a raw field (which may list several colleges) into cleaned names,
 * each with the raw spelling it came from.
 */
export function parseColleges(field: string): { name: string; raw: string }[] {
  // Decode HTML entities BEFORE splitting on ";" so "A&amp;M" stays whole.
  const decoded = field.replace(/&amp;?/g, '&').replace(/&#39;/g, "'")
  const out: { name: string; raw: string }[] = []
  for (const part of decoded.split(';')) {
    const name = cleanCollege(part)
    if (name && !out.some((c) => c.name === name)) out.push({ name, raw: part.trim() })
  }
  return out
}

// Never shorten "<base> College/University" to one of these: the short name is
// a different school ("Mississippi College" is not Ole Miss).
const NO_SUFFIX_MERGE = new Set(
  ['Mississippi', 'Colorado', 'Illinois', 'Louisiana', 'Notre Dame', 'Monmouth', 'Union', 'Westminster',
    'Georgetown', 'Concordia', 'Iowa', 'Northwestern', 'Pacific', 'Charleston', 'Washington', 'California',
    'Indiana', 'Penn', 'Boston', 'Holy Cross', 'Southern'].map(normalizeName),
)
// Above this many players a name is a major program, so never merge into it.
const MAJOR_PROGRAM_PLAYERS = 40

/**
 * Given every cleaned name and how many players have it, decide the final
 * name for each. Returns cleaned name → canonical name.
 */
export function mergeCollegeVariants(counts: Map<string, number>): Map<string, string> {
  // 1. Spellings that differ only in punctuation/spacing ("Carson Newman" /
  //    "Carson-Newman"): keep the most common spelling.
  const byNorm = new Map<string, string[]>()
  for (const name of counts.keys()) {
    const k = normalizeName(name)
    byNorm.set(k, [...(byNorm.get(k) ?? []), name])
  }
  const result = new Map<string, string>()
  const total = new Map<string, number>() // canonical → players
  for (const names of byNorm.values()) {
    const best = [...names].sort((a, b) => counts.get(b)! - counts.get(a)! || a.localeCompare(b))[0]
    let sum = 0
    for (const n of names) {
      result.set(n, best)
      sum += counts.get(n)!
    }
    total.set(best, sum)
  }

  // 2. Shorter forms of a small school's name:
  //    "Albion College" → "Albion", "Kutztown (PA)" → "Kutztown",
  //    "Peru State College (NE)" → "Peru State".
  //    A qualifier is only dropped when it's the sole qualified variant
  //    ("Wayne State (MI)" and "Wayne State (NE)" stay apart).
  const parse = (name: string) => name.match(/^(.*?)( (?:College|University))?( \([^)]+\))?$/)!
  const canonicalByNorm = new Map([...total.keys()].map((n) => [normalizeName(n), n]))
  const qualifiedVariants = new Map<string, number>()
  for (const name of total.keys()) {
    const [, core, suffix = '', qual] = parse(name)
    if (qual) {
      const k = normalizeName(core + suffix)
      qualifiedVariants.set(k, (qualifiedVariants.get(k) ?? 0) + 1)
    }
  }
  const redirect = new Map<string, string>()
  for (const name of total.keys()) {
    const [, core, suffix = '', qual = ''] = parse(name)
    if (NO_SUFFIX_MERGE.has(normalizeName(core))) continue
    const candidates: string[] = []
    if (suffix) candidates.push(core + qual)
    if (qual && qualifiedVariants.get(normalizeName(core + suffix)) === 1) {
      candidates.push(core + suffix)
      if (suffix) candidates.push(core)
    }
    for (const c of candidates) {
      const target = canonicalByNorm.get(normalizeName(c))
      if (target && target !== name && total.get(target)! <= MAJOR_PROGRAM_PLAYERS) {
        redirect.set(name, target)
        break
      }
    }
  }
  for (const [n, c] of result) result.set(n, redirect.get(c) ?? c)
  return result
}

/**
 * A loose key for spotting likely duplicates that were NOT merged, so a human
 * can review them: drops State/University/College words and qualifiers.
 */
export function looseCollegeKey(name: string): string {
  return normalizeName(name.replace(/\(.*?\)|,.*$/g, ''))
    .split(' ')
    .filter((w) => !['state', 'st', 'university', 'univ', 'college', 'col', 'of', 'the'].includes(w))
    .join(' ')
}
