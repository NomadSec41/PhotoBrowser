/**
 * Shared wall uniforms. Every card material reads the same objects, so a single
 * mutation (focus dimming, animation time) updates the entire wall at once.
 */
export const wallUniforms = {
  uTime: { value: 0 },
  uDim: { value: 0 },
  uIntro: { value: 0 },
}

/**
 * Lightweight command channel for UI controls that need to talk to the scene.
 */
type ZoomHandler = (direction: number) => void
let zoomHandler: ZoomHandler | null = null
let resetHandler: (() => void) | null = null

export const sceneControls = {
  setZoomHandler(handler: ZoomHandler | null) {
    zoomHandler = handler
  },
  setResetHandler(handler: (() => void) | null) {
    resetHandler = handler
  },
  zoom(direction: number) {
    zoomHandler?.(direction)
  },
  reset() {
    resetHandler?.()
  },
}
