import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import type { FocusState } from '../types'
import { CARD_ASPECT, CARD_W } from '../lib/layout'
import { wallUniforms } from '../lib/controls'
import { heroes, thumbnails } from '../lib/textures'
import { useTexture } from '../lib/useTexture'
import {
  glowFragmentShader,
  glowVertexShader,
  heroFragmentShader,
  heroVertexShader,
  veilFragmentShader,
  veilVertexShader,
} from './shaders'

const heroGeometry = new THREE.PlaneGeometry(CARD_W, CARD_W / CARD_ASPECT)
const glowGeometry = new THREE.PlaneGeometry(CARD_W * 1.9, (CARD_W / CARD_ASPECT) * 2.0)
const veilGeometry = new THREE.PlaneGeometry(140, 90)

interface FocusStageProps {
  focus: FocusState
  onClosed: () => void
}

export function FocusStage({ focus, onClosed }: FocusStageProps) {
  const { camera, size } = useThree()
  const outerRef = useRef<THREE.Group>(null)
  const innerRef = useRef<THREE.Group>(null)
  const veilRef = useRef<THREE.Mesh>(null)
  const glowRef = useRef<THREE.Mesh>(null)
  const openedRef = useRef(false)
  const closingRef = useRef(false)
  const lastPhotoRef = useRef<string | null>(null)
  const reducedMotion = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    []
  )

  const thumbTexture = useTexture(thumbnails, focus.photo.thumb, 0)
  const fullTexture = useTexture(heroes, focus.photo.src, 0)

  const heroMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: heroVertexShader,
      fragmentShader: heroFragmentShader,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uMapA: { value: null },
        uMapB: { value: null },
        uHasA: { value: 0 },
        uHasB: { value: 0 },
        uMix: { value: 0 },
        uPhotoFade: { value: 0.2 },
        uTime: wallUniforms.uTime,
        uPlaceholder: { value: new THREE.Color().convertSRGBToLinear() },
        uHalf: { value: new THREE.Vector2(CARD_W / 2, CARD_W / CARD_ASPECT / 2) },
        uRadius: { value: 0.055 },
      },
    })
  }, [])

  const glowMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: glowVertexShader,
      fragmentShader: glowFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(0.5, 0.42, 0.3).convertSRGBToLinear() },
        uOpacity: { value: 0 },
      },
    })
  }, [])

  const veilMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: veilVertexShader,
      fragmentShader: veilFragmentShader,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uOpacity: { value: 0 },
      },
    })
  }, [])

  // Update the large photograph when navigating within focus mode.
  useEffect(() => {
    heroMaterial.uniforms.uPlaceholder.value.set(focus.photo.color).convertSRGBToLinear()
    glowMaterial.uniforms.uColor.value.set(focus.photo.color).convertSRGBToLinear()
    heroMaterial.uniforms.uHasA.value = 0
    heroMaterial.uniforms.uMapA.value = null
    heroMaterial.uniforms.uHasB.value = 0
    heroMaterial.uniforms.uMapB.value = null
    heroMaterial.uniforms.uMix.value = 0
    heroMaterial.uniforms.uPhotoFade.value = 0.18

    const tween = gsap.to(heroMaterial.uniforms.uPhotoFade, {
      value: 1,
      duration: reducedMotion ? 0.2 : 0.7,
      ease: 'power2.out',
      overwrite: true,
    })

    if (lastPhotoRef.current && lastPhotoRef.current !== focus.photo.id && !focus.closing) {
      const inner = innerRef.current
      if (inner) {
        gsap.fromTo(
          inner.scale,
          { x: 0.975, y: 0.975 },
          { x: 1, y: 1, duration: 0.65, ease: 'power3.out', overwrite: true }
        )
      }
    }
    lastPhotoRef.current = focus.photo.id

    return () => {
      tween.kill()
    }
  }, [focus.photo.id, focus.photo.color, heroMaterial, glowMaterial, reducedMotion])

  useEffect(() => {
    if (thumbTexture) {
      heroMaterial.uniforms.uMapA.value = thumbTexture
      heroMaterial.uniforms.uHasA.value = 1
    }
  }, [heroMaterial, thumbTexture])

  useEffect(() => {
    if (!fullTexture) return
    heroMaterial.uniforms.uMapB.value = fullTexture
    heroMaterial.uniforms.uHasB.value = 1
    gsap.to(heroMaterial.uniforms.uMix, {
      value: 1,
      duration: 0.55,
      ease: 'power2.out',
      overwrite: true,
    })
  }, [fullTexture, heroMaterial])

  // Opening: fly from the photograph's position in the wall to the centre.
  useLayoutEffect(() => {
    if (openedRef.current) return
    openedRef.current = true
    const group = outerRef.current
    if (!group) return

    const aspect = size.width / size.height
    const camZ = camera.position.z
    const heroZ = camZ * 0.31
    const distance = camZ - heroZ
    const fov = camera instanceof THREE.PerspectiveCamera ? camera.fov : 55
    const visibleHeight = 2 * distance * Math.tan(THREE.MathUtils.degToRad(fov / 2))
    const visibleWidth = visibleHeight * aspect
    const targetWidth = Math.min(
      visibleWidth * (aspect < 0.82 ? 0.88 : 0.69),
      visibleHeight * 0.7 * CARD_ASPECT
    )
    const targetScale = targetWidth / CARD_W

    group.position.set(...focus.origin.position)
    group.rotation.set(...focus.origin.rotation)
    group.scale.setScalar(focus.origin.scale)

    const duration = reducedMotion ? 0.25 : 1.05
    const ease = 'power3.inOut'

    gsap.to(group.position, {
      x: 0,
      y: 0,
      z: heroZ,
      duration,
      ease,
      overwrite: true,
    })
    gsap.to(group.rotation, {
      x: 0,
      y: 0,
      z: 0,
      duration: duration * 0.9,
      ease: 'power2.out',
      overwrite: true,
    })
    gsap.to(group.scale, {
      x: targetScale,
      y: targetScale,
      z: targetScale,
      duration,
      ease,
      overwrite: true,
    })
    gsap.to(heroMaterial.uniforms.uPhotoFade, {
      value: 1,
      duration: 0.8,
      ease: 'power2.out',
      overwrite: true,
    })
    gsap.to(wallUniforms.uDim, {
      value: 0.82,
      duration: reducedMotion ? 0.2 : 0.85,
      ease: 'power2.inOut',
      overwrite: true,
    })
    if (veilRef.current) {
      const material = veilRef.current.material as THREE.ShaderMaterial
      gsap.to(material.uniforms.uOpacity, {
        value: 0.94,
        duration: reducedMotion ? 0.2 : 0.8,
        ease: 'power2.out',
        overwrite: true,
      })
    }
    gsap.to(glowMaterial.uniforms.uOpacity, {
      value: 0.42,
      duration: 1.4,
      ease: 'power2.out',
      overwrite: true,
    })
  }, [camera, focus.origin, glowMaterial, heroMaterial, reducedMotion, size.height, size.width])

  // Closing: return the print to its exact place in the wall.
  useEffect(() => {
    if (!focus.closing || closingRef.current) return
    closingRef.current = true
    const group = outerRef.current
    if (!group) return

    const duration = reducedMotion ? 0.25 : 0.82
    const ease = 'power3.inOut'
    gsap.to(group.position, {
      x: focus.origin.position[0],
      y: focus.origin.position[1],
      z: focus.origin.position[2],
      duration,
      ease,
      overwrite: true,
      onComplete: onClosed,
    })
    gsap.to(group.rotation, {
      x: focus.origin.rotation[0],
      y: focus.origin.rotation[1],
      z: focus.origin.rotation[2],
      duration,
      ease,
      overwrite: true,
    })
    gsap.to(group.scale, {
      x: focus.origin.scale,
      y: focus.origin.scale,
      z: focus.origin.scale,
      duration,
      ease,
      overwrite: true,
    })
    gsap.to(wallUniforms.uDim, {
      value: 0,
      duration,
      ease,
      overwrite: true,
    })
    gsap.to(glowMaterial.uniforms.uOpacity, {
      value: 0,
      duration: duration * 0.7,
      ease,
      overwrite: true,
    })
    if (veilRef.current) {
      const material = veilRef.current.material as THREE.ShaderMaterial
      gsap.to(material.uniforms.uOpacity, {
        value: 0,
        duration,
        ease,
        overwrite: true,
      })
    }
    gsap.to(heroMaterial.uniforms.uPhotoFade, {
      value: 0.92,
      duration: duration * 0.9,
      ease: 'power2.in',
      overwrite: true,
    })
  }, [focus.closing, focus.origin, glowMaterial, heroMaterial, onClosed, reducedMotion])

  useEffect(() => {
    return () => {
      gsap.killTweensOf(wallUniforms.uDim)
      gsap.killTweensOf(heroMaterial.uniforms.uMix)
      gsap.killTweensOf(heroMaterial.uniforms.uPhotoFade)
      gsap.killTweensOf(glowMaterial.uniforms.uOpacity)
      if (veilRef.current) {
        const material = veilRef.current.material as THREE.ShaderMaterial
        gsap.killTweensOf(material.uniforms.uOpacity)
      }
      wallUniforms.uDim.value = 0
      heroMaterial.dispose()
      glowMaterial.dispose()
      veilMaterial.dispose()
    }
  }, [glowMaterial, heroMaterial, veilMaterial])

  // A breath of life while the photograph is held.
  useFrame((state) => {
    if (!innerRef.current || reducedMotion) return
    const t = state.clock.getElapsedTime()
    innerRef.current.rotation.y = Math.sin(t * 0.22) * 0.0035
    innerRef.current.position.y = Math.sin(t * 0.3) * 0.018
    if (glowRef.current) {
      const s = 1 + Math.sin(t * 0.35) * 0.006
      glowRef.current.scale.set(s, s, 1)
    }
  })

  return (
    <>
      <mesh ref={veilRef} position={[0, 0, 1.05]} geometry={veilGeometry} material={veilMaterial} renderOrder={6} />
      <group ref={outerRef} renderOrder={10}>
        <group ref={innerRef}>
          <mesh
            ref={glowRef}
            position={[0, 0, -0.08]}
            geometry={glowGeometry}
            material={glowMaterial}
            renderOrder={7}
          />
          <mesh geometry={heroGeometry} material={heroMaterial} renderOrder={9} />
        </group>
      </group>
    </>
  )
}
