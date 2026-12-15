// Shape of public/data/nfl.json, written by scripts/build-data.ts.
// Players, teams and colleges are referenced by their index in their array,
// which keeps the file small.

export type League = 'NFL' | 'AFL' | 'AAFC'

export interface Team {
  /** Stable slug, e.g. "houston-oilers". */
  id: string
  /** Historical full name, e.g. "Houston Oilers". */
  name: string
  /** Nickname alone, e.g. "Oilers"; null when there isn't a usable one. */
  nickname: string | null
  /** Other accepted names, e.g. ["Steagles"]. */
  aliases: string[]
  leagues: League[]
  /** First and last season this name appears in the data. */
  seasons: [number, number]
}

export interface College {
  /** Display name, e.g. "LSU". */
  name: string
  /** Other spellings seen in the data, e.g. ["Louisiana State"]. */
  aliases: string[]
}

export interface Player {
  /** Stable id: nflverse gsis_id when known, otherwise pfr_id or a headshot-derived id. */
  id: string
  /** Display name (as listed in the player's most recent season). */
  name: string
  /** Other names the player appears under, e.g. "Mo Lewis" for "Morris Lewis". */
  aliases: string[]
  /** Most common position, e.g. "QB". */
  position: string
  /** First and last season on a counted roster. */
  seasons: [number, number]
}

export interface NflData {
  generatedAt: string
  teams: Team[]
  colleges: College[]
  players: Player[]
  /** playerTeams[p] = team indices for player p. */
  playerTeams: number[][]
  /** playerColleges[p] = college indices for player p. */
  playerColleges: number[][]
  /** playerNumbers[p] = jersey numbers player p wore. */
  playerNumbers: number[][]
  /** teamPlayers[t] = player indices for team t. */
  teamPlayers: number[][]
  /** collegePlayers[c] = player indices for college c. */
  collegePlayers: number[][]
  /** numberPlayers["12"] = player indices who wore 12. */
  numberPlayers: Record<string, number[]>
}
