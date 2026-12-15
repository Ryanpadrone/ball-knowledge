import { findNode, type GameIndex } from './answer.ts'
import type { Kind, Node } from './graph.ts'

// TEMPORARY until build step 5 (daily seed from the date): each game starts
// from a random link in this list.
const STARTS: [Kind, string][] = [
  ['college', 'LSU'],
  ['college', 'Alabama'],
  ['college', 'Michigan'],
  ['team', 'Green Bay Packers'],
  ['team', 'Dallas Cowboys'],
  ['team', 'Houston Oilers'],
  ['number', '12'],
  ['number', '80'],
  ['player', 'Tom Brady'],
  ['player', 'Jerry Rice'],
  ['player', 'Peyton Manning'],
]

export function randomStart(index: GameIndex): Node {
  const nodes = STARTS.map(([kind, name]) => findNode(index, kind, name)).filter((n): n is Node => n !== null)
  return nodes[Math.floor(Math.random() * nodes.length)]
}
