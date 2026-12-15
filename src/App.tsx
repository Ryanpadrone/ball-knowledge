import { useState } from 'react'
import './App.css'
import { Game } from './components/Game.tsx'
import type { Node } from './game/graph.ts'
import { randomStart } from './game/starts.ts'
import { useGameData } from './game/useGameData.ts'

function App() {
  const game = useGameData()
  const [round, setRound] = useState<{ id: number; start: Node } | null>(null)

  // Pick a starting link once the data has loaded, and again for each new game.
  if (game.status === 'ready' && round === null) {
    setRound({ id: 1, start: randomStart(game.index) })
  }

  return (
    <div className="app">
      <header className="header">
        <h1>Ball Knowledge</h1>
        <p className="tagline">Daily Chain · build the longest football chain you can</p>
      </header>

      {game.status === 'loading' && <p className="message">Loading football history…</p>}
      {game.status === 'error' && <p className="message error">Couldn’t load the game data ({game.message}).</p>}
      {game.status === 'ready' && round && (
        <Game
          key={round.id}
          index={game.index}
          start={round.start}
          onPlayAgain={() => setRound({ id: round.id + 1, start: randomStart(game.index) })}
        />
      )}

      <footer className="footer">
        Link players to teams, colleges and jersey numbers. 20 seconds per link. One mistake ends the run.
      </footer>
    </div>
  )
}

export default App
