import { useState } from 'react'
import './App.css'
import { Game } from './components/Game.tsx'
import { StartScreen } from './components/StartScreen.tsx'
import type { Node } from './game/graph.ts'
import { randomStart } from './game/starts.ts'
import { useGameData } from './game/useGameData.ts'

function App() {
  // The data starts downloading right away, while the start screen is showing.
  const game = useGameData()
  const [round, setRound] = useState<{ id: number; start: Node } | null>(null)

  function startRound() {
    if (game.status !== 'ready') return
    setRound((prev) => ({ id: (prev?.id ?? 0) + 1, start: randomStart(game.index) }))
  }

  if (game.status !== 'ready' || round === null) {
    return (
      <div className="app">
        <StartScreen data={game} onStart={startRound} />
      </div>
    )
  }

  return (
    <div className="app">
      <header className="header">
        <button className="home-link" onClick={() => setRound(null)} title="Back to the start screen">
          <h1>Ball Knowledge</h1>
        </button>
        <p className="tagline">Daily Chain</p>
      </header>

      <Game key={round.id} index={game.index} start={round.start} onPlayAgain={startRound} />

      <footer className="footer">
        Link players to teams, colleges and jersey numbers. 20 seconds per link. One mistake ends the run.
      </footer>
    </div>
  )
}

export default App
