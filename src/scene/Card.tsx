import { memo, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { ThreeEvent } from '@react-three/fiber'
import type { Photo } from '../types'
import { CARD_H, CARD_W } from '../lib/layout'
import { prefetchPhoto, thumbnails } from '../lib/textures'
import { useThumbTexture } from '../lib/useTexture'
import { wallUniforms } from '../lib/controls'
import { cardFragmentShader, cardVertexShader } from './shaders'

export const cardGeometry = new THREE.PlaneGeometry(CARD_W, CARD_H)

interface CardProps {
  photo: Photo
  cellIndex: number
  priority: number
  registerCell: (cellIndex: number, mesh: THREE.Mesh | null) => void
  onHover: (cellIndex: number | null) => void
  onOpen: (cellIndex: number) => void
}

function CardImpl({
  photo,
  cellIndex,
  priority,
  registerCell,
  onHover,
  onOpen,
}: CardProps) {
  const meshRef = useRef<THREE.Mesh>(null)
  const texture = useThumbTexture(photo.thumb, priority)

  const material = useMemo(() => {
    const placeholder = new THREE.Color(photo.color).convertSRGBToLinear()
    const accent = new THREE.Color(photo.palette[1] ?? photo.color).convertSRGBToLinear()
    return new THREE.ShaderMaterial({
      vertexShader: cardVertexShader,
      fragmentShader: cardFragmentShader,
      transparent: true,
      depthWrite: true,
      uniforms: {
        uMap: { value: null },
        uHasMap: { value: 0 },
        uReveal: { value: 0 },
        uHover: { value: 0 },
        uOpacity: { value: 1 },
        uTime: wallUniforms.uTime,
        uDim: wallUniforms.uDim,
        uPlaceholder: { value: placeholder },
        uAccent: { value: accent },
        uHalf: { value: new THREE.Vector2(CARD_W / 2, CARD_H / 2) },
        uRadius: { value: 0.055 },
      },
    })
  }, [photo.color, photo.palette])

  // Reset to the tonal placeholder when this cell changes photograph.
  useEffect(() => {
    const mesh = meshRef.current
    if (!mesh) return
    const cached = thumbnails.get(photo.thumb)
    if (cached) {
      material.uniforms.uMap.value = cached
      material.uniforms.uHasMap.value = 1
      mesh.userData.reveal = 0
      mesh.userData.revealTarget = 1
    } else {
      material.uniforms.uMap.value = null
      material.uniforms.uHasMap.value = 0
      material.uniforms.uReveal.value = 0
      mesh.userData.reveal = 0
      mesh.userData.revealTarget = 0
    }
    material.uniforms.uReveal.value = mesh.userData.reveal ?? 0
    const placeholder = new THREE.Color(photo.color).convertSRGBToLinear()
    const accent = new THREE.Color(photo.palette[1] ?? photo.color).convertSRGBToLinear()
    material.uniforms.uPlaceholder.value.copy(placeholder)
    material.uniforms.uAccent.value.copy(accent)
  }, [material, photo.thumb, photo.color, photo.palette])

  useEffect(() => {
    const mesh = meshRef.current
    if (!mesh || !texture) return
    material.uniforms.uMap.value = texture
    material.uniforms.uHasMap.value = 1
    mesh.userData.revealTarget = 1
  }, [material, texture])

  useEffect(() => {
    return () => material.dispose()
  }, [material])

  const handleOver = (event: ThreeEvent<PointerEvent>) => {
    if (event.pointerType === 'touch') return
    event.stopPropagation()
    onHover(cellIndex)
    prefetchPhoto(photo.src)
  }

  const handleOut = (event: ThreeEvent<PointerEvent>) => {
    if (event.pointerType === 'touch') return
    event.stopPropagation()
    onHover(null)
  }

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    onOpen(cellIndex)
  }

  return (
    <mesh
      ref={(node) => {
        meshRef.current = node
        registerCell(cellIndex, node)
      }}
      geometry={cardGeometry}
      material={material}
      dispose={null}
      onPointerOver={handleOver}
      onPointerOut={handleOut}
      onClick={handleClick}
    />
  )
}

export const Card = memo(CardImpl)
