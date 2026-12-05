import * as THREE from 'three'

type Status = 'idle' | 'queued' | 'loading' | 'ready' | 'error'

interface Entry {
  url: string
  status: Status
  texture: THREE.Texture | null
  priority: number
  lastUsed: number
  listeners: Set<() => void>
}

export interface LoadProgress {
  loaded: number
  failed: number
  total: number
}

const loader = new THREE.TextureLoader()
loader.setCrossOrigin('anonymous')

export class TextureStore {
  private entries = new Map<string, Entry>()
  private queue: Entry[] = []
  private active = 0
  private readonly maxConcurrent: number
  private readonly maxReady: number
  private clock = 0
  private globalListeners = new Set<() => void>()
  private progress: LoadProgress = { loaded: 0, failed: 0, total: 0 }

  constructor(maxConcurrent = 6, maxReady = Number.POSITIVE_INFINITY) {
    this.maxConcurrent = maxConcurrent
    this.maxReady = maxReady
  }

  register(urls: string[]) {
    for (const url of urls) this.ensure(url, 1000)
    this.progress = { ...this.progress, total: this.entries.size }
    this.emitGlobal()
    this.pump()
  }

  request(url: string, priority = 100) {
    const entry = this.ensure(url, priority)
    if (priority < entry.priority) entry.priority = priority
    this.touch(entry)
    this.pump()
  }

  subscribe(url: string, callback: () => void) {
    const entry = this.ensure(url, 1000)
    entry.listeners.add(callback)
    this.touch(entry)
    return () => {
      entry.listeners.delete(callback)
    }
  }

  subscribeGlobal = (callback: () => void) => {
    this.globalListeners.add(callback)
    return () => {
      this.globalListeners.delete(callback)
    }
  }

  get(url: string): THREE.Texture | null {
    const entry = this.entries.get(url)
    if (!entry) return null
    this.touch(entry)
    return entry.texture
  }

  getStatus(url: string): Status {
    return this.entries.get(url)?.status ?? 'idle'
  }

  getProgress = () => this.progress

  private touch(entry: Entry) {
    entry.lastUsed = ++this.clock
  }

  /** Photo-sized textures are released once they fall out of the recent set. */
  private evict() {
    if (!Number.isFinite(this.maxReady)) return
    const ready = [...this.entries.values()].filter((entry) => entry.status === 'ready')
    if (ready.length <= this.maxReady) return
    ready.sort((a, b) => a.lastUsed - b.lastUsed)
    let excess = ready.length - this.maxReady
    for (const entry of ready) {
      if (excess <= 0) break
      if (entry.listeners.size > 0) continue
      entry.texture?.dispose()
      this.entries.delete(entry.url)
      excess--
    }
  }

  private ensure(url: string, priority: number): Entry {
    let entry = this.entries.get(url)
    if (!entry) {
      entry = {
        url,
        status: 'idle',
        texture: null,
        priority,
        lastUsed: 0,
        listeners: new Set(),
      }
      this.entries.set(url, entry)
      this.queue.push(entry)
      entry.status = 'queued'
    } else if (priority < entry.priority) {
      entry.priority = priority
    }
    return entry
  }

  private emitGlobal() {
    for (const listener of this.globalListeners) listener()
  }

  private notify(entry: Entry) {
    for (const listener of entry.listeners) listener()
  }

  private pump() {
    while (this.active < this.maxConcurrent && this.queue.length) {
      this.queue.sort((a, b) => a.priority - b.priority)
      const entry = this.queue.shift()
      if (!entry || entry.status !== 'queued') continue
      entry.status = 'loading'
      this.active++
      loader.load(
        entry.url,
        (texture) => {
          texture.colorSpace = THREE.SRGBColorSpace
          texture.minFilter = THREE.LinearMipmapLinearFilter
          texture.magFilter = THREE.LinearFilter
          texture.generateMipmaps = true
          texture.anisotropy = 4
          entry!.texture = texture
          entry!.status = 'ready'
          this.touch(entry!)
          this.active--
          this.progress = {
            ...this.progress,
            loaded: this.progress.loaded + 1,
          }
          this.emitGlobal()
          this.notify(entry!)
          this.evict()
          this.pump()
        },
        undefined,
        () => {
          entry!.status = 'error'
          this.active--
          this.progress = {
            ...this.progress,
            failed: this.progress.failed + 1,
          }
          this.emitGlobal()
          this.notify(entry!)
          this.pump()
        }
      )
    }
  }
}

export const thumbnails = new TextureStore(7)
export const heroes = new TextureStore(3, 6)

/** Warm the browser cache for the large version of a photo without uploading it to the GPU. */
const prefetchQueue: string[] = []
const prefetched = new Set<string>()
let prefetchActive = 0

export function prefetchPhoto(url: string) {
  if (prefetched.has(url)) return
  prefetched.add(url)
  prefetchQueue.push(url)
  pumpPrefetch()
}

function pumpPrefetch() {
  while (prefetchActive < 2 && prefetchQueue.length) {
    const url = prefetchQueue.shift()
    if (!url) continue
    prefetchActive++
    const image = new Image()
    image.onload = image.onerror = () => {
      prefetchActive--
      pumpPrefetch()
    }
    image.src = url
  }
}
