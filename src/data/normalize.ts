// Shared by the data build script and the game, so typed answers and stored
// names are always normalized the same way.

// Letters that Unicode decomposition (NFD) does not split into base + accent.
const SPECIAL_LETTERS: Record<string, string> = {
  ø: 'o',
  æ: 'ae',
  œ: 'oe',
  ß: 'ss',
  ł: 'l',
  đ: 'd',
  ð: 'd',
  þ: 'th',
}

/**
 * Lowercase, strip accents and punctuation, collapse whitespace.
 * "Ja'Marr Chase" → "jamarr chase", "Texas A&M" → "texas a and m",
 * "Abdul-Karim al-Jabbar" → "abdul karim al jabbar".
 */
export function normalizeName(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[øæœßłđðþ]/g, (c) => SPECIAL_LETTERS[c] ?? c)
    .replace(/&/g, ' and ')
    .replace(/['’‘`.]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}
