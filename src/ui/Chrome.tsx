import type { RefObject } from 'react'
import { sceneControls } from '../lib/controls'
import type { CollectionInfo } from '../types'
import {
  CloseIcon,
  ExitFullscreenIcon,
  FullscreenIcon,
  MinusIcon,
  PlusIcon,
  SearchIcon,
  Spark,
} from './Icons'

interface TopBarProps {
  query: string
  onQueryChange: (value: string) => void
  resultCount: number
  searchRef: RefObject<HTMLInputElement | null>
  isFullscreen: boolean
  onToggleFullscreen: () => void
  loaded: number
  total: number
  failed: number
}

export function TopBar({
  query,
  onQueryChange,
  resultCount,
  searchRef,
  isFullscreen,
  onToggleFullscreen,
  loaded,
  total,
  failed,
}: TopBarProps) {
  const loading = total === 0 || loaded + failed < total
  return (
    <header className="chrome topbar">
      <div className="brand">
        <span className="brand-mark">
          <Spark size={19} />
        </span>
        <span className="brand-copy">
          <span className="brand-name">LUMEN</span>
          <span className="brand-sub">Infinite visual field</span>
        </span>
      </div>

      <div className={`search ${query ? 'has-query' : ''}`}>
        <SearchIcon size={14} className="search-icon" />
        <input
          ref={searchRef}
          type="text"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Search the field"
          aria-label="Search photographs by title, author or collection"
          spellCheck={false}
          autoComplete="off"
        />
        {query ? (
          <>
            <span className="search-count" aria-live="polite">
              {resultCount === 0 ? 'no frames' : `${String(resultCount).padStart(3, '0')} frames`}
            </span>
            <button
              type="button"
              className="search-clear"
              aria-label="Clear search"
              onClick={() => onQueryChange('')}
            >
              <CloseIcon size={12} />
            </button>
          </>
        ) : (
          <span className="search-hint">/</span>
        )}
      </div>

      <div className="top-actions">
        <div className={`load-status ${loading ? 'is-loading' : ''}`}>
          <span className="load-dot" />
          <span>
            {loading
              ? `Loading ${String(Math.min(total, loaded + failed)).padStart(3, '0')}`
              : `${String(resultCount).padStart(3, '0')} frames`}
          </span>
        </div>
        <button
          type="button"
          className="icon-button"
          onClick={onToggleFullscreen}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          title={isFullscreen ? 'Exit fullscreen (F)' : 'Fullscreen (F)'}
        >
          {isFullscreen ? <ExitFullscreenIcon size={15} /> : <FullscreenIcon size={15} />}
        </button>
      </div>
    </header>
  )
}

interface CollectionBarProps {
  collections: CollectionInfo[]
  active: string
  onSelect: (name: string) => void
  total: number
}

export function CollectionBar({ collections, active, onSelect, total }: CollectionBarProps) {
  return (
    <nav className="chrome collections" aria-label="Photograph collections">
      <span className="collections-label">Collection</span>
      <div className="collection-list">
        <button
          type="button"
          className={`collection ${active === 'All Frames' ? 'is-active' : ''}`}
          onClick={() => onSelect('All Frames')}
        >
          All Frames
          <span className="collection-count">{total}</span>
        </button>
        {collections.map((collection) => (
          <button
            key={collection.name}
            type="button"
            className={`collection ${active === collection.name ? 'is-active' : ''}`}
            onClick={() => onSelect(collection.name)}
          >
            {collection.name}
            <span className="collection-count">{collection.count}</span>
          </button>
        ))}
      </div>
    </nav>
  )
}

interface HoverReadoutProps {
  title?: string
  author?: string
  collection?: string
}

export function HoverReadout({ title, author, collection }: HoverReadoutProps) {
  return (
    <div className={`hover-readout ${title ? 'is-visible' : ''}`} aria-hidden={!title}>
      <span className="hover-title">{title}</span>
      <span className="hover-meta">
        {author}
        {collection ? <em> · {collection}</em> : null}
      </span>
    </div>
  )
}

export function Hints() {
  return (
    <div className="chrome hints">
      <span className="hint-desktop">Drag to explore · Scroll to drift · Click to focus</span>
      <span className="hint-touch">Drag to explore · Pinch for depth · Tap to focus</span>
    </div>
  )
}

export function ZoomControls() {
  return (
    <div className="chrome zoom-controls" aria-label="Depth controls">
      <span className="zoom-label">Depth</span>
      <button type="button" onClick={() => sceneControls.zoom(1)} aria-label="Move closer">
        <PlusIcon size={12} />
      </button>
      <button type="button" onClick={() => sceneControls.zoom(-1)} aria-label="Move farther">
        <MinusIcon size={12} />
      </button>
    </div>
  )
}
