import type { NflData, Team } from '../data/types.ts'

// Builds a small NflData for tests from a readable description.

interface PlayerSpec {
  name: string
  aliases?: string[]
  teams?: string[]
  colleges?: string[]
  numbers?: number[]
}

interface TeamSpec {
  name: string
  nickname?: string | null
  aliases?: string[]
}

export function makeData(spec: {
  teams: (string | TeamSpec)[]
  colleges: (string | { name: string; aliases: string[] })[]
  players: PlayerSpec[]
}): NflData {
  const teams: Team[] = spec.teams.map((t) => {
    const s = typeof t === 'string' ? { name: t } : t
    return {
      id: s.name.toLowerCase().replace(/ /g, '-'),
      name: s.name,
      nickname: s.nickname === undefined ? (s.name.split(' ').at(-1) ?? null) : s.nickname,
      aliases: s.aliases ?? [],
      leagues: ['NFL'],
      seasons: [2000, 2020],
    }
  })
  const colleges = spec.colleges.map((c) => (typeof c === 'string' ? { name: c, aliases: [] } : c))
  const lookup = (list: { name: string }[], name: string) => {
    const i = list.findIndex((x) => x.name === name)
    if (i === -1) throw new Error(`test data: unknown "${name}"`)
    return i
  }

  const data: NflData = {
    generatedAt: 'test',
    teams,
    colleges,
    players: spec.players.map((p, i) => ({
      id: `p${i}`,
      name: p.name,
      aliases: p.aliases ?? [],
      position: 'QB',
      seasons: [2000, 2020],
    })),
    playerTeams: spec.players.map((p) => (p.teams ?? []).map((t) => lookup(teams, t))),
    playerColleges: spec.players.map((p) => (p.colleges ?? []).map((c) => lookup(colleges, c))),
    playerNumbers: spec.players.map((p) => p.numbers ?? []),
    teamPlayers: teams.map(() => []),
    collegePlayers: colleges.map(() => []),
    numberPlayers: {},
  }
  data.players.forEach((_, p) => {
    for (const t of data.playerTeams[p]) data.teamPlayers[t].push(p)
    for (const c of data.playerColleges[p]) data.collegePlayers[c].push(p)
    for (const n of data.playerNumbers[p]) (data.numberPlayers[n] ??= []).push(p)
  })
  return data
}
