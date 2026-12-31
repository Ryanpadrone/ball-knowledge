import { useEffect, useReducer, useRef, useState, type FormEvent } from 'react'
import type { GameIndex } from '../game/answer.ts'
import { currentNode, LINK_SECONDS, score, usedKeys, type GameEnd, type GameState } from '../game/chainGame.ts'
import {
  canAnswer,
  clockMs,
  clockRunning,
  isOver,
  newPlay,
  playStep,
  type PlayAction,
  type PlayState,
} from '../game/phases.ts'
import { nextKinds, nodeDetail, nodeKey, nodeLabel, possibleAnswers, type Kind, type Node } from '../game/graph.ts'

const KIND_LABEL: Record<Kind, string> = {
  player: 'Player',
  team: 'Team',
  college: 'College',
  number: 'Number',
}

interface Props {
  index: GameIndex
  start: Node
  /** Shown above the starting link, e.g. "Daily #12" or "Practice". */
  title: string
  /** Called with the new state after every change (used to save the daily). */
  onChange?: (state: GameState) => void
  /** A line under the score when the run is over. */
  endNote?: string
  playAgainLabel: string
  onPlayAgain: () => void
}

export function Game({ index, start, title, onChange, endNote, playAgainLabel, onPlayAgain }: Props) {
  const { data } = index
  const [play, dispatch] = useReducer(
    (s: PlayState, a: PlayAction) => playStep(index, s, a),
    start,
    (s) => newPlay(s, Date.now()),
  )
  const state = play.game
  const { phase, animation } = play
  const [text, setText] = useState('')
  const [now, setNow] = useState(() => Date.now())
  const inputRef = useRef<HTMLInputElement>(null)

  // Clock: re-render 10 times a second and let the game check for a timeout
  // (and for animations that overran their safety limit).
  useEffect(() => {
    if (phase === 'results') return
    const id = setInterval(() => {
      const t = Date.now()
      setNow(t)
      dispatch({ type: 'tick', now: t })
    }, 100)
    return () => clearInterval(id)
  }, [phase])

  // Animations: none are drawn yet (see the redesign issues), so each one
  // reports itself finished right away. Real animations will report when done.
  useEffect(() => {
    if (animation) dispatch({ type: 'animationDone', id: animation.id, now: Date.now() })
  }, [animation])

  // Report every new link and the end of the run. Ticks don't change the state
  // object unless something happened, so this doesn't fire 10 times a second.
  useEffect(() => {
    onChange?.(state)
  }, [state.chain.length, state.status]) // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the cursor in the answer box while playing.
  useEffect(() => {
    if (phase === 'answering') inputRef.current?.focus()
  }, [phase, state.chain.length])

  // While picking, number keys 1–9 choose an option.
  useEffect(() => {
    if (phase !== 'picking') return
    const onKey = (e: KeyboardEvent) => {
      const option = state.options[Number(e.key) - 1]
      if (option) dispatch({ type: 'pick', node: option, now: Date.now() })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, state.options])

  function submit(e: FormEvent) {
    e.preventDefault()
    // During an animation the typed text is kept for when the input is ready.
    if (!canAnswer(play)) return
    dispatch({ type: 'answer', text, now: Date.now() })
    setText('')
  }

  const current = currentNode(state)
  const msLeft = clockMs(play, now)
  const over = isOver(play)
  const secondsLeft = Math.ceil(msLeft / 1000)
  const fraction = msLeft / (LINK_SECONDS * 1000)

  return (
    <main className="game">
      <section className="panel current-link">
        <span className="label">
          {title} · {state.chain.length === 1 ? 'Starting link' : 'Current link'}
        </span>
        <span className="link-value">{nodeLabel(data, current)}</span>
        <span className="link-kind">
          {current.kind === 'player' ? nodeDetail(data, current) : KIND_LABEL[current.kind]}
        </span>
        {!over && <p className="prompt">{promptFor(current.kind)}</p>}
      </section>

      {!over && (
        <div className="timer" aria-label={`${secondsLeft} seconds left`}>
          <div
            className={`timer-bar${secondsLeft <= 5 ? ' urgent' : ''}${clockRunning(play) ? '' : ' paused'}`}
            style={{ width: `${fraction * 100}%` }}
          />
        </div>
      )}

      {(phase === 'intro' || phase === 'answering' || phase === 'gaining') && (
        <form className="answer" onSubmit={submit}>
          <input
            ref={inputRef}
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={placeholderFor(current.kind)}
            aria-label="Your answer"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
          />
          <button type="submit" disabled={!canAnswer(play)}>
            Submit
          </button>
        </form>
      )}

      {phase === 'answering' && state.suggestions.length > 0 && (
        <section className="did-you-mean" aria-live="polite">
          <span>
            We don’t know “{state.suggestedFor}”. Did you mean
          </span>
          {state.suggestions.map((name, i) => (
            <span key={name}>
              <button
                className="suggestion"
                onClick={() => dispatch({ type: 'answer', text: name, now: Date.now() })}
              >
                {name}
              </button>
              {i < state.suggestions.length - 1 ? (i === state.suggestions.length - 2 ? ' or ' : ', ') : '?'}
            </span>
          ))}
        </section>
      )}

      {phase === 'picking' && (
        <section className="panel picker" aria-live="polite">
          <span className="label">Which one did you mean? (clock paused)</span>
          <div className="options">
            {state.options.map((option, i) => (
              <button
                key={nodeKey(option)}
                className="option"
                onClick={() => dispatch({ type: 'pick', node: option, now: Date.now() })}
              >
                <span className="option-key">{i < 9 ? i + 1 : ''}</span>
                <span className="option-name">{nodeLabel(data, option)}</span>
                <span className="option-detail">{nodeDetail(data, option)}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {phase === 'results' && state.end && (
        <section className="panel game-over" aria-live="assertive">
          <span className="label">Game over</span>
          <p className="end-reason">{endMessage(index, state, state.end)}</p>
          <p className="final-score">
            Score: <strong>{score(state)}</strong> {score(state) === 1 ? 'link' : 'links'}
          </p>
          {endNote && <p className="end-note">{endNote}</p>}
          <Suggestions index={index} state={state} />
          <button className="play-again" onClick={onPlayAgain} autoFocus>
            {playAgainLabel}
          </button>
        </section>
      )}

      <div className="status">
        <span>{over ? '—' : `${secondsLeft}s`}</span>
        <span>Score: {score(state)}</span>
      </div>

      <section className="panel chain">
        <span className="label">Your chain</span>
        <ol className="chain-list">
          {state.chain.map((node, i) => (
            <li key={nodeKey(node)}>
              <span className="chain-kind">{KIND_LABEL[node.kind]}</span> {nodeLabel(data, node)}
              {i === 0 && <span className="chain-start"> (start)</span>}
            </li>
          ))}
        </ol>
      </section>
    </main>
  )
}

function Suggestions({ index, state }: { index: GameIndex; state: GameState }) {
  const suggestions = possibleAnswers(index.data, currentNode(state), usedKeys(state))
  if (suggestions.length === 0) return <p className="suggestions">There were no unused links left from here.</p>
  return (
    <p className="suggestions">
      You could have said: {suggestions.map((n) => nodeLabel(index.data, n)).join(', ')}
    </p>
  )
}

function promptFor(kind: Kind): string {
  if (kind === 'player') return 'Name a team, college or jersey number for this player.'
  if (kind === 'team') return 'Name a player who was on this team.'
  if (kind === 'college') return 'Name a player who went to this college.'
  return 'Name a player who wore this number.'
}

function placeholderFor(kind: Kind): string {
  return nextKinds(kind).includes('player') ? 'Player name…' : 'Team, college or number…'
}

function endMessage(index: GameIndex, state: GameState, end: GameEnd): string {
  const { data } = index
  const current = nodeLabel(data, currentNode(state))
  const input = `“${end.input?.trim()}”`
  switch (end.reason) {
    case 'timeout':
      return 'Time’s up!'
    case 'unknown':
      return `${input} isn’t a player, team, college or number we know.`
    case 'repeat':
      return `${end.matches[0] ? nodeLabel(data, end.matches[0]) : input} is already in your chain.`
    case 'wrong-kind':
      return currentNode(state).kind === 'player'
        ? `${input} is a player. After a player, name a team, college or number.`
        : `After a ${currentNode(state).kind}, you need a player. Teams, colleges and numbers only connect through players.`
    case 'no-link': {
      const only = end.matches.length === 1 ? nodeLabel(data, end.matches[0]) : input
      return `${only} isn’t linked to ${current}.`
    }
  }
}
