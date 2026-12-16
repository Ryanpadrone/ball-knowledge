import { useEffect, useRef } from 'react'
import { dayNumber } from '../game/daily.ts'
import type { DailyEndReason, DailyRecord } from '../game/dailyRecord.ts'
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

const KIND_LABEL: Record<string, string> = { player: 'Player', team: 'Team', college: 'College', number: 'Number' }

const ENDED_BY: Record<DailyEndReason, string> = {
  timeout: 'Ran out of time',
  unknown: 'Unknown answer',
  'wrong-kind': 'Wrong kind of link',
  'no-link': 'Broken link',
  repeat: 'Repeated a link',
  left: 'Left mid-run',
}

interface Props {
  data: GameDataState
  /** Today's date (picks the Daily Chain number). */
  date: Date
  /** Today's saved result, if the daily was already played. */
  record: DailyRecord | null
  onStartDaily: () => void
  onPractice: () => void
}

export function StartScreen({ data, date, record, onStartDaily, onPractice }: Props) {
  const ready = data.status === 'ready'
  const buttonRef = useRef<HTMLButtonElement>(null)
  const day = dayNumber(date)
  const today = date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })

  // Focus the main button once the data is in, so Enter kicks off.
  useEffect(() => {
    if (ready) buttonRef.current?.focus()
  }, [ready, record])

  return (
    <main className="start">
      <section className="hero">
        <h1 className="hero-title">Ball Knowledge</h1>
        <p className="hero-tag">Daily Chain</p>
        <p className="hero-pitch">How long a chain can your football brain build?</p>

        {/* Once today's daily is played, its real chain replaces the example. */}
        {!record && (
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
        )}

        <p className="daily-date">
          Daily #{day} · {today}
        </p>

        {record ? (
          <section className="today-result" aria-label="Today’s result">
            <span className="today-label">Today’s chain</span>
            <p className="today-score">
              <strong>{record.score}</strong> {record.score === 1 ? 'link' : 'links'}
              {record.reason && <span className="today-ended"> · {ENDED_BY[record.reason]}</span>}
            </p>
            <ol className="today-chain">
              {record.chain.map((link, i) => (
                <li key={i}>
                  <span className="sample-kind">{KIND_LABEL[link.kind]}</span> {link.label}
                </li>
              ))}
            </ol>
            <p className="today-next">A new starting link drops at midnight.</p>
            <button ref={buttonRef} className="kickoff" onClick={onPractice} disabled={!ready}>
              {ready ? 'Practice Round' : 'Warming up…'}
            </button>
          </section>
        ) : (
          <>
            <button ref={buttonRef} className="kickoff" onClick={onStartDaily} disabled={!ready}>
              {ready ? 'Kick Off the Chain' : 'Warming up…'}
            </button>
            <button className="practice-link" onClick={onPractice} disabled={!ready}>
              or warm up with a practice round
            </button>
          </>
        )}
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
