import { findNode, type GameIndex } from './answer.ts'
import type { NflData } from '../data/types.ts'
import type { Kind, Node } from './graph.ts'

// The Daily Chain: everyone gets the same starting link on the same day, with
// no server. The start is worked out from the date alone:
//   1. The day number counts days since launch (Daily #1 = LAUNCH_DATE).
//   2. The pool below is shuffled with a seeded random generator, so every
//      browser gets the same order. Each pass through the pool ("cycle") uses
//      a new seed, so the order doesn't repeat.
//   3. Daily #N is entry N of that order.
// Days follow the player's local calendar, like Wordle: the new start shows up
// at their midnight.
//
// Pool entries are names, not data indexes, so rebuilding nfl.json doesn't
// change past or future starts. When several players share a name (there are
// five Steve Smiths), the one with the longest career is meant.
// tests/real-data.test.ts checks that every entry still resolves.

export const LAUNCH_DATE = { year: 2026, month: 12, day: 16 }

const TEAMS = [
  'Arizona Cardinals', 'Atlanta Falcons', 'Baltimore Ravens', 'Buffalo Bills', 'Carolina Panthers',
  'Chicago Bears', 'Cincinnati Bengals', 'Cleveland Browns', 'Dallas Cowboys', 'Denver Broncos',
  'Detroit Lions', 'Green Bay Packers', 'Houston Texans', 'Indianapolis Colts', 'Jacksonville Jaguars',
  'Kansas City Chiefs', 'Las Vegas Raiders', 'Los Angeles Chargers', 'Los Angeles Rams', 'Miami Dolphins',
  'Minnesota Vikings', 'New England Patriots', 'New Orleans Saints', 'New York Giants', 'New York Jets',
  'Philadelphia Eagles', 'Pittsburgh Steelers', 'San Francisco 49ers', 'Seattle Seahawks',
  'Tampa Bay Buccaneers', 'Tennessee Titans', 'Washington Commanders',
  // Classic names with long histories.
  'Houston Oilers', 'Oakland Raiders', 'St. Louis Rams', 'San Diego Chargers', 'Baltimore Colts',
  'Los Angeles Raiders', 'St. Louis Cardinals', 'Boston Patriots', 'Chicago Cardinals',
]

const COLLEGES = [
  'USC', 'Ohio State', 'Notre Dame', 'Miami (FL)', 'Michigan', 'Penn State', 'Florida', 'Alabama', 'LSU',
  'Georgia', 'Oklahoma', 'Tennessee', 'Florida State', 'UCLA', 'Nebraska', 'Texas', 'Auburn', 'Texas A&M',
  'Washington', 'Arizona State', 'Clemson', 'Wisconsin', 'Pittsburgh', 'Iowa', 'Oregon', 'California',
  'Stanford', 'Colorado', 'Michigan State', 'North Carolina', 'Arkansas', 'Ole Miss', 'Maryland',
  'Illinois', 'San Diego State', 'South Carolina', 'Purdue', 'Mississippi State', 'NC State', 'Missouri',
  'Louisville', 'Syracuse', 'BYU', 'Boston College', 'Oklahoma State', 'Virginia', 'Minnesota', 'Baylor',
  'West Virginia', 'TCU', 'Kentucky', 'Virginia Tech', 'Utah', 'Georgia Tech',
]

const NUMBERS = [
  1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 15, 16, 18, 20, 21, 22, 24, 25, 26, 27, 28, 32, 34, 44, 52, 54, 55,
  56, 58, 72, 75, 80, 81, 82, 83, 84, 85, 87, 88, 89, 92, 93, 94, 99,
]

// Every player start needs at least 3 links in the data. Some legends are
// left out because the data is missing their college or number (Jim Brown,
// Dick Butkus, Walter Payton, Bo Jackson); they still count mid-chain.
const PLAYERS = [
  'Tom Brady', 'Jerry Rice', 'Peyton Manning', 'Brett Favre', 'Joe Montana', 'Barry Sanders',
  'Emmitt Smith', 'Lawrence Taylor', 'Reggie White', 'Deion Sanders', 'Randy Moss',
  'Terrell Owens', 'Patrick Mahomes', 'Aaron Rodgers', 'Drew Brees', 'Dan Marino', 'John Elway', 'Ray Lewis',
  'Ed Reed', 'Larry Fitzgerald', 'Calvin Johnson', 'LaDainian Tomlinson', 'Marshall Faulk', 'Troy Aikman',
  'Steve Young', 'Jim Kelly', 'Joe Namath', 'Johnny Unitas', 'Deacon Jones',
  'Rob Gronkowski', 'Travis Kelce', 'Tony Gonzalez', 'J.J. Watt', 'Aaron Donald', 'Derrick Henry',
  'Cam Newton', 'Russell Wilson', 'Philip Rivers', 'Eli Manning', 'Ben Roethlisberger', 'Mike Vick',
  'Marshawn Lynch', 'Julio Jones', 'Justin Jefferson', 'Lamar Jackson', 'Joe Burrow', 'Christian McCaffrey',
  'Ezekiel Elliott', 'Saquon Barkley', 'Tyreek Hill', 'Davante Adams', 'Stefon Diggs', 'Michael Strahan',
  'Warren Sapp', 'Charles Woodson', 'Champ Bailey', 'Darrelle Revis', 'Troy Polamalu', 'Brian Urlacher',
  'Jerome Bettis', 'Curtis Martin', 'Tony Romo', 'Kurt Warner', 'Matthew Stafford', 'DeAndre Hopkins',
  'Von Miller', 'Jalen Hurts', 'Ja\'Marr Chase', 'Josh Jacobs', 'Frank Gore', 'Steve Smith', 'Hines Ward',
]

export const DAILY_POOL: [Kind, string][] = [
  ...TEAMS.map((name): [Kind, string] => ['team', name]),
  ...COLLEGES.map((name): [Kind, string] => ['college', name]),
  ...NUMBERS.map((n): [Kind, string] => ['number', String(n)]),
  ...PLAYERS.map((name): [Kind, string] => ['player', name]),
]

const MS_PER_DAY = 24 * 60 * 60 * 1000

/** Daily #1 on the launch date, #2 the next day, and so on (local calendar). */
export function dayNumber(date: Date): number {
  // Compare calendar dates as UTC midnights so daylight saving can't shift them.
  const today = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  const launch = Date.UTC(LAUNCH_DATE.year, LAUNCH_DATE.month - 1, LAUNCH_DATE.day)
  return Math.round((today - launch) / MS_PER_DAY) + 1
}

/** The order the pool is used in for one cycle: a seeded shuffle of 0..size-1. */
export function cycleOrder(size: number, cycle: number): number[] {
  const random = mulberry32(0xba11 + cycle * 7919)
  const order = Array.from({ length: size }, (_, i) => i)
  for (let i = size - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order
}

/** Which pool entry Daily #day uses. Days before launch reuse the first cycle. */
export function poolIndexForDay(day: number, size: number): number {
  const n = Math.max(0, day - 1)
  return cycleOrder(size, Math.floor(n / size))[n % size]
}

/** The pool entries that exist in this data, in pool order. */
export function resolvePool(index: GameIndex): Node[] {
  return DAILY_POOL.map(([kind, name]) => (kind === 'player' ? findPlayer(index.data, name) : findNode(index, kind, name))).filter(
    (n): n is Node => n !== null,
  )
}

/** The player with this exact name and the longest career. */
function findPlayer(data: NflData, name: string): Node | null {
  let best: Node | null = null
  let bestYears = -1
  data.players.forEach((p, id) => {
    const years = p.seasons[1] - p.seasons[0]
    if (p.name === name && years > bestYears) {
      best = { kind: 'player', id }
      bestYears = years
    }
  })
  return best
}

/** The starting link for Daily #day. */
export function dailyStart(index: GameIndex, day: number): Node {
  const pool = resolvePool(index)
  return pool[poolIndexForDay(day, pool.length)]
}

/** A random start for practice rounds (any pool entry). */
export function practiceStart(index: GameIndex, avoid?: Node): Node {
  const pool = resolvePool(index).filter((n) => !avoid || n.kind !== avoid.kind || n.id !== avoid.id)
  return pool[Math.floor(Math.random() * pool.length)]
}

/** A small, fast seeded random generator: same seed, same numbers, every browser. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
