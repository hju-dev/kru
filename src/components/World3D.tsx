import { Float, Sparkles } from '@react-three/drei'
import { Canvas, useThree } from '@react-three/fiber'
import { useMemo } from 'react'
import { ExtrudeGeometry, Shape } from 'three'

/**
 * The moving layer of Kru's own screens (React Three Fiber): glossy toys floating down both sides, and dust in the light.
 * Lazy-loaded by the Backdrop, never mounted with Reduce Motion, and it never takes a tap.
 */
const COLORS = ['#ffb703', '#ff6b6b', '#2ec4b6', '#9b7bff', '#4cc9f0']
type Kind = 'star' | 'cube' | 'ring' | 'gem' | 'ball'

function useStar() {
  return useMemo(() => {
    const s = new Shape()
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.45 : 1
      const a = (i * Math.PI) / 5
      if (i) s.lineTo(Math.sin(a) * r, Math.cos(a) * r)
      else s.moveTo(0, 1)
    }
    s.closePath()
    const g = new ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 3 })
    g.center()
    return g
  }, [])
}

function Toy({ kind, color }: { kind: Kind; color: string }) {
  const star = useStar()
  const material = <meshStandardMaterial color={color} metalness={0.35} roughness={0.18} />
  if (kind === 'star') return <mesh geometry={star}>{material}</mesh>
  return (
    <mesh rotation={[0.5, 0.6, 0.2]}>
      {kind === 'cube' && <boxGeometry args={[1.3, 1.3, 1.3]} />}
      {kind === 'ring' && <torusGeometry args={[0.75, 0.3, 20, 48]} />}
      {kind === 'gem' && <octahedronGeometry args={[1, 0]} />}
      {kind === 'ball' && <sphereGeometry args={[0.75, 32, 32]} />}
      {material}
    </mesh>
  )
}

/** side (-1 left, 1 right), height as a share of half the screen, size, shape */
const TOYS: [number, number, number, Kind][] = [
  [-1, 0.55, 0.42, 'star'],
  [1, 0.7, 0.5, 'cube'],
  [-1, -0.2, 0.34, 'ring'],
  [1, -0.05, 0.3, 'gem'],
  [-1, -0.75, 0.3, 'ball'],
  [1, -0.65, 0.4, 'star'],
]

function Field({ quiet }: { quiet: boolean }) {
  const { viewport } = useThree()
  const halfW = viewport.width / 2
  const halfH = viewport.height / 2
  // on a narrow screen the toys shrink and hug the edges, so they never crowd the buttons
  const scale = Math.min(1, viewport.width / 9)
  return (
    <>
      {!quiet &&
        TOYS.map(([side, y, size, kind], i) => (
          <Float key={i} speed={1.4 + (i % 3) * 0.4} rotationIntensity={1.4} floatIntensity={1.6}>
            <group position={[side * (halfW - size * scale * 0.9), y * halfH, -(i % 3)]} scale={size * scale}>
              <Toy kind={kind} color={COLORS[i % COLORS.length]} />
            </group>
          </Float>
        ))}
      <Sparkles count={quiet ? 24 : 60} scale={[viewport.width, viewport.height, 2]} size={quiet ? 2 : 3.5} speed={0.35} color="#ffe9b0" />
    </>
  )
}

export default function World3D({ quiet = false }: { quiet?: boolean }) {
  return (
    <Canvas className="world3d" dpr={[1, 1.5]} camera={{ position: [0, 0, 8], fov: 40 }} gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}>
      {/* plain lights (no environment picture): a white key and two colored rims give the toys their shine */}
      <ambientLight intensity={1.1} />
      <directionalLight position={[-3, 4, 5]} intensity={2.4} />
      <directionalLight position={[-6, 0, 2]} intensity={1.6} color="#ff6bd6" />
      <directionalLight position={[6, -1, 2]} intensity={1.6} color="#4cc9f0" />
      <Field quiet={quiet} />
    </Canvas>
  )
}
