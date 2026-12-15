import { useEffect, useRef } from 'react'
import type { GameDataState } from '../game/useGameData.ts'

// The example chain that plays out on the start screen.
const SAMPLE_CHAIN: { kind: string; label: string }[] = [
  { kind: 'College', label: 'LSU' },
  { kind: 'Player', label: "Ja'Marr Chase" },
  { kind: 'Team', label: 'Bengals' },
  { kind: 'Player', label: 'Joe Burrow' },
  { kind: 'Number', label: '#9' },
]

const RULES: { title: string; body: string }[] = [
  { title: 'Name a link', body: 'Players connect to their teams, colleges and jersey numbers. Every link goes through a player.' },
  { title: 'Beat the clock', body: '20 seconds per link. Typos get a “did you mean?”, but the clock keeps running.' },
  { title: 'One fumble ends the drive', body: 'A wrong link, a repeat or running out of time ends your chain.' },
]

interface Props {
  data: GameDataState
  onStart: () => void
}

export function StartScreen({ data, onStart }: Props) {
  const ready = data.status === 'ready'
  const buttonRef = useRef<HTMLButtonElement>(null)

  // Focus the button once the data is in, so Enter kicks off.
  useEffect(() => {
    if (ready) buttonRef.current?.focus()
  }, [ready])

  return (
    <main className="start">
      <section className="hero">
        <h1 className="hero-title">Ball Knowledge</h1>
        <p className="hero-tag">Daily Chain</p>
        <p className="hero-pitch">How long a chain can your football brain build?</p>

        <ol className="sample-chain" aria-label="Example chain">
          {SAMPLE_CHAIN.map((link, i) => (
            <li key={link.label} className="sample-step" style={{ animationDelay: `${0.3 + i * 0.45}s` }}>
              {i > 0 && (
                <span className="sample-arrow" aria-hidden="true">
                  →
                </span>
              )}
              <span className="sample-link">
                <span className="sample-kind">{link.kind}</span>
                <span className="sample-label">{link.label}</span>
              </span>
            </li>
          ))}
        </ol>

        <button ref={buttonRef} className="kickoff" onClick={onStart} disabled={!ready}>
          {ready ? 'Kick Off the Chain' : 'Warming up…'}
        </button>
        {data.status === 'error' && (
          <p className="hero-error">Couldn’t load the game data ({data.message}). Try refreshing.</p>
        )}
      </section>

      <ol className="rules">
        {RULES.map((rule, i) => (
          <li key={rule.title} className="rule">
            <span className="rule-number">{i + 1}</span>
            <div>
              <h2 className="rule-title">{rule.title}</h2>
              <p className="rule-body">{rule.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </main>
  )
}
