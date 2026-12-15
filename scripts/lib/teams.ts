import type { League } from '../../src/data/types.ts'

// nflverse roster team codes → historical team names, by season.
// Codes are reused across eras (HOU = Oilers 1960–96, Texans 2016+), so every
// lookup needs the season. Verified by spot-checking known players per code.
//
// Teams that share a name (e.g. the 1952 NFL and 1960–62 AFL Dallas Texans)
// become one team in the game, because players type names, not franchises.

const NOW = 9999

interface Span {
  code: string
  from: number
  to: number
  name: string
  league?: League // default NFL
}

const SPANS: Span[] = [
  { code: 'AKR', from: 1920, to: 1925, name: 'Akron Pros' },
  { code: 'AKR', from: 1926, to: 1926, name: 'Akron Indians' },
  { code: 'ARI', from: 1994, to: NOW, name: 'Arizona Cardinals' },
  { code: 'ATL', from: 1966, to: NOW, name: 'Atlanta Falcons' },
  { code: 'BAL', from: 1947, to: 1949, name: 'Baltimore Colts', league: 'AAFC' },
  { code: 'BAL', from: 1950, to: 1983, name: 'Baltimore Colts' },
  { code: 'BAL', from: 1996, to: NOW, name: 'Baltimore Ravens' },
  { code: 'BOS', from: 1929, to: 1929, name: 'Boston Bulldogs' },
  { code: 'BOS', from: 1932, to: 1932, name: 'Boston Braves' },
  { code: 'BOS', from: 1933, to: 1936, name: 'Boston Redskins' },
  { code: 'BOS', from: 1944, to: 1948, name: 'Boston Yanks' },
  { code: 'BOS', from: 1960, to: 1969, name: 'Boston Patriots', league: 'AFL' },
  { code: 'BOS', from: 1970, to: 1970, name: 'Boston Patriots' },
  { code: 'BRK', from: 1926, to: 1926, name: 'Brooklyn Lions' },
  { code: 'BRK', from: 1930, to: 1943, name: 'Brooklyn Dodgers' },
  { code: 'BRK', from: 1944, to: 1944, name: 'Brooklyn Tigers' },
  { code: 'BRK', from: 1946, to: 1948, name: 'Brooklyn Dodgers', league: 'AAFC' },
  { code: 'BUF', from: 1920, to: 1923, name: 'Buffalo All-Americans' },
  { code: 'BUF', from: 1924, to: 1925, name: 'Buffalo Bisons' },
  { code: 'BUF', from: 1926, to: 1926, name: 'Buffalo Rangers' },
  { code: 'BUF', from: 1927, to: 1929, name: 'Buffalo Bisons' },
  { code: 'BUF', from: 1946, to: 1946, name: 'Buffalo Bisons', league: 'AAFC' },
  { code: 'BUF', from: 1947, to: 1949, name: 'Buffalo Bills', league: 'AAFC' },
  { code: 'BUF', from: 1960, to: 1969, name: 'Buffalo Bills', league: 'AFL' },
  { code: 'BUF', from: 1970, to: NOW, name: 'Buffalo Bills' },
  { code: 'C-P', from: 1944, to: 1944, name: 'Card-Pitt' },
  { code: 'CAN', from: 1920, to: 1926, name: 'Canton Bulldogs' },
  { code: 'CAR', from: 1995, to: NOW, name: 'Carolina Panthers' },
  { code: 'CHB', from: 1922, to: 1959, name: 'Chicago Bears' },
  { code: 'CHC', from: 1920, to: 1959, name: 'Chicago Cardinals' },
  { code: 'CHH', from: 1949, to: 1949, name: 'Chicago Hornets', league: 'AAFC' },
  { code: 'CHI', from: 1960, to: NOW, name: 'Chicago Bears' },
  { code: 'CHR', from: 1946, to: 1948, name: 'Chicago Rockets', league: 'AAFC' },
  { code: 'CHR', from: 1960, to: 1960, name: 'Los Angeles Chargers', league: 'AFL' },
  { code: 'CHS', from: 1921, to: 1921, name: 'Chicago Staleys' },
  { code: 'CHT', from: 1920, to: 1920, name: 'Chicago Tigers' },
  { code: 'CIN', from: 1921, to: 1921, name: 'Cincinnati Celts' },
  { code: 'CIN', from: 1933, to: 1934, name: 'Cincinnati Reds' },
  { code: 'CIN', from: 1968, to: 1969, name: 'Cincinnati Bengals', league: 'AFL' },
  { code: 'CIN', from: 1970, to: NOW, name: 'Cincinnati Bengals' },
  { code: 'CLE', from: 1920, to: 1920, name: 'Cleveland Tigers' },
  { code: 'CLE', from: 1921, to: 1923, name: 'Cleveland Indians' },
  { code: 'CLE', from: 1924, to: 1927, name: 'Cleveland Bulldogs' },
  { code: 'CLE', from: 1931, to: 1931, name: 'Cleveland Indians' },
  { code: 'CLE', from: 1937, to: 1945, name: 'Cleveland Rams' },
  { code: 'CLE', from: 1946, to: 1949, name: 'Cleveland Browns', league: 'AAFC' },
  { code: 'CLE', from: 1950, to: NOW, name: 'Cleveland Browns' },
  { code: 'COL', from: 1920, to: 1922, name: 'Columbus Panhandles' },
  { code: 'COL', from: 1923, to: 1926, name: 'Columbus Tigers' },
  { code: 'COW', from: 1960, to: 1962, name: 'Dallas Cowboys' },
  { code: 'DAL', from: 1952, to: 1952, name: 'Dallas Texans' },
  { code: 'DAL', from: 1963, to: NOW, name: 'Dallas Cowboys' },
  { code: 'DAY', from: 1920, to: 1929, name: 'Dayton Triangles' },
  { code: 'DEC', from: 1920, to: 1920, name: 'Decatur Staleys' },
  { code: 'DEN', from: 1960, to: 1969, name: 'Denver Broncos', league: 'AFL' },
  { code: 'DEN', from: 1970, to: NOW, name: 'Denver Broncos' },
  { code: 'DET', from: 1920, to: 1920, name: 'Detroit Heralds' },
  { code: 'DET', from: 1921, to: 1921, name: 'Detroit Tigers' },
  { code: 'DET', from: 1925, to: 1926, name: 'Detroit Panthers' },
  { code: 'DET', from: 1928, to: 1928, name: 'Detroit Wolverines' },
  { code: 'DET', from: 1934, to: NOW, name: 'Detroit Lions' },
  { code: 'DON', from: 1946, to: 1949, name: 'Los Angeles Dons', league: 'AAFC' },
  { code: 'DUL', from: 1923, to: 1925, name: 'Duluth Kelleys' },
  { code: 'DUL', from: 1926, to: 1927, name: 'Duluth Eskimos' },
  { code: 'ECG', from: 1921, to: 1922, name: 'Evansville Crimson Giants' },
  { code: 'FYJ', from: 1924, to: 1931, name: 'Frankford Yellow Jackets' },
  { code: 'GB', from: 1921, to: NOW, name: 'Green Bay Packers' },
  { code: 'HAM', from: 1920, to: 1926, name: 'Hammond Pros' },
  { code: 'HAR', from: 1926, to: 1926, name: 'Hartford Blues' },
  { code: 'HOU', from: 1960, to: 1969, name: 'Houston Oilers', league: 'AFL' },
  { code: 'HOU', from: 1970, to: 1996, name: 'Houston Oilers' },
  { code: 'HOU', from: 2002, to: NOW, name: 'Houston Texans' },
  { code: 'IND', from: 1984, to: NOW, name: 'Indianapolis Colts' },
  { code: 'JAX', from: 1995, to: NOW, name: 'Jacksonville Jaguars' },
  { code: 'KC', from: 1924, to: 1924, name: 'Kansas City Blues' },
  { code: 'KC', from: 1925, to: 1926, name: 'Kansas City Cowboys' },
  { code: 'KC', from: 1963, to: 1969, name: 'Kansas City Chiefs', league: 'AFL' },
  { code: 'KC', from: 1970, to: NOW, name: 'Kansas City Chiefs' },
  { code: 'KEN', from: 1924, to: 1924, name: 'Kenosha Maroons' },
  { code: 'LA', from: 1926, to: 1926, name: 'Los Angeles Buccaneers' },
  { code: 'LA', from: 1946, to: 1994, name: 'Los Angeles Rams' },
  { code: 'LA', from: 2016, to: NOW, name: 'Los Angeles Rams' },
  { code: 'LAC', from: 2017, to: NOW, name: 'Los Angeles Chargers' },
  { code: 'LOU', from: 1921, to: 1923, name: 'Louisville Brecks' },
  { code: 'LOU', from: 1926, to: 1926, name: 'Louisville Colonels' },
  { code: 'LV', from: 2020, to: NOW, name: 'Las Vegas Raiders' },
  { code: 'MIA', from: 1946, to: 1946, name: 'Miami Seahawks', league: 'AAFC' },
  { code: 'MIA', from: 1966, to: 1969, name: 'Miami Dolphins', league: 'AFL' },
  { code: 'MIA', from: 1970, to: NOW, name: 'Miami Dolphins' },
  { code: 'MIL', from: 1922, to: 1926, name: 'Milwaukee Badgers' },
  { code: 'MIN', from: 1921, to: 1924, name: 'Minneapolis Marines' },
  { code: 'MIN', from: 1929, to: 1930, name: 'Minneapolis Red Jackets' },
  { code: 'MIN', from: 1961, to: NOW, name: 'Minnesota Vikings' },
  { code: 'MUN', from: 1920, to: 1921, name: 'Muncie Flyers' },
  { code: 'NE', from: 1971, to: NOW, name: 'New England Patriots' },
  { code: 'NEW', from: 1930, to: 1930, name: 'Newark Tornadoes' },
  { code: 'NO', from: 1967, to: NOW, name: 'New Orleans Saints' },
  { code: 'NY', from: 1921, to: 1921, name: 'New York Brickley Giants' },
  { code: 'NY', from: 1925, to: NOW, name: 'New York Giants' },
  { code: 'NYB', from: 1949, to: 1949, name: 'New York Bulldogs' },
  { code: 'NYG', from: 1925, to: NOW, name: 'New York Giants' },
  { code: 'NYJ', from: 1963, to: 1969, name: 'New York Jets', league: 'AFL' },
  { code: 'NYJ', from: 1970, to: NOW, name: 'New York Jets' },
  { code: 'NYT', from: 1960, to: 1962, name: 'New York Titans', league: 'AFL' },
  { code: 'NYY', from: 1927, to: 1928, name: 'New York Yankees' },
  { code: 'NYY', from: 1946, to: 1949, name: 'New York Yankees', league: 'AAFC' },
  { code: 'NYY', from: 1950, to: 1951, name: 'New York Yanks' },
  { code: 'OAK', from: 1960, to: 1969, name: 'Oakland Raiders', league: 'AFL' },
  { code: 'OAK', from: 1970, to: 2019, name: 'Oakland Raiders' },
  { code: 'OOR', from: 1922, to: 1923, name: 'Oorang Indians' },
  { code: 'ORG', from: 1929, to: 1929, name: 'Orange Tornadoes' },
  { code: 'P-P', from: 1943, to: 1943, name: 'Phil-Pitt Combine' },
  { code: 'PHI', from: 1933, to: NOW, name: 'Philadelphia Eagles' },
  { code: 'PHO', from: 1988, to: 1993, name: 'Phoenix Cardinals' },
  { code: 'PIT', from: 1933, to: 1939, name: 'Pittsburgh Pirates' },
  { code: 'PIT', from: 1940, to: NOW, name: 'Pittsburgh Steelers' },
  { code: 'POR', from: 1930, to: 1933, name: 'Portsmouth Spartans' },
  { code: 'POT', from: 1925, to: 1928, name: 'Pottsville Maroons' },
  { code: 'PRO', from: 1925, to: 1931, name: 'Providence Steam Roller' },
  { code: 'RAC', from: 1922, to: 1924, name: 'Racine Legion' },
  { code: 'RAC', from: 1926, to: 1926, name: 'Racine Tornadoes' },
  { code: 'RAI', from: 1982, to: 1994, name: 'Los Angeles Raiders' },
  { code: 'RAM', from: 1946, to: 1994, name: 'Los Angeles Rams' },
  { code: 'RI', from: 1920, to: 1925, name: 'Rock Island Independents' },
  { code: 'ROC', from: 1920, to: 1925, name: 'Rochester Jeffersons' },
  { code: 'SD', from: 1961, to: 1969, name: 'San Diego Chargers', league: 'AFL' },
  { code: 'SD', from: 1970, to: 2016, name: 'San Diego Chargers' },
  { code: 'SEA', from: 1976, to: NOW, name: 'Seattle Seahawks' },
  { code: 'SF', from: 1946, to: 1949, name: 'San Francisco 49ers', league: 'AAFC' },
  { code: 'SF', from: 1950, to: NOW, name: 'San Francisco 49ers' },
  { code: 'SI', from: 1929, to: 1932, name: 'Staten Island Stapletons' },
  { code: 'STL', from: 1923, to: 1923, name: 'St. Louis All-Stars' },
  { code: 'STL', from: 1934, to: 1934, name: 'St. Louis Gunners' },
  { code: 'STL', from: 1960, to: 1987, name: 'St. Louis Cardinals' },
  { code: 'STL', from: 1995, to: 2015, name: 'St. Louis Rams' },
  { code: 'TB', from: 1976, to: NOW, name: 'Tampa Bay Buccaneers' },
  { code: 'TEN', from: 1997, to: 1998, name: 'Tennessee Oilers' },
  { code: 'TEN', from: 1999, to: NOW, name: 'Tennessee Titans' },
  { code: 'TEX', from: 1960, to: 1962, name: 'Dallas Texans', league: 'AFL' },
  { code: 'TOL', from: 1922, to: 1923, name: 'Toledo Maroons' },
  { code: 'TON', from: 1921, to: 1921, name: 'Tonawanda Kardex' },
  { code: 'WAS', from: 1921, to: 1921, name: 'Washington Senators' },
  { code: 'WAS', from: 1937, to: 2019, name: 'Washington Redskins' },
  { code: 'WAS', from: 2020, to: 2021, name: 'Washington Football Team' },
  { code: 'WAS', from: 2022, to: NOW, name: 'Washington Commanders' },
]

// Alternate codes some seasons use for the same team.
const CODE_ALIASES: Record<string, string> = {
  ARZ: 'ARI',
  BLT: 'BAL',
  CLV: 'CLE',
  HST: 'HOU',
  SL: 'STL',
}

// Nicknames that aren't simply the last word of the name, and extra names.
const NICKNAME_OVERRIDES: Record<string, string | null> = {
  'Buffalo All-Americans': 'All-Americans',
  'Card-Pitt': null,
  'Evansville Crimson Giants': 'Crimson Giants',
  'Frankford Yellow Jackets': 'Yellow Jackets',
  'Minneapolis Red Jackets': 'Red Jackets',
  'New York Brickley Giants': 'Brickley Giants',
  'Phil-Pitt Combine': null,
  'Providence Steam Roller': 'Steam Roller',
  'St. Louis All-Stars': 'All-Stars',
  'Washington Football Team': 'Football Team',
}
// Extra names fans use, including common short forms ("Bucs", "Niners").
const EXTRA_ALIASES: Record<string, string[]> = {
  'Card-Pitt': ['Carpets'],
  'Phil-Pitt Combine': ['Steagles', 'Phil-Pitt Eagles-Steelers'],
  'Tampa Bay Buccaneers': ['Bucs'],
  'San Francisco 49ers': ['Niners', 'Forty Niners'],
  'New England Patriots': ['Pats'],
  'Boston Patriots': ['Pats'],
  'Jacksonville Jaguars': ['Jags'],
  'Miami Dolphins': ['Fins', 'Phins'],
  'Arizona Cardinals': ['Cards'],
  'Phoenix Cardinals': ['Cards'],
  'St. Louis Cardinals': ['Cards'],
  'Chicago Cardinals': ['Cards'],
  'Los Angeles Chargers': ['Bolts'],
  'San Diego Chargers': ['Bolts'],
  'New York Giants': ['G-Men'],
  'Green Bay Packers': ['Pack'],
  'Minnesota Vikings': ['Vikes'],
  'Seattle Seahawks': ['Hawks'],
  'Philadelphia Eagles': ['Birds'],
  'Kansas City Chiefs': ['KC'],
  'Washington Football Team': ['WFT'],
}

export interface ResolvedTeam {
  name: string
  league: League
}

/** Team name for a roster code in a given season, or null if unmapped. */
export function resolveTeam(code: string, season: number): ResolvedTeam | null {
  const canonical = CODE_ALIASES[code] ?? code
  const span = SPANS.find((s) => s.code === canonical && season >= s.from && season <= s.to)
  return span ? { name: span.name, league: span.league ?? 'NFL' } : null
}

export function teamNickname(name: string): string | null {
  if (name in NICKNAME_OVERRIDES) return NICKNAME_OVERRIDES[name]
  return name.split(' ').at(-1) ?? null
}

export function teamAliases(name: string): string[] {
  return EXTRA_ALIASES[name] ?? []
}
