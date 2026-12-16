import { useState } from 'react'
import './App.css'
import { Game } from './components/Game.tsx'
import { StartScreen } from './components/StartScreen.tsx'
import { score, type GameState } from './game/chainGame.ts'
import { dailyStart, dayNumber, practiceStart } from './game/daily.ts'
import { loadDaily, saveDaily, type DailyRecord } from './game/dailyRecord.ts'
import { nodeLabel, type Node } from './game/graph.ts'
import { useGameData } from './game/useGameData.ts'

interface Round {
  id: number
  start: Node
  /** The Daily Chain number, or null for a practice round. */
  day: number | null
}

function App() {
  // The data starts downloading right away, while the start screen is showing.
  const game = useGameData()
  const [round, setRound] = useState<Round | null>(null)
  // The date the start screen shows; refreshed whenever the player goes back to it.
  const [today, setToday] = useState(() => new Date())
  const [record, setRecord] = useState<DailyRecord | null>(() => loadDaily(dayNumber(today)))
  const [dailyOver, setDailyOver] = useState(false)

  function startDaily() {
    if (game.status !== 'ready') return
    const day = dayNumber(new Date())
    const existing = loadDaily(day)
    if (existing) {
      // Already played today (in another tab, or the date rolled over).
      setToday(new Date())
      setRecord(existing)
      return
    }
    const start = dailyStart(game.index, day)
    saveDaily({ day, chain: [toLink(start)], score: 0, finished: false, reason: null })
    setDailyOver(false)
    setRound((prev) => ({ id: (prev?.id ?? 0) + 1, start, day }))
  }

  function startPractice() {
    if (game.status !== 'ready') return
    setRound((prev) => ({ id: (prev?.id ?? 0) + 1, start: practiceStart(game.index, prev?.start), day: null }))
  }

  function goHome() {
    const now = new Date()
    setToday(now)
    setRecord(loadDaily(dayNumber(now)))
    setRound(null)
  }

  function toLink(node: Node) {
    if (game.status !== 'ready') throw new Error('data not loaded')
    return { kind: node.kind, label: nodeLabel(game.index.data, node) }
  }

  if (game.status !== 'ready' || round === null) {
    return (
      <div className="app">
        <StartScreen
          data={game}
          date={today}
          record={record}
          onStartDaily={startDaily}
          onPractice={startPractice}
        />
      </div>
    )
  }

  const daily = round.day
  // During the daily run there's no way back to the start screen: leaving
  // would end the run anyway (see dailyRecord.ts).
  const homeLocked = daily !== null && !dailyOver

  function saveProgress(state: GameState) {
    if (daily === null) return
    const finished = state.status === 'over'
    const next: DailyRecord = {
      day: daily,
      chain: state.chain.map(toLink),
      score: score(state),
      finished,
      reason: state.end?.reason ?? null,
    }
    saveDaily(next)
    if (finished) {
      setRecord(next)
      setDailyOver(true)
    }
  }

  return (
    <div className="app">
      <header className="header">
        <button
          className="home-link"
          onClick={goHome}
          disabled={homeLocked}
          title={homeLocked ? 'Finish today’s chain first' : 'Back to the start screen'}
        >
          <h1>Ball Knowledge</h1>
        </button>
        <p className="tagline">{daily === null ? 'Practice round' : `Daily Chain #${daily}`}</p>
      </header>

      <Game
        key={round.id}
        index={game.index}
        start={round.start}
        title={daily === null ? 'Practice' : `Daily #${daily}`}
        onChange={saveProgress}
        endNote={
          daily === null
            ? 'Practice rounds don’t count toward your daily result.'
            : 'That’s your result for today. A new starting link drops at midnight.'
        }
        playAgainLabel={daily === null ? 'Another practice round' : 'Practice round'}
        onPlayAgain={startPractice}
      />

      <footer className="footer">
        Link players to teams, colleges and jersey numbers. 20 seconds per link. One mistake ends the run.
      </footer>
    </div>
  )
}

export default App
