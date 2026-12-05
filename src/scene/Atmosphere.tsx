import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useThree } from '@react-three/fiber'
import { wallUniforms } from '../lib/controls'
import {
  backdropFragmentShader,
  backdropVertexShader,
  dustFragmentShader,
  dustVertexShader,
} from './shaders'

function Backdrop() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: backdropVertexShader,
        fragmentShader: backdropFragmentShader,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: wallUniforms.uTime,
        },
      }),
    []
  )

  return (
    <mesh position={[0, 0, -9]} material={material} renderOrder={-1}>
      <planeGeometry args={[130, 86]} />
    </mesh>
  )
}

function Dust() {
  const count = 260
  const pointsRef = useRef<THREE.Points>(null)
  const { gl } = useThree()

  const { geometry, material } = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const sizes = new Float32Array(count)
    const phases = new Float32Array(count)
    const warmth = new Float32Array(count)
    let seed = 9127
    const random = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296
      return seed / 4294967296
    }

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (random() - 0.5) * 52
      positions[i * 3 + 1] = (random() - 0.5) * 30
      positions[i * 3 + 2] = -1.4 + random() * 13
      sizes[i] = 0.018 + Math.pow(random(), 2.2) * 0.12
      phases[i] = random() * Math.PI * 2
      warmth[i] = random() < 0.22 ? random() * 0.9 : 0
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))
    geo.setAttribute('aWarmth', new THREE.BufferAttribute(warmth, 1))

    const mat = new THREE.ShaderMaterial({
      vertexShader: dustVertexShader,
      fragmentShader: dustFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: wallUniforms.uTime,
        uPixelRatio: { value: Math.min(gl.getPixelRatio(), 2) },
      },
    })

    return { geometry: geo, material: mat }
  }, [gl])

  return <points ref={pointsRef} geometry={geometry} material={material} renderOrder={8} />
}

export function Atmosphere() {
  return (
    <>
      <Backdrop />
      <Dust />
    </>
  )
}
