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
