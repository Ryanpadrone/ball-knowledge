import { useEffect, useRef, useState } from 'react'
import { FieldRenderer } from './renderer.ts'
import { FieldStage, type FrameInfo } from './FieldStage.tsx'
import { describeYard, END_ZONE_YARDS, SEGMENT_YARDS } from './layout.ts'

// Dev-only test page for the pixel field (open /?field while `npm run dev`
// is running). Not part of the game: it exists to check the art, scrolling and
// speed before the field goes into the game screen.

const START = END_ZONE_YARDS + 5 // a typical catch spot: own 5

export default function FieldDevPage() {
  const [target, setTarget] = useState(START)
  const [auto, setAuto] = useState(false)
  const [speed, setSpeed] = useState(12) // yards per second
  const [excitement, setExcitement] = useState(0.3)
  const [stats, setStats] = useState({ fps: 0, drawMs: 0, camera: START })
  const [bench, setBench] = useState('')
  const frames = useRef<FrameInfo[]>([])

  // Auto-run: move the target forward continuously.
  useEffect(() => {
    if (!auto) return
    let last = performance.now()
    let id = requestAnimationFrame(function step(now) {
      const dt = Math.min(100, now - last)
      last = now
      setTarget((t) => t + (speed * dt) / 1000)
      id = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(id)
  }, [auto, speed])

  // Update the readout 4 times a second.
  useEffect(() => {
    const id = setInterval(() => {
      const list = frames.current
      frames.current = []
      if (list.length === 0) return
      const avgDt = list.reduce((a, f) => a + f.dtMs, 0) / list.length
      const avgDraw = list.reduce((a, f) => a + f.drawMs, 0) / list.length
      setStats({ fps: Math.round(1000 / avgDt), drawMs: avgDraw, camera: list[list.length - 1].cameraYard })
    }, 250)
    return () => clearInterval(id)
  }, [])

  // Arrow keys move 5 yards (Shift: 20).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const step = e.shiftKey ? 20 : 5
      if (e.key === 'ArrowRight') setTarget((t) => t + step)
      if (e.key === 'ArrowLeft') setTarget((t) => t - step)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  /** Draw 2,000 frames at scattered positions, far down the field too, and time them. */
  function runBenchmark() {
    const renderer = new FieldRenderer()
    const n = 2000
    const start = performance.now()
    for (let i = 0; i < n; i++) renderer.draw({ cameraYard: (i * 7919) % 1_000_000, timeMs: i * 16, excitement: i % 2 })
    const ms = (performance.now() - start) / n
    setBench(`${n} frames: ${ms.toFixed(3)} ms per frame (budget at 60 fps: 16.7 ms)`)
  }

  return (
    <div className="field-dev">
      <h1 className="field-dev-title">Field test page</h1>
      <FieldStage cameraYard={target} excitement={excitement} onFrame={(f) => frames.current.push(f)} />

      <p className="field-dev-readout" data-testid="readout">
        {describeYard(stats.camera)} · yard {stats.camera.toFixed(1)} · {stats.fps} fps · draw {stats.drawMs.toFixed(2)} ms
      </p>

      <div className="field-dev-controls">
        <button onClick={() => setTarget((t) => t - 5)}>◀ 5 yd</button>
        <button onClick={() => setTarget((t) => t + 5)}>5 yd ▶</button>
        <button onClick={() => setTarget((t) => t + 20)}>Big gain +20</button>
        <button onClick={() => setTarget((t) => t + SEGMENT_YARDS)}>Next field +120</button>
        <button onClick={() => setTarget((t) => t + 10_000)}>+10,000 yd</button>
        <button onClick={() => setTarget(START)}>Reset</button>
        <button onClick={() => setAuto((a) => !a)} aria-pressed={auto}>
          {auto ? 'Stop auto-run' : 'Auto-run'}
        </button>
        <label>
          Speed {speed} yd/s
          <input type="range" min={1} max={60} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} />
        </label>
        <label>
          Crowd {Math.round(excitement * 100)}%
          <input type="range" min={0} max={100} value={excitement * 100} onChange={(e) => setExcitement(Number(e.target.value) / 100)} />
        </label>
        <button onClick={runBenchmark}>Benchmark</button>
      </div>
      {bench && <p className="field-dev-readout" data-testid="bench">{bench}</p>}
      <p className="field-dev-help">Arrow keys move 5 yards (Shift: 20).</p>
    </div>
  )
}
