import type { NflData } from '../data/types.ts'

// A link in the chain. For players, teams and colleges `id` is the index in
// the data arrays; for numbers it is the jersey number itself.
export type Kind = 'player' | 'team' | 'college' | 'number'

export interface Node {
  kind: Kind
  id: number
}

/** Unique key for a node, used for the no-repeats rule. */
export function nodeKey(node: Node): string {
  return `${node.kind}:${node.id}`
}

/**
 * What can follow a node. Every link goes through a player:
 * player → team/college/number, and team/college/number → player.
 */
export function nextKinds(kind: Kind): Kind[] {
  return kind === 'player' ? ['team', 'college', 'number'] : ['player']
}

/** True when a and b are directly linked (order doesn't matter). */
export function isLinked(data: NflData, a: Node, b: Node): boolean {
  if ((a.kind === 'player') === (b.kind === 'player')) return false
  const [player, other] = a.kind === 'player' ? [a, b] : [b, a]
  switch (other.kind) {
    case 'team':
      return data.playerTeams[player.id]?.includes(other.id) ?? false
    case 'college':
      return data.playerColleges[player.id]?.includes(other.id) ?? false
    case 'number':
      return data.playerNumbers[player.id]?.includes(other.id) ?? false
    default:
      return false
  }
}

/** Every node linked to `node` that isn't in `used`. */
export function linkedNodes(data: NflData, node: Node, used: ReadonlySet<string>): Node[] {
  const out: Node[] = []
  const push = (kind: Kind, id: number) => {
    const n = { kind, id }
    if (!used.has(nodeKey(n))) out.push(n)
  }
  switch (node.kind) {
    case 'player':
      for (const id of data.playerTeams[node.id] ?? []) push('team', id)
      for (const id of data.playerColleges[node.id] ?? []) push('college', id)
      for (const id of data.playerNumbers[node.id] ?? []) push('number', id)
      break
    case 'team':
      for (const id of data.teamPlayers[node.id] ?? []) push('player', id)
      break
    case 'college':
      for (const id of data.collegePlayers[node.id] ?? []) push('player', id)
      break
    case 'number':
      for (const id of data.numberPlayers[node.id] ?? []) push('player', id)
      break
  }
  return out
}

/**
 * A few answers that would have worked, for the game-over screen.
 * Prefers players with long careers (more likely to be recognized).
 */
export function possibleAnswers(data: NflData, node: Node, used: ReadonlySet<string>, limit = 3): Node[] {
  const career = (n: Node) => (n.kind === 'player' ? data.players[n.id].seasons[1] - data.players[n.id].seasons[0] : 0)
  return linkedNodes(data, node, used)
    .sort((a, b) => career(b) - career(a) || a.id - b.id)
    .slice(0, limit)
}

/** Extra context to tell similar options apart, e.g. "TE · 1995–2007". */
export function nodeDetail(data: NflData, node: Node): string {
  switch (node.kind) {
    case 'player': {
      const p = data.players[node.id]
      const years = p.seasons[0] === p.seasons[1] ? `${p.seasons[0]}` : `${p.seasons[0]}–${p.seasons[1]}`
      return [p.position, years].filter(Boolean).join(' · ')
    }
    case 'team': {
      const t = data.teams[node.id]
      return `Team · ${t.seasons[0]}–${t.seasons[1]}`
    }
    case 'college':
      return 'College'
    case 'number':
      return 'Jersey number'
  }
}

/** Display text for a node. */
export function nodeLabel(data: NflData, node: Node): string {
  switch (node.kind) {
    case 'player':
      return data.players[node.id].name
    case 'team':
      return data.teams[node.id].name
    case 'college':
      return data.colleges[node.id].name
    case 'number':
      return `#${node.id}`
  }
}
