export const COLS = 22
export const ROWS = 16
export const CARD_ASPECT = 1.5
export const CARD_W = 2.6
export const CARD_H = CARD_W / CARD_ASPECT
export const GAP = 0.14
export const CELL_W = CARD_W + GAP
export const CELL_H = CARD_H + GAP
export const MODULE_W = COLS * CELL_W
export const MODULE_H = ROWS * CELL_H

export const BASE_FOV = 55
export const BASE_CAMERA_Z = 17.5
export const PORTRAIT_CAMERA_Z = 23.5
export const MIN_CAMERA_Z = 12.2
export const MAX_CAMERA_Z = 26.5

/** A gentle concave curve gives the wall its cinematic sense of depth. */
export const CURVE_X = 44
export const CURVE_Y = 170
export const HOVER_LIFT = 1.05
export const HOVER_SCALE = 1.115

export function wrap(value: number, max: number) {
  return ((value % max) + max) % max
}

export function getBaseCameraZ(aspect: number) {
  return aspect < 0.82 ? PORTRAIT_CAMERA_Z : BASE_CAMERA_Z
}

export function getCardDepth(x: number, y: number) {
  return -(x * x) / (2 * CURVE_X) - (y * y) / (2 * CURVE_Y)
}

export function cellPosition(col: number, row: number) {
  return {
    x: col * CELL_W,
    y: row * CELL_H,
  }
}
