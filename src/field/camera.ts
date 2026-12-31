// The camera follows a target position along the field (in yards) with a
// smooth ease-out, so moves glide instead of jumping. Pure, so it's testable.

/** How quickly the camera catches up (ms for ~63% of the remaining distance). */
export const CAMERA_EASE_MS = 140
/** Jumps farther than this snap instead of scrolling (e.g. a new run). */
export const CAMERA_SNAP_YARDS = 150

export function stepCamera(current: number, target: number, dtMs: number, reducedMotion = false): number {
  const gap = target - current
  if (reducedMotion || Math.abs(gap) > CAMERA_SNAP_YARDS || Math.abs(gap) < 0.005) return target
  return current + gap * (1 - Math.exp(-Math.max(0, dtMs) / CAMERA_EASE_MS))
}
