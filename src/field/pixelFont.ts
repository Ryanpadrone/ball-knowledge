// A 3×5 bitmap font for text painted on the field (yard numbers, end zones,
// stadium boards). Drawn pixel by pixel, so it stays perfectly crisp.
// (The HTML scoreboard uses the Press Start 2P web font instead.)

export const GLYPH_W = 3
export const GLYPH_H = 5

const GLYPHS: Record<string, string> = {
  '0': '111 101 101 101 111',
  '1': '010 110 010 010 111',
  '2': '111 001 111 100 111',
  '3': '111 001 111 001 111',
  '4': '101 101 111 001 001',
  '5': '111 100 111 001 111',
  '6': '111 100 111 101 111',
  '7': '111 001 001 010 010',
  '8': '111 101 111 101 111',
  '9': '111 101 111 001 111',
  A: '010 101 111 101 101',
  B: '110 101 110 101 110',
  C: '011 100 100 100 011',
  D: '110 101 101 101 110',
  E: '111 100 110 100 111',
  F: '111 100 110 100 100',
  G: '011 100 101 101 011',
  H: '101 101 111 101 101',
  I: '111 010 010 010 111',
  J: '001 001 001 101 010',
  K: '101 101 110 101 101',
  L: '100 100 100 100 111',
  M: '101 111 111 101 101',
  N: '110 101 101 101 101',
  O: '010 101 101 101 010',
  P: '110 101 110 100 100',
  Q: '010 101 101 110 011',
  R: '110 101 110 101 101',
  S: '011 100 010 001 110',
  T: '111 010 010 010 010',
  U: '101 101 101 101 111',
  V: '101 101 101 101 010',
  W: '101 101 111 111 101',
  X: '101 101 010 101 101',
  Y: '101 101 010 010 010',
  Z: '111 001 010 100 111',
  ' ': '000 000 000 000 000',
  '-': '000 000 111 000 000',
  '.': '000 000 000 000 010',
  '!': '010 010 010 000 010',
  '#': '101 111 101 111 101',
  ':': '000 010 000 010 000',
  "'": '010 010 000 000 000',
}

/** Each glyph as rows of booleans (parsed once). */
const BITMAPS = new Map(
  Object.entries(GLYPHS).map(([ch, rows]) => [ch, rows.split(' ').map((row) => [...row].map((b) => b === '1'))]),
)

export function hasGlyph(ch: string): boolean {
  return BITMAPS.has(ch.toUpperCase())
}

/** Width in pixels of `text` at `scale` (1px gap between letters). */
export function textWidth(text: string, scale = 1): number {
  return text.length === 0 ? 0 : (text.length * (GLYPH_W + 1) - 1) * scale
}

/** Anything with fillStyle + fillRect: a canvas context, or a fake in tests. */
export interface PixelTarget {
  fillStyle: string | CanvasGradient | CanvasPattern
  fillRect(x: number, y: number, w: number, h: number): void
}

/** Draws `text` with its top-left corner at (x, y). Unknown characters draw as spaces. */
export function drawText(ctx: PixelTarget, text: string, x: number, y: number, color: string, scale = 1): void {
  ctx.fillStyle = color
  let cx = x
  for (const ch of text.toUpperCase()) {
    const bitmap = BITMAPS.get(ch)
    if (bitmap) {
      for (let row = 0; row < GLYPH_H; row++) {
        for (let col = 0; col < GLYPH_W; col++) {
          if (bitmap[row][col]) ctx.fillRect(cx + col * scale, y + row * scale, scale, scale)
        }
      }
    }
    cx += (GLYPH_W + 1) * scale
  }
}
