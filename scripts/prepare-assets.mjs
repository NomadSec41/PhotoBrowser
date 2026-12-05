import { mkdir, writeFile, access, rm } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const ROOT = path.resolve(import.meta.dirname, '..')
const THUMB_DIR = path.join(ROOT, 'public/photos/thumb')
const FULL_DIR = path.join(ROOT, 'public/photos/full')
const DATA_DIR = path.join(ROOT, 'src/data')

// Curated pool of Lorem Picsum / Unsplash photographs: landscape, architecture,
// texture, night, and human moments. Hand-picked for a cinematic, varied wall.
const SELECTED_IDS = [
  // — sheet 0 —
  10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 23, 24, 27, 28, 29, 33, 38, 41, 43, 44,
  45, 46, 47, 49, 50, 54, 55, 57, 58, 62, 64, 66, 68, 69, 70, 71, 74, 76, 77, 79,
  // — sheet 1 —
  84, 85, 89, 90, 93, 94, 95, 100, 106, 107, 108, 109, 112, 114, 116, 117, 118, 120,
  121, 122, 124, 125, 126, 127, 128, 132, 134, 136, 142, 144, 147, 149, 151, 152, 153,
  155, 158, 159, 162, 164,
  // — sheet 2 —
  166, 167, 168, 170, 171, 173, 177, 179, 182, 184, 187, 188, 190, 191, 192, 193, 195,
  197, 198, 202, 203, 206, 210, 211, 213, 217, 219, 220, 227, 228, 231, 233, 235, 237,
  239, 242, 244, 247, 249, 251,
  // — sheet 3 —
  254, 255, 257, 258, 259, 261, 265, 266, 267, 273, 275, 276, 277, 278, 279, 283, 284,
  287, 289, 293, 296, 301, 302, 306, 307, 310, 313, 314, 316, 317, 320, 322, 323, 324,
  326, 327, 330, 333, 335, 338,
  // — sheet 4 —
  339, 343, 344, 348, 349, 350, 351, 352, 353, 354, 357, 358, 360, 361, 362, 368, 369,
  372, 374, 377, 381, 383, 384, 385, 386, 387, 388, 392, 393, 396, 397, 400, 401, 404,
  406, 408, 411, 412, 413, 421,
]

const TITLES = [
  'Silent Meridian', 'After the Rain', 'Low Tide', 'Distant Signal', 'The Long Way Down',
  'First Light', 'Salt & Stone', 'A Quiet Place', 'North of Nowhere', 'Soft Collapse',
  'Blue Hour', 'Paper Moon', 'Between Tides', 'The Weight of Light', 'Evening Study',
  'Somewhere Familiar', 'Still Water', 'Violet Hour', 'Open Field', 'The Last Frame',
  'Drift', 'Terrain I', 'Terrain II', 'Fault Line', 'Slow Exposure',
  'Neon Memory', 'Interior / Exterior', 'The Clearing', 'Half Moon Bay', 'Cold Front',
  'Untitled (Window)', 'Atlas', 'Grain', 'Surface Tension', 'A Place to Begin',
  'Dust & Chrome', 'Parallel Lines', 'The Quiet Room', 'Return to Form', 'Golden Section',
  'Nocturne', 'Understory', 'Sky Study', 'The Approach', 'Sea Change',
  'Counterweight', 'Margin Notes', 'Blurred Boundary', 'The Space Between', 'Found Object',
  'Red Shift', 'Threshold', 'Passage', 'An Endless Summer', 'Concrete & Sky',
  'Wayfinding', 'Night Swim', 'Weather Report', 'The View From Here', 'Static',
  'Lost Highway', 'Field Recordings', 'Soft Focus', 'The Back Road', 'Halflight',
  'Tectonic', 'Blue Ridge', 'A Slow Departure', 'Chromatic Drift', 'Quiet Geometry',
  'Arc', 'Signal / Noise', 'The Bend', 'Golden Hour', 'Still Life with Sun',
  'Liminal', 'Untethered', 'Low Country', 'Second Nature', 'The Middle Distance',
  'After Image', 'Open Water', 'Earthbound', 'The Crossing', 'Glass House',
  'Murmur', 'Undertow', 'High Desert', 'Fading West', 'First Snow',
  'The Interior', 'Light Leak', 'New Terrain', 'Pale Blue', 'Vanishing Point',
  'Slow Motion', 'Edge of Frame', 'The Orchard', 'Overcast', 'Somewhere in Between',
  'Sundown', 'Waterline', 'The Other Side', 'Wildflower', 'Borrowed Light',
  'Coastal Route', 'New Moon', 'Foreign Country', 'The Deep End', 'Morning Pages',
  'Silt', 'Northbound', 'Soft Machine', 'Room Tone', 'The Grand Tour',
  'Analog', 'Sightline', 'Between Storms', 'Out of Season', 'Everything, Briefly',
  'Salt Flats', 'The Weight of Water', 'Folded Light', 'Plain Air', 'Weather Systems',
  'Long Division', 'Near Distance', 'Field Notes', 'Magnetic North', 'The Underpass',
  'Nightjar', 'White Noise', 'Stone & Sky', 'The Jetty', 'Hollow Light',
  'Still Air', 'Wandering Line', 'Cold Comfort', 'The Lookout', 'Sea Glass',
  'Faint Constellations', 'Old Growth', 'The Fen', 'Slate', 'Half Light',
  'New Weather', 'Skyline Study', 'The Green Room', 'Silver Lining', 'After hours',
  'Tidal', 'The Palisades', 'Shore Leave', 'Borrowed Time', 'The Far Field',
  'Day for Night', 'Wilderness', 'The Overlook', 'Paper Sky', 'Dust',
  'Slow River', 'The Orchard II', 'In Passing', 'Parallel', 'Soft Landing',
  'The Quiet Hours', 'Melt', 'Nightfall', 'Vantage', 'The Coast Road',
  'Waves & Particles', 'The Sanctuary', 'Undergrowth', 'Signal Fire', 'Long Exposure',
  'First Frost', 'The Last Light', 'Elsewhere', 'Open Sky', 'Between Us',
  'Summerland', 'The Backcountry', 'Low Light', 'Half Remembered', 'The Clearing II',
  'Composure', 'Little Infinity', 'Lumen', 'Evening Standard', 'The Long View',
  'New Horizon', 'Stillness', 'Rainshadow', 'The Verge', 'Anywhere But Here',
  'Tide Pool', 'Weathering', 'The Getaway', 'Slow Bloom', 'Night Drive',
  'Arc II', 'Warm Static', 'The Ridge', 'Coastline', 'The Final Frame',
  'Some Other Morning', 'Blue Field', 'Distant Shores', 'Chromatic Field', 'The Quiet Arc',
  'Soft Horizon', 'Afterglow', 'Nocturnal', 'The Divide', 'Sea Level',
  'Borrowed Space', 'The Approach II', 'Low Country II', 'Ambient Light', 'Arcadia',
  'The Elsewhere', 'Silver Water', 'Nightfall II', 'The Reach', 'Last Known Light',
]

const COLLECTION_NAMES = ['Field Notes', 'Chroma Study', 'Night Signals', 'Quiet Geometry']

function rgbToHsl({ r, g, b }) {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const l = (max + min) / 2
  let h = 0
  let s = 0
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    switch (max) {
      case rn: h = (gn - bn) / d + (gn < bn ? 6 : 0); break
      case gn: h = (bn - rn) / d + 2; break
      default: h = (rn - gn) / d + 4
    }
    h /= 6
  }
  return { h, s, l }
}

async function exists(file) {
  try { await access(file); return true } catch { return false }
}

async function download(url, dest, attempt = 0) {
  try {
    const res = await fetch(url, { redirect: 'follow' })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const buf = Buffer.from(await res.arrayBuffer())
    await writeFile(dest, buf)
    return buf
  } catch (err) {
    if (attempt >= 4) throw err
    await new Promise(r => setTimeout(r, 600 * (attempt + 1)))
    return download(url, dest, attempt + 1)
  }
}

async function getList(page) {
  const res = await fetch(`https://picsum.photos/v2/list?page=${page}&limit=100`)
  if (!res.ok) throw new Error(`list failed ${res.status}`)
  return res.json()
}

async function main() {
  await rm(THUMB_DIR, { recursive: true, force: true })
  await rm(FULL_DIR, { recursive: true, force: true })
  await mkdir(THUMB_DIR, { recursive: true })
  await mkdir(FULL_DIR, { recursive: true })
  await mkdir(DATA_DIR, { recursive: true })

  console.log('Fetching photo index…')
  const pages = await Promise.all([1, 2, 3, 4, 5, 6].map(getList))
  const byId = new Map(pages.flat().map(p => [String(p.id), p]))

  const chosen = SELECTED_IDS.map(id => byId.get(String(id))).filter(Boolean)
  if (chosen.length !== SELECTED_IDS.length) {
    console.warn(`Missing ${SELECTED_IDS.length - chosen.length} ids from the index.`)
  }
  const photos = []
  const queue = [...chosen]
  const workers = Math.min(6, queue.length)

  async function worker() {
    while (queue.length) {
      const item = queue.shift()
      const idx = chosen.indexOf(item)
      const num = String(idx + 1).padStart(3, '0')
      const thumbPath = path.join(THUMB_DIR, `${num}.jpg`)
      const fullPath = path.join(FULL_DIR, `${num}.jpg`)

      try {
        if (!(await exists(fullPath))) {
          await download(`https://picsum.photos/id/${item.id}/1280/853`, fullPath)
        }
        if (!(await exists(thumbPath))) {
          await sharp(fullPath)
            .resize(320, 213, { fit: 'cover', position: 'centre' })
            .jpeg({ quality: 82, mozjpeg: true })
            .toFile(thumbPath)
        }

        const { data } = await sharp(fullPath)
          .resize(1, 1, { fit: 'cover' })
          .removeAlpha()
          .raw()
          .toBuffer({ resolveWithObject: true })
        const sample = await sharp(fullPath)
          .resize(3, 3, { fit: 'cover' })
          .removeAlpha()
          .raw()
          .toBuffer()
        const avg = { r: data[0], g: data[1], b: data[2] }
        const { s, l } = rgbToHsl(avg)
        const palette = []
        for (let i = 0; i < 9; i += 3) {
          palette.push(`#${[sample[i], sample[i + 1], sample[i + 2]].map(v => v.toString(16).padStart(2, '0')).join('')}`)
        }

        photos.push({
          id: String(idx + 1).padStart(3, '0'),
          seedId: item.id,
          title: TITLES[idx % TITLES.length],
          author: item.author,
          source: item.url,
          src: `photos/full/${num}.jpg`,
          thumb: `photos/thumb/${num}.jpg`,
          width: 1280,
          height: 853,
          color: `#${[avg.r, avg.g, avg.b].map(v => v.toString(16).padStart(2, '0')).join('')}`,
          palette,
          _s: s,
          _l: l,
        })
        process.stdout.write(`  ${photos.length}/${chosen.length} #${item.id}\n`)
      } catch (err) {
        console.error(`\n  ! skipped ${item.id}: ${err.message}`)
      }
    }
  }

  await Promise.all(Array.from({ length: workers }, () => worker()))
  photos.sort((a, b) => a.id.localeCompare(b.id))

  // Balance the four curatorial rooms by tonal and chromatic character.
  const night = new Set(
    [...photos].sort((a, b) => a._l - b._l).slice(0, Math.round(photos.length * 0.17)).map(p => p.id)
  )
  const nonNight = photos.filter(p => !night.has(p.id)).sort((a, b) => b._s - a._s)
  const chroma = new Set(nonNight.slice(0, Math.round(photos.length * 0.2)).map(p => p.id))
  const rest = photos.filter(p => !night.has(p.id) && !chroma.has(p.id)).sort((a, b) => a._s - b._s)
  const quiet = new Set(rest.slice(0, Math.round(photos.length * 0.22)).map(p => p.id))

  for (const p of photos) {
    p.collection = night.has(p.id)
      ? 'Night Signals'
      : chroma.has(p.id)
        ? 'Chroma Study'
        : quiet.has(p.id)
          ? 'Quiet Geometry'
          : 'Field Notes'
    delete p._s
    delete p._l
  }

  const collections = COLLECTION_NAMES.map(name => ({
    name,
    count: photos.filter(p => p.collection === name).length,
  }))
  console.log('Collections:', collections.map(c => `${c.name} (${c.count})`).join(', '))

  await writeFile(
    path.join(DATA_DIR, 'photos.json'),
    JSON.stringify({ photos, collections, generatedAt: new Date().toISOString() }, null, 2)
  )
  console.log(`Wrote ${photos.length} photos.`)
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
