import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const OUT = '/tmp/candidates'
await mkdir(OUT, { recursive: true })

const pages = [1, 2, 3, 4, 5, 6]
const all = []
for (const page of pages) {
  const res = await fetch(`https://picsum.photos/v2/list?page=${page}&limit=100`)
  const list = await res.json()
  all.push(...list)
}
console.log('total', all.length)
const meta = []
const queue = all.slice()
async function worker() {
  while (queue.length) {
    const p = queue.shift()
    const dest = path.join(OUT, `${p.id}.jpg`)
    try {
      const existing = await sharp(dest).metadata().catch(() => null)
      if (!existing) {
        const res = await fetch(`https://picsum.photos/id/${p.id}/220/147`)
        if (!res.ok) throw new Error(String(res.status))
        await writeFile(dest, Buffer.from(await res.arrayBuffer()))
      }
      meta.push(p)
    } catch (e) {
      console.log('skip', p.id, e.message)
    }
  }
}
await Promise.all(Array.from({ length: 8 }, worker))

const ordered = all.filter(p => meta.find(m => m.id === p.id))
await writeFile(path.join(OUT, 'index.json'), JSON.stringify(ordered, null, 2))

const COLS = 10
const ROWS = 8
const CW = 192
const CH = 128
for (let sheet = 0; sheet < Math.ceil(ordered.length / (COLS * ROWS)); sheet++) {
  const slice = ordered.slice(sheet * COLS * ROWS, (sheet + 1) * COLS * ROWS)
  const comps = []
  for (let i = 0; i < slice.length; i++) {
    const p = slice[i]
    const buf = await sharp(path.join(OUT, `${p.id}.jpg`)).resize(CW - 8, CH - 24, { fit: 'cover' }).toBuffer()
    comps.push({ input: buf, left: (i % COLS) * CW + 4, top: Math.floor(i / COLS) * CH + 4 })
  }
  const labels = slice.map((p, i) => {
    const x = (i % COLS) * CW + 6
    const y = Math.floor(i / COLS) * CH + 6
    return `<rect x="${x}" y="${y}" width="${String(p.id).length * 8 + 12}" height="16" rx="2" fill="#000" opacity="0.72"/><text x="${x + 5}" y="${y + 12}" fill="#9ff" font-family="monospace" font-size="11">${p.id}</text>`
  }).join('')
  const header = Buffer.from(`<svg width="${COLS * CW}" height="18"><rect width="100%" height="100%" fill="#000"/><text x="6" y="13" fill="#888" font-family="monospace" font-size="11">sheet ${sheet} · cols left→right, rows top→bottom</text></svg>`)
  const height = Math.ceil(slice.length / COLS) * CH
  await sharp({ create: { width: COLS * CW, height, channels: 3, background: '#0a0a0a' } })
    .composite([{ input: header, left: 0, top: 0 }, ...comps, { input: Buffer.from(`<svg width="${COLS * CW}" height="${height}">${labels}</svg>`), left: 0, top: 0 }])
    .jpeg({ quality: 80 })
    .toFile(`/tmp/sheet-${sheet}.jpg`)
}
console.log('sheets done')
