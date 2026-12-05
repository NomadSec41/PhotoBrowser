import { Canvas } from '@react-three/fiber'
import type { FocusOrigin, FocusState, Photo } from '../types'
import { Wall } from './Wall'
import { FocusStage } from './FocusStage'
import { Atmosphere } from './Atmosphere'
import { BASE_CAMERA_Z, BASE_FOV } from '../lib/layout'

interface GallerySceneProps {
  photos: Photo[]
  focus: FocusState | null
  onOpen: (photo: Photo, photoIndex: number, cellIndex: number, origin: FocusOrigin) => void
  onClosed: () => void
  onHoverPhoto: (photo: Photo | null) => void
}

export function GalleryScene({ photos, focus, onOpen, onClosed, onHoverPhoto }: GallerySceneProps) {
  return (
    <Canvas
      dpr={[1, 1.65]}
      gl={{
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      }}
      camera={{ fov: BASE_FOV, near: 0.1, far: 150, position: [0, 0, BASE_CAMERA_Z] }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0)
      }}
    >
      <Atmosphere />
      <Wall photos={photos} focus={focus} onOpen={onOpen} onHoverPhoto={onHoverPhoto} />
      {focus && <FocusStage focus={focus} onClosed={onClosed} />}
    </Canvas>
  )
}
