import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

const BASE = 'https://github.com/nflverse/nflverse-data/releases/download'

/**
 * Fetch an nflverse release CSV as text, caching it under cacheDir.
 * Tries the gzipped file first (about 25x smaller), then the plain CSV.
 * Returns null if neither exists.
 */
export async function fetchCSV(
  cacheDir: string,
  release: string,
  name: string,
  refresh: boolean,
): Promise<string | null> {
  fs.mkdirSync(cacheDir, { recursive: true })
  const exts = ['.csv.gz', '.csv']
  const fileFor = (ext: string) => path.join(cacheDir, `${release}__${name}${ext}`)
  const read = (ext: string) => {
    const bytes = fs.readFileSync(fileFor(ext))
    return (ext === '.csv.gz' ? zlib.gunzipSync(bytes) : bytes).toString('utf8')
  }

  if (!refresh) {
    const cached = exts.find((ext) => fs.existsSync(fileFor(ext)))
    if (cached) return read(cached)
  }
  for (const ext of exts) {
    const res = await fetch(`${BASE}/${release}/${name}${ext}`)
    if (res.status === 404) continue
    if (!res.ok) throw new Error(`Download failed: ${release}/${name}${ext} (HTTP ${res.status})`)
    for (const other of exts) fs.rmSync(fileFor(other), { force: true })
    fs.writeFileSync(fileFor(ext), Buffer.from(await res.arrayBuffer()))
    return read(ext)
  }
  return null
}
