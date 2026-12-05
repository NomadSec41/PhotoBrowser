import { useCallback, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import type { Photo, FocusOrigin, FocusState } from '../types'
import {
  BASE_FOV,
  CELL_H,
  CELL_W,
  COLS,
  ROWS,
  HOVER_LIFT,
  HOVER_SCALE,
  MAX_CAMERA_Z,
  MIN_CAMERA_Z,
  getBaseCameraZ,
  getCardDepth,
  wrap,
} from '../lib/layout'
import { sceneControls, wallUniforms } from '../lib/controls'
import { Card } from './Card'

const ZOOM_STEP = 2.2
const DOUBLE_TAP_GUARD = 6

function gcd(a: number, b: number): number {
  while (b) {
    const t = b
    b = a % b
    a = t
  }
  return a
}

function chooseStep(n: number) {
  const primes = [97, 89, 83, 79, 73, 71, 67, 61, 59, 53, 47, 43, 41, 37, 31, 29, 23, 19, 17, 13, 11, 7, 5, 3]
  for (const prime of primes) {
    if (prime < n && gcd(prime, n) === 1) return prime
  }
  return 1
}

interface CellData {
  cellIndex: number
  col: number
  row: number
  photo: Photo
  photoIndex: number
  priority: number
}

interface WallProps {
  photos: Photo[]
  focus: FocusState | null
  onOpen: (photo: Photo, photoIndex: number, cellIndex: number, origin: FocusOrigin) => void
  onHoverPhoto: (photo: Photo | null) => void
}

interface Motion {
  x: number
  y: number
  targetX: number
  targetY: number
  velocityX: number
  velocityY: number
  dragging: boolean
  moved: number
  lastX: number
  lastY: number
  lastTime: number
  downX: number
  downY: number
  pointerX: number
  pointerY: number
  px: number
  py: number
  targetPx: number
  targetPy: number
  cameraZ: number
  targetZ: number
  userZoomed: boolean
  lastInteraction: number
  pinchDistance: number
  pinchZ: number
  pointers: Map<number, { x: number; y: number }>
  introStart: number
  started: boolean
  focusZ: number | null
}

export function Wall({ photos, focus, onOpen, onHoverPhoto }: WallProps) {
  const { camera, gl, size } = useThree()
  const hoveredRef = useRef<number | null>(null)
  const focusRef = useRef<boolean>(!!focus)
  const cellsRef = useRef<CellData[]>([])
  const cellRefs = useRef<Array<THREE.Mesh | null>>([])
  const reducedMotion = useRef(
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )

  const motion = useRef<Motion>({
    x: 0,
    y: 0,
    targetX: 0,
    targetY: 0,
    velocityX: 0,
    velocityY: 0,
    dragging: false,
    moved: 0,
    lastX: 0,
    lastY: 0,
    lastTime: 0,
    downX: 0,
    downY: 0,
    pointerX: 0,
    pointerY: 0,
    px: 0,
    py: 0,
    targetPx: 0,
    targetPy: 0,
    cameraZ: getBaseCameraZ(size.width / size.height),
    targetZ: getBaseCameraZ(size.width / size.height),
    userZoomed: false,
    lastInteraction: performance.now(),
    pinchDistance: 0,
    pinchZ: 0,
    pointers: new Map(),
    introStart: 0,
    started: false,
    focusZ: null,
  })

  const cells = useMemo<CellData[]>(() => {
    const n = photos.length
    if (!n) return []
    const step = chooseStep(n)
    const offset = 19 + (n % 11) * 7
    const result: CellData[] = []
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const cellIndex = row * COLS + col
        const photoIndex = (cellIndex * step + offset) % n
        const x = (col - (COLS - 1) / 2) * CELL_W
        const y = (row - (ROWS - 1) / 2) * CELL_H
        result.push({
          cellIndex,
          col,
          row,
          photo: photos[photoIndex],
          photoIndex,
          priority: Math.abs(x) + Math.abs(y),
        })
      }
    }
    return result
  }, [photos])

  cellsRef.current = cells
  focusRef.current = !!focus

  const registerCell = useCallback((cellIndex: number, mesh: THREE.Mesh | null) => {
    cellRefs.current[cellIndex] = mesh
    if (mesh) {
      mesh.rotation.order = 'YXZ'
      if (mesh.userData.reveal === undefined) {
        mesh.userData.reveal = 0
        mesh.userData.revealTarget = 0
        mesh.userData.hover = 0
      }
    }
  }, [])

  const updateHover = useCallback(
    (cell: number | null) => {
      if (focusRef.current) return
      if (cell !== null && motion.current.moved > 3) return
      if (hoveredRef.current === cell) return
      hoveredRef.current = cell
      const data = cell !== null ? cellsRef.current[cell] : null
      onHoverPhoto(data?.photo ?? null)
      if (gl.domElement) {
        gl.domElement.style.cursor = cell !== null ? 'pointer' : 'grab'
      }
    },
    [gl, onHoverPhoto]
  )

  const handleCardHover = useCallback(
    (cellIndex: number | null) => {
      updateHover(cellIndex)
    },
    [updateHover]
  )

  const clearHover = useCallback(() => {
    if (hoveredRef.current === null) return
    hoveredRef.current = null
    onHoverPhoto(null)
    gl.domElement.style.cursor = 'grab'
  }, [gl, onHoverPhoto])

  // The same cells are re-used when the photo set changes, so a hover that
  // survived a filter would point at a different photograph.
  useEffect(() => {
    clearHover()
  }, [cells, clearHover])

  const openCell = useCallback(
    (cellIndex: number) => {
      const m = motion.current
      if (focusRef.current || m.moved > DOUBLE_TAP_GUARD) return
      const mesh = cellRefs.current[cellIndex]
      const data = cellsRef.current[cellIndex]
      if (!mesh || !data) return
      const origin: FocusOrigin = {
        position: [mesh.position.x, mesh.position.y, mesh.position.z],
        rotation: [mesh.rotation.x, mesh.rotation.y, mesh.rotation.z],
        scale: mesh.scale.x,
      }
      m.focusZ = camera.position.z
      clearHover()
      onOpen(data.photo, data.photoIndex, cellIndex, origin)
    },
    [camera, clearHover, onOpen]
  )

  // Keep the camera and card transforms in sync every frame.
  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05)
    const m = motion.current
    const elapsed = state.clock.getElapsedTime()
    wallUniforms.uTime.value = elapsed
    if (!m.started) {
      m.started = true
      m.introStart = performance.now()
    }

    const aspect = size.width / size.height
    const baseZ = getBaseCameraZ(aspect)

    if (!m.userZoomed) {
      m.targetZ = baseZ
    }
    m.targetZ = THREE.MathUtils.clamp(m.targetZ, MIN_CAMERA_Z, MAX_CAMERA_Z)

    if (focusRef.current) {
      m.targetX = m.x
      m.targetY = m.y
      if (m.focusZ === null) m.focusZ = camera.position.z
    } else {
      m.focusZ = null
      // A barely perceptible drift keeps the field alive when left alone.
      const idle = performance.now() - m.lastInteraction
      if (!reducedMotion.current && !m.dragging && idle > 9000) {
        m.targetX += 0.02 * delta
        m.targetY += 0.006 * delta
      }
    }

    const zTarget = focusRef.current ? (m.focusZ ?? m.targetZ) : m.targetZ
    m.cameraZ = THREE.MathUtils.damp(m.cameraZ, zTarget, 3.2, delta)

    m.px = THREE.MathUtils.damp(m.px, m.targetPx, 2.6, delta)
    m.py = THREE.MathUtils.damp(m.py, m.targetPy, 2.6, delta)

    m.x = THREE.MathUtils.damp(m.x, m.targetX, m.dragging ? 22 : 4.8, delta)
    m.y = THREE.MathUtils.damp(m.y, m.targetY, m.dragging ? 22 : 4.8, delta)

    const parallax = focusRef.current || reducedMotion.current ? 0 : 1
    const breath = reducedMotion.current ? 0 : Math.sin(elapsed * 0.16) * 0.035
    const camX = m.px * 0.42 * parallax
    const camY = m.py * 0.26 * parallax + breath * parallax
    camera.position.x = THREE.MathUtils.damp(camera.position.x, camX, 4, delta)
    camera.position.y = THREE.MathUtils.damp(camera.position.y, camY, 4, delta)
    camera.position.z = m.cameraZ
    camera.lookAt(0, 0, -10)

    if (camera instanceof THREE.PerspectiveCamera && camera.fov !== BASE_FOV) {
      camera.fov = BASE_FOV
      camera.updateProjectionMatrix()
    }

    const introT = Math.min(1, (performance.now() - m.introStart) / 1000)
    const camZ = camera.position.z
    const camXNow = camera.position.x
    const camYNow = camera.position.y
    const centerX = (COLS - 1) / 2
    const centerY = (ROWS - 1) / 2

    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i]
      const mesh = cellRefs.current[cell.cellIndex]
      if (!mesh) continue
      const data = mesh.userData

      const ux = wrap(cell.col - m.x, COLS)
      const uy = wrap(cell.row + m.y, ROWS)
      const x = (ux - centerX) * CELL_W
      const y = (uy - centerY) * CELL_H
      const z = getCardDepth(x, y)

      const hoverTarget = hoveredRef.current === cell.cellIndex && !focusRef.current ? 1 : 0
      data.hover = THREE.MathUtils.damp(data.hover, hoverTarget, 9, delta)
      const hover = data.hover as number

      const stagger = (Math.abs(cell.col - centerX) + Math.abs(cell.row - centerY)) * 0.055
      // Give the stagger room to finish: the outer ring is ~1s behind the centre.
      const localIntro = THREE.MathUtils.clamp((introT * 2.6 - 0.28 - stagger) / 1.15, 0, 1)
      const easedIntro = 1 - Math.pow(1 - localIntro, 3)
      const introScale = 0.9 + 0.1 * easedIntro

      mesh.position.set(x, y, z + hover * HOVER_LIFT + (1 - easedIntro) * 1.6)
      const yaw = Math.atan2(camXNow - x, camZ - z)
      const pitch = Math.atan2(camYNow - y, camZ - z)
      mesh.rotation.y = yaw
      mesh.rotation.x = pitch * 0.55
      mesh.rotation.z = 0
      mesh.scale.setScalar(introScale * (1 + hover * (HOVER_SCALE - 1)))

      data.reveal = THREE.MathUtils.damp(data.reveal ?? 0, data.revealTarget ?? 0, 3.5, delta)
      if (mesh.material instanceof THREE.ShaderMaterial) {
        mesh.material.uniforms.uReveal.value = data.reveal
        mesh.material.uniforms.uHover.value = hover
        mesh.material.uniforms.uOpacity.value = easedIntro
      }
    }
  })

  // Input: drag, inertia, wheel, pinch, keyboard and parallax.
  useEffect(() => {
    const el = gl.domElement
    const m = motion.current
    el.style.cursor = 'grab'
    el.style.touchAction = 'none'

    const cellsPerPixel = () => {
      const aspect = size.width / size.height
      const worldPerPixel = (2 * Math.tan(THREE.MathUtils.degToRad(BASE_FOV / 2)) * m.cameraZ * aspect) / Math.max(1, size.width)
      return {
        x: worldPerPixel / CELL_W,
        y: worldPerPixel / CELL_H,
      }
    }

    const onPointerDown = (event: PointerEvent) => {
      if (focusRef.current || event.button > 0) return
      m.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      m.lastInteraction = performance.now()
      clearHover()

      if (event.pointerType === 'touch' && m.pointers.size === 2) {
        const pts = [...m.pointers.values()]
        m.pinchDistance = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)
        m.pinchZ = m.targetZ
        m.dragging = false
        return
      }

      m.dragging = true
      m.moved = 0
      m.lastX = event.clientX
      m.lastY = event.clientY
      m.downX = event.clientX
      m.downY = event.clientY
      m.lastTime = performance.now()
      m.velocityX = 0
      m.velocityY = 0
      el.style.cursor = 'grabbing'
      try {
        el.setPointerCapture(event.pointerId)
      } catch {
        /* pointer capture can fail on synthetic events */
      }
    }

    const onPointerMove = (event: PointerEvent) => {
      const rect = el.getBoundingClientRect()
      m.targetPx = ((event.clientX - rect.left) / rect.width) * 2 - 1
      m.targetPy = -(((event.clientY - rect.top) / rect.height) * 2 - 1)
      m.lastInteraction = performance.now()

      if (m.pointers.has(event.pointerId)) {
        m.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      }

      if (event.pointerType === 'touch' && m.pointers.size >= 2) {
        const pts = [...m.pointers.values()]
        const distance = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)
        if (m.pinchDistance > 0) {
          m.targetZ = THREE.MathUtils.clamp(m.pinchZ * (m.pinchDistance / Math.max(1, distance)), MIN_CAMERA_Z, MAX_CAMERA_Z)
          m.userZoomed = true
        }
        return
      }

      if (!m.dragging || focusRef.current) return
      const now = performance.now()
      const dt = Math.max(8, now - m.lastTime) / 1000
      const dx = event.clientX - m.lastX
      const dy = event.clientY - m.lastY
      m.moved += Math.abs(dx) + Math.abs(dy)
      if (m.moved > 3) clearHover()

      const scale = cellsPerPixel()
      m.targetX -= dx * scale.x
      m.targetY -= dy * scale.y
      m.velocityX = THREE.MathUtils.clamp((-dx * scale.x) / dt, -16, 16)
      m.velocityY = THREE.MathUtils.clamp((-dy * scale.y) / dt, -16, 16)
      m.lastX = event.clientX
      m.lastY = event.clientY
      m.lastTime = now
      m.lastInteraction = now
    }

    const endPointer = (event: PointerEvent) => {
      m.pointers.delete(event.pointerId)
      if (m.pointers.size < 2) m.pinchDistance = 0

      if (!m.dragging) {
        el.style.cursor = focusRef.current ? 'default' : 'grab'
        return
      }

      m.dragging = false
      el.style.cursor = hoveredRef.current !== null ? 'pointer' : 'grab'
      if (performance.now() - m.lastTime < 90 && !focusRef.current) {
        m.targetX += m.velocityX * 0.26
        m.targetY += m.velocityY * 0.26
      }
      m.velocityX = 0
      m.velocityY = 0
      m.lastInteraction = performance.now()
      // Reset only after the click event has had a chance to see the drag distance.
      window.setTimeout(() => {
        m.moved = 0
      }, 0)
      try {
        el.releasePointerCapture(event.pointerId)
      } catch {
        /* ignore */
      }
    }

    const onWheel = (event: WheelEvent) => {
      if (focusRef.current) return
      event.preventDefault()
      m.lastInteraction = performance.now()
      clearHover()

      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? size.height : 1
      let dx = event.deltaX * unit
      let dy = event.deltaY * unit

      if (event.ctrlKey || event.metaKey) {
        m.targetZ = THREE.MathUtils.clamp(m.targetZ + dy * 0.014, MIN_CAMERA_Z, MAX_CAMERA_Z)
        m.userZoomed = true
        return
      }

      if (event.shiftKey && Math.abs(dx) < 1) {
        dx = dy
        dy = 0
      }

      const scale = cellsPerPixel()
      m.targetX += dx * scale.x * 1.25
      m.targetY += dy * scale.y * 1.25
    }

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (focusRef.current) return
      m.lastInteraction = performance.now()

      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        m.targetX -= 1.4
        clearHover()
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        m.targetX += 1.4
        clearHover()
      } else if (event.key === 'ArrowUp') {
        event.preventDefault()
        m.targetY -= 1.4
        clearHover()
      } else if (event.key === 'ArrowDown') {
        event.preventDefault()
        m.targetY += 1.4
        clearHover()
      } else if (event.key === '+' || event.key === '=') {
        m.targetZ = THREE.MathUtils.clamp(m.targetZ - ZOOM_STEP, MIN_CAMERA_Z, MAX_CAMERA_Z)
        m.userZoomed = true
      } else if (event.key === '-' || event.key === '_') {
        m.targetZ = THREE.MathUtils.clamp(m.targetZ + ZOOM_STEP, MIN_CAMERA_Z, MAX_CAMERA_Z)
        m.userZoomed = true
      } else if (event.key === '0') {
        m.targetX = 0
        m.targetY = 0
        m.targetZ = getBaseCameraZ(size.width / size.height)
        m.userZoomed = false
      }
    }

    const onLeave = () => {
      m.targetPx = 0
      m.targetPy = 0
    }

    el.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerup', endPointer)
    window.addEventListener('pointercancel', endPointer)
    el.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerleave', onLeave)

    sceneControls.setZoomHandler((direction) => {
      m.targetZ = THREE.MathUtils.clamp(m.targetZ - direction * ZOOM_STEP, MIN_CAMERA_Z, MAX_CAMERA_Z)
      m.userZoomed = true
      m.lastInteraction = performance.now()
    })
    sceneControls.setResetHandler(() => {
      m.targetX = 0
      m.targetY = 0
      m.targetZ = getBaseCameraZ(size.width / size.height)
      m.userZoomed = false
      m.lastInteraction = performance.now()
    })

    return () => {
      el.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', endPointer)
      window.removeEventListener('pointercancel', endPointer)
      el.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerleave', onLeave)
      sceneControls.setZoomHandler(null)
      sceneControls.setResetHandler(null)
    }
  }, [clearHover, gl, size.height, size.width])

  // Clear hover and freeze the composition whenever a photograph is opened.
  useEffect(() => {
    if (focus) {
      clearHover()
      const m = motion.current
      m.focusZ = camera.position.z
      m.dragging = false
      if (gl.domElement) gl.domElement.style.cursor = 'default'
    } else if (gl.domElement) {
      gl.domElement.style.cursor = 'grab'
    }
  }, [camera, clearHover, focus, gl])

  return (
    <group>
      {cells.map((cell) => (
        <Card
          key={cell.cellIndex}
          photo={cell.photo}
          cellIndex={cell.cellIndex}
          priority={cell.priority}
          registerCell={registerCell}
          onHover={handleCardHover}
          onOpen={openCell}
        />
      ))}
    </group>
  )
}
