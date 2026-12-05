import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { GalleryScene } from './scene/GalleryScene'
import { COLLECTION_ALL, collections, photos } from './data'
import { CollectionBar, Hints, HoverReadout, TopBar, ZoomControls } from './ui/Chrome'
import { FocusPanel } from './ui/FocusPanel'
import { Preloader } from './ui/Preloader'
import { thumbnails } from './lib/textures'
import type { FocusOrigin, FocusState, Photo } from './types'

export default function App() {
  const [collection, setCollection] = useState(COLLECTION_ALL)
  const [query, setQuery] = useState('')
  const [focus, setFocus] = useState<FocusState | null>(null)
  const [hoveredPhoto, setHoveredPhoto] = useState<Photo | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [booted, setBooted] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const bootStart = useRef(performance.now())

  const progress = useSyncExternalStore(thumbnails.subscribeGlobal, thumbnails.getProgress)
  const deferredQuery = useDeferredValue(query)

  useEffect(() => {
    thumbnails.register(photos.map((photo) => photo.thumb))
  }, [])

  useEffect(() => {
    const onFullscreenChange = () => setIsFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange)
  }, [])

  useEffect(() => {
    if (booted) return
    const elapsed = performance.now() - bootStart.current
    const complete = progress.loaded + progress.failed
    if (progress.total > 0 && elapsed > 850 && (complete >= 42 || elapsed > 4800)) {
      setBooted(true)
    }
  }, [booted, progress])

  useEffect(() => {
    if (!focus) return
    const previous = document.title
    document.title = `${focus.photo.title} — LUMEN`
    return () => {
      document.title = previous
    }
  }, [focus?.photo.title, focus])

  const filtered = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase()
    return photos.filter((photo) => {
      if (collection !== COLLECTION_ALL && photo.collection !== collection) return false
      if (!q) return true
      return (
        photo.title.toLowerCase().includes(q) ||
        photo.author.toLowerCase().includes(q) ||
        photo.collection.toLowerCase().includes(q)
      )
    })
  }, [collection, deferredQuery])

  const immediateCount = useMemo(() => {
    const q = query.trim().toLowerCase()
    return photos.filter((photo) => {
      if (collection !== COLLECTION_ALL && photo.collection !== collection) return false
      if (!q) return true
      return (
        photo.title.toLowerCase().includes(q) ||
        photo.author.toLowerCase().includes(q) ||
        photo.collection.toLowerCase().includes(q)
      )
    }).length
  }, [collection, query])

  const browsePhotos = filtered.length ? filtered : photos
  const wallPhotos = filtered.length ? filtered : photos
  const isEmpty = filtered.length === 0

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen()
      } else {
        await document.exitFullscreen()
      }
    } catch {
      /* Fullscreen can be blocked by the browser; fail quietly. */
    }
  }, [])

  const handleOpen = useCallback(
    (photo: Photo, photoIndex: number, cellIndex: number, origin: FocusOrigin) => {
      setFocus({ photo, photoIndex, cellIndex, origin, closing: false })
      setHoveredPhoto(null)
    },
    []
  )

  const handleClosed = useCallback(() => setFocus(null), [])

  const closeFocus = useCallback(() => {
    setFocus((current) => (current && !current.closing ? { ...current, closing: true } : current))
  }, [])

  const navigateFocus = useCallback(
    (direction: number) => {
      setFocus((current) => {
        if (!current || current.closing || browsePhotos.length === 0) return current
        const nextIndex = (current.photoIndex + direction + browsePhotos.length) % browsePhotos.length
        return {
          ...current,
          photo: browsePhotos[nextIndex],
          photoIndex: nextIndex,
        }
      })
    },
    [browsePhotos]
  )

  const handleHoverPhoto = useCallback((photo: Photo | null) => setHoveredPhoto(photo), [])

  // Global keyboard orchestration.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing =
        !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)

      if (event.key === 'Escape') {
        if (focus) {
          event.preventDefault()
          closeFocus()
        } else if (typing) {
          searchRef.current?.blur()
          if (query) setQuery('')
        }
        return
      }

      if (focus) {
        if (focus.closing) return
        if (event.key === 'ArrowLeft') {
          event.preventDefault()
          navigateFocus(-1)
        } else if (event.key === 'ArrowRight') {
          event.preventDefault()
          navigateFocus(1)
        }
        return
      }

      if (typing) return

      if (event.key === '/') {
        event.preventDefault()
        searchRef.current?.focus()
        searchRef.current?.select()
      } else if (event.key.toLowerCase() === 'f') {
        event.preventDefault()
        void toggleFullscreen()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [closeFocus, focus, navigateFocus, query, toggleFullscreen])

  return (
    <div className={`app ${focus ? 'is-focused' : ''} ${isEmpty ? 'is-empty' : ''}`}>
      <div className="atmosphere" aria-hidden="true" />

      <div className="scene">
        <GalleryScene
          photos={wallPhotos}
          focus={focus}
          onOpen={handleOpen}
          onClosed={handleClosed}
          onHoverPhoto={handleHoverPhoto}
        />
      </div>

      <div className="vignette" aria-hidden="true" />
      <div className="grain" aria-hidden="true" />
      <div className="letterbox" aria-hidden="true" />

      <TopBar
        query={query}
        onQueryChange={setQuery}
        resultCount={immediateCount}
        searchRef={searchRef}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        loaded={progress.loaded}
        total={progress.total}
        failed={progress.failed}
      />

      <HoverReadout
        title={hoveredPhoto?.title}
        author={hoveredPhoto?.author}
        collection={hoveredPhoto?.collection}
      />

      <CollectionBar
        collections={collections}
        active={collection}
        onSelect={(name) => {
          setCollection(name)
          setQuery('')
        }}
        total={photos.length}
      />

      <Hints />
      <ZoomControls />

      {isEmpty && (
        <div className="empty-state">
          <span className="empty-kicker">Nothing in the field</span>
          <h2>No frames match this signal.</h2>
          <button
            type="button"
            className="empty-reset"
            onClick={() => {
              setQuery('')
              setCollection(COLLECTION_ALL)
            }}
          >
            Return to all frames
          </button>
        </div>
      )}

      {focus && (
        <FocusPanel
          focus={focus}
          total={browsePhotos.length}
          onClose={closeFocus}
          onPrev={() => navigateFocus(-1)}
          onNext={() => navigateFocus(1)}
        />
      )}

      <Preloader loaded={progress.loaded} total={progress.total} done={booted} />
    </div>
  )
}
