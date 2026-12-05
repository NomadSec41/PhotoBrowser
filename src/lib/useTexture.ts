import { useEffect, useSyncExternalStore } from 'react'
import type * as THREE from 'three'
import { thumbnails, type TextureStore } from './textures'

export function useTexture(store: TextureStore, url: string, priority = 100): THREE.Texture | null {
  const texture = useSyncExternalStore(
    (callback) => store.subscribe(url, callback),
    () => store.get(url)
  )

  useEffect(() => {
    store.request(url, priority)
  }, [store, url, priority])

  return texture
}

export function useThumbTexture(photoUrl: string, priority = 100) {
  return useTexture(thumbnails, photoUrl, priority)
}
