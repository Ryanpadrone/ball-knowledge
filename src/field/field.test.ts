import { describe, expect, it } from 'vitest'
import { CAMERA_SNAP_YARDS, stepCamera } from './camera.ts'
import {
  describeYard,
  localYard,
  screenX,
  SEGMENT_YARDS,
  segmentOf,
  VIEW_W,
  VIEW_YARDS,
  visibleSegments,
  yardArrowAt,
  yardNumberAt,
} from './layout.ts'
import { drawText, hasGlyph, textWidth, type PixelTarget } from './pixelFont.ts'
import { END_ZONE_COLORS, endZoneColorFor } from './palette.ts'
import * as sprites from './sprites.ts'

describe('field layout', () => {
  it('splits the endless world into 120-yard segments', () => {
    expect(SEGMENT_YARDS).toBe(120)
    expect(segmentOf(0)).toBe(0)
    expect(segmentOf(119.9)).toBe(0)
    expect(segmentOf(120)).toBe(1)
    expect(segmentOf(1_000_000)).toBe(8333)
    expect(segmentOf(-1)).toBe(-1)
    expect(localYard(125)).toBe(5)
    expect(localYard(-1)).toBe(119)
  })

  it('paints numbers like a real field: 10 … 50 … 10', () => {
    const numbers = []
    for (let local = 0; local <= SEGMENT_YARDS; local += 5) numbers.push(yardNumberAt(local))
    expect(numbers.filter((n) => n !== null)).toEqual([10, 20, 30, 40, 50, 40, 30, 20, 10])
    expect(yardNumberAt(10)).toBeNull() // goal line
    expect(yardNumberAt(110)).toBeNull()
    expect(yardNumberAt(25)).toBeNull() // 15-yard line: no number
  })

  it('points arrows toward the nearer goal, none at midfield', () => {
    expect(yardArrowAt(20)).toBe('left') // own 10
    expect(yardArrowAt(50)).toBe('left') // own 40
    expect(yardArrowAt(60)).toBeNull() // 50
    expect(yardArrowAt(70)).toBe('right') // opp 40
    expect(yardArrowAt(100)).toBe('right') // opp 10
    expect(yardArrowAt(25)).toBeNull()
  })

  it('draws only the one or two segments on screen, at any distance', () => {
    expect(visibleSegments(0)).toEqual([0])
    expect(visibleSegments(SEGMENT_YARDS - VIEW_YARDS / 2)).toEqual([0, 1])
    expect(visibleSegments(1_000_000)).toEqual([8333])
    for (let left = 0; left < 5000; left += 37) expect(visibleSegments(left).length).toBeLessThanOrEqual(2)
  })

  it('maps world yards to whole screen pixels around the camera', () => {
    expect(screenX(50, 50)).toBe(VIEW_W / 2)
    expect(screenX(51, 50)).toBe(VIEW_W / 2 + 8)
    expect(Number.isInteger(screenX(50.33, 10))).toBe(true)
  })

  it('describes positions in broadcast words', () => {
    expect(describeYard(15)).toBe('Field 1 · own 5')
    expect(describeYard(60)).toBe('Field 1 · midfield')
    expect(describeYard(95)).toBe('Field 1 · opp 15')
    expect(describeYard(5)).toBe('Field 1 · end zone')
    expect(describeYard(115)).toBe('Field 1 · end zone')
    expect(describeYard(10_150)).toBe('Field 85 · opp 40')
  })
})

describe('end zone colors', () => {
  it('gives each field its own color, the same at both ends, then starts over', () => {
    expect(endZoneColorFor(0).name).toBe('red')
    expect(endZoneColorFor(1).name).toBe('orange')
    expect(endZoneColorFor(2).name).toBe('gold')
    expect(endZoneColorFor(END_ZONE_COLORS.length)).toBe(endZoneColorFor(0))
    expect(endZoneColorFor(-1)).toBe(END_ZONE_COLORS[END_ZONE_COLORS.length - 1])
  })

  it('never repeats a color on back-to-back fields', () => {
    for (let s = -20; s < 200; s++) expect(endZoneColorFor(s)).not.toBe(endZoneColorFor(s + 1))
  })
})

describe('camera', () => {
  it('glides toward the target without overshooting', () => {
    let x = 0
    const seen: number[] = []
    for (let i = 0; i < 30; i++) {
      x = stepCamera(x, 20, 16)
      seen.push(x)
    }
    expect(seen.every((v, i) => v <= 20 && (i === 0 || v >= seen[i - 1]))).toBe(true)
    expect(seen[0]).toBeGreaterThan(0)
    expect(x).toBeGreaterThan(19) // ~97% of the way after half a second
  })

  it('ends exactly on the target', () => {
    let x = 0
    for (let i = 0; i < 200; i++) x = stepCamera(x, 20, 16)
    expect(x).toBe(20)
  })

  it('moves the same distance per second at any frame rate', () => {
    let at60 = 0
    for (let i = 0; i < 6; i++) at60 = stepCamera(at60, 20, 1000 / 60)
    const at30 = stepCamera(stepCamera(stepCamera(0, 20, 1000 / 30), 20, 1000 / 30), 20, 1000 / 30)
    expect(at60).toBeCloseTo(at30, 6)
  })

  it('snaps for reduced motion and for very long jumps', () => {
    expect(stepCamera(0, 20, 16, true)).toBe(20)
    expect(stepCamera(0, CAMERA_SNAP_YARDS + 1, 16)).toBe(CAMERA_SNAP_YARDS + 1)
  })

  it('ignores a negative frame time', () => {
    expect(stepCamera(5, 20, -50)).toBe(5)
  })
})

describe('pixel font', () => {
  /** Collects drawn pixels so text can be checked without a canvas. */
  function capture(): PixelTarget & { pixels: Set<string> } {
    const pixels = new Set<string>()
    return {
      pixels,
      fillStyle: '',
      fillRect(x, y, w, h) {
        for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) pixels.add(`${x + i},${y + j}`)
      },
    }
  }

  it('has every character the field art uses', () => {
    for (const ch of '0123456789 BALL KNOWLEDGE DAILY CHAIN') expect(hasGlyph(ch), ch).toBe(true)
    for (const ch of 'abcdefghijklmnopqrstuvwxyz') expect(hasGlyph(ch), ch).toBe(true)
  })

  it('measures text: 3 px letters with 1 px gaps', () => {
    expect(textWidth('')).toBe(0)
    expect(textWidth('1')).toBe(3)
    expect(textWidth('10')).toBe(7)
    expect(textWidth('10', 2)).toBe(14)
  })

  it('draws whole pixels inside the measured box', () => {
    const target = capture()
    drawText(target, '40', 10, 20, '#fff', 2)
    const xs = [...target.pixels].map((p) => Number(p.split(',')[0]))
    const ys = [...target.pixels].map((p) => Number(p.split(',')[1]))
    expect(Math.min(...xs)).toBe(10)
    expect(Math.max(...xs)).toBe(10 + textWidth('40', 2) - 1)
    expect(Math.min(...ys)).toBe(20)
    expect(Math.max(...ys)).toBe(29)
  })

  it('draws an 8 with more pixels than a 1', () => {
    const one = capture()
    const eight = capture()
    drawText(one, '1', 0, 0, '#fff')
    drawText(eight, '8', 0, 0, '#fff')
    expect(eight.pixels.size).toBeGreaterThan(one.pixels.size)
  })
})

describe('sprites', () => {
  it('rejects ragged grids', () => {
    expect(() => sprites.sprite(['ab', 'abc'])).toThrow()
  })

  it('every sprite only uses colors its legend defines', () => {
    const checks: [sprites.Sprite, sprites.Legend][] = [
      [sprites.BENCH_PLAYER, sprites.HOME_LEGEND('#000')],
      [sprites.STANDING_PLAYER, sprites.AWAY_LEGEND('#000')],
      [sprites.PHOTOGRAPHER, sprites.PHOTOGRAPHER_LEGEND('#000')],
      [sprites.GOAL_POST, sprites.GOAL_POST_LEGEND],
    ]
    const target: PixelTarget = { fillStyle: '', fillRect: () => {} }
    for (const [s, legend] of checks) expect(() => sprites.drawSprite(target, s, legend, 0, 0)).not.toThrow()
  })

  it('mirrors a sprite when flipped', () => {
    const s = sprites.sprite(['ab.'])
    const drawn: string[] = []
    const target: PixelTarget = {
      fillStyle: '',
      fillRect(x) {
        drawn.push(`${this.fillStyle}@${x}`)
      },
    }
    sprites.drawSprite(target, s, { a: 'A', b: 'B' }, 0, 0, true)
    expect(drawn).toEqual(['B@1', 'A@2'])
  })
})
