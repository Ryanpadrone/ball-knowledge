import { useEffect, useRef } from 'react'
import { stepCamera } from './camera.ts'
import { FieldRenderer } from './renderer.ts'

export interface FrameInfo {
  /** Time since the previous frame (ms). */
  dtMs: number
  /** Time spent drawing this frame (ms). */
  drawMs: number
  /** Where the camera is now (yards), after easing. */
  cameraYard: number
}

interface Props {
  /** Where the camera should be (world yards at screen center). It glides there. */
  cameraYard: number
  /** Crowd energy, 0 (quiet) to 1 (wild). */
  excitement?: number
  /** Called after every frame (for the dev page's FPS meter). */
  onFrame?: (info: FrameInfo) => void
  className?: string
}

/**
 * The pixel-art field as a React component: a canvas redrawn every animation
 * frame while it's on screen. Props are read on the next frame, so changing
 * them doesn't restart anything.
 */
export function FieldStage({ cameraYard, excitement = 0.3, onFrame, className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const latest = useRef({ cameraYard, excitement, onFrame })

  useEffect(() => {
    latest.current = { cameraYard, excitement, onFrame }
  })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const renderer = new FieldRenderer()
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let camera = latest.current.cameraYard
    let last = performance.now()
    let frame = 0

    // Match the canvas to its on-screen size in device pixels, so the
    // upscaled art pixels are as even as the screen allows.
    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = window.devicePixelRatio || 1
      canvas.width = Math.max(1, Math.round(rect.width * dpr))
      canvas.height = Math.max(1, Math.round(rect.height * dpr))
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)

    const loop = (now: number) => {
      const dtMs = Math.min(100, now - last) // a background tab shouldn't cause a giant jump
      last = now
      const { cameraYard: target, excitement: energy, onFrame: report } = latest.current
      camera = stepCamera(camera, target, dtMs, reducedMotion.matches)
      const start = performance.now()
      renderer.draw({ cameraYard: camera, timeMs: now, excitement: reducedMotion.matches ? Math.min(energy, 0.1) : energy })
      renderer.present(canvas)
      report?.({ dtMs, drawMs: performance.now() - start, cameraYard: camera })
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [])

  return <canvas ref={canvasRef} className={`field-stage ${className ?? ''}`} role="img" aria-label="Football field" />
}
