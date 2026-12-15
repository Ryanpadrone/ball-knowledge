import './App.css'

// Placeholder layout for the Daily Chain. Real data, validation, the timer
// and the daily seed come in later build steps (see CLAUDE.md).
function App() {
  return (
    <div className="app">
      <header className="header">
        <h1>Ball Knowledge</h1>
        <p className="tagline">Daily Chain · build the longest football chain you can</p>
      </header>

      <main className="game">
        <section className="panel start-link">
          <span className="label">Today's starting link</span>
          <span className="link-value">—</span>
        </section>

        <section className="panel chain">
          <span className="label">Your chain</span>
          <ol className="chain-list">
            <li className="empty">No links yet</li>
          </ol>
        </section>

        <form className="answer" onSubmit={(e) => e.preventDefault()}>
          <input
            type="text"
            placeholder="Name a team, player, college or number…"
            aria-label="Your answer"
            disabled
          />
          <button type="submit" disabled>
            Submit
          </button>
        </form>

        <div className="status">
          <span>Timer: 20s</span>
          <span>Score: 0</span>
        </div>
      </main>

      <footer className="footer">Coming soon: daily puzzle, timer, share card</footer>
    </div>
  )
}

export default App
