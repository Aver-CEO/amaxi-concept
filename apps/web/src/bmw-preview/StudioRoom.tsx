import { useEffect, useLayoutEffect, useMemo, type RefObject } from 'react'
import { CanvasTexture, DoubleSide, MeshBasicMaterial, RectAreaLight, RepeatWrapping, SRGBColorSpace } from 'three'
import { useThree } from '@react-three/fiber'
import { GarageEquipment } from './GarageEquipment'
import { DetailingArchitecture } from './DetailingArchitecture'
import { ServiceLift } from './ServiceLift'
import { HandoverEquipment } from './HandoverEquipment'

type RoomProps = {
  mobile: boolean
  softboxMaterialRefs: [RefObject<MeshBasicMaterial | null>, RefObject<MeshBasicMaterial | null>]
  hexMaterialRef: RefObject<MeshBasicMaterial | null>
  benchLightRef: RefObject<RectAreaLight | null>
  honeycombLightRef: RefObject<RectAreaLight | null>
  liftLightRef: RefObject<RectAreaLight | null>
  standLightRef: RefObject<RectAreaLight | null>
  oakLevelRef: RefObject<{value:number} | null>
  sideWallLightRef: RefObject<RectAreaLight | null>
}

function makeSurfaceTexture(kind: 'floor' | 'plaster') {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const context = canvas.getContext('2d')!
  context.fillStyle = kind === 'floor' ? '#6a6a68' : '#454647'
  context.fillRect(0, 0, 512, 512)
  let value = kind === 'floor' ? 41321 : 98213
  for (let index = 0; index < (kind === 'floor' ? 10000 : 5600); index++) {
    value = (value * 1664525 + 1013904223) >>> 0
    const x = Math.floor(value / 4294967296 * 512)
    value = (value * 1664525 + 1013904223) >>> 0
    const y = Math.floor(value / 4294967296 * 512)
    const alpha = kind === 'floor' ? 0.025 : 0.035
    context.fillStyle = index % 2 ? `rgba(24,26,27,${alpha})` : `rgba(220,220,215,${alpha})`
    context.fillRect(x, y, kind === 'floor' ? 2 : 3, kind === 'floor' ? 2 : 2)
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.repeat.set(kind === 'floor' ? 7 : 5, kind === 'floor' ? 7 : 2)
  return texture
}

export function StudioRoom({ mobile, softboxMaterialRefs, hexMaterialRef, benchLightRef, honeycombLightRef, sideWallLightRef, oakLevelRef, liftLightRef, standLightRef }: RoomProps) {
  const { camera } = useThree()
  useLayoutEffect(() => { camera.layers.enable(1); return () => camera.layers.disable(1) }, [camera])
  const floorTexture = useMemo(() => makeSurfaceTexture('floor'), [])
  const wallTexture = useMemo(() => makeSurfaceTexture('plaster'), [])
  useEffect(() => () => { floorTexture.dispose(); wallTexture.dispose() }, [floorTexture, wallTexture])
  const boxX = mobile ? 1.25 : 3.3
  return <group name="BMW_graphite_studio">
    <GarageEquipment />
    <HandoverEquipment />
    <DetailingArchitecture hexMaterialRef={hexMaterialRef} oakLevelRef={oakLevelRef} />
    <ServiceLift />
    <mesh position={[-2, -0.058, -1]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow onUpdate={(mesh) => mesh.layers.enable(1)}>
      <planeGeometry args={[34, 32]} />
      <meshStandardMaterial color="#aaa9a7" map={floorTexture} roughness={0.82} metalness={0.035} side={DoubleSide} />
    </mesh>
    <mesh position={[-2.8, 4.4, -14]} receiveShadow>
      <planeGeometry args={[22.2, 8.8]} />
      <meshStandardMaterial color="#777879" map={wallTexture} roughness={0.95} side={DoubleSide} />
    </mesh>
    <mesh position={[-13.8, 4.4, -4.1]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
      <planeGeometry args={[19.8, 8.8]} />
      <meshStandardMaterial color="#242628" roughness={0.9} side={DoubleSide} />
    </mesh>
    <mesh position={[-2.8, 8.8, -4.1]} rotation={[Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[22.2, 19.8]} />
      <meshStandardMaterial color="#292d30" roughness={0.85} side={DoubleSide} />
    </mesh>
    <mesh position={[8.3, 4.4, -4.1]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
      <planeGeometry args={[19.8, 8.8]} />
      <meshStandardMaterial color="#222426" roughness={1} side={DoubleSide} />
    </mesh>
    <mesh position={[8.15, 0.15, -4.1]}>
      <boxGeometry args={[0.08, 0.24, 19.8]} />
      <meshStandardMaterial color="#343536" roughness={1} />
    </mesh>
    {[1.4, 5.5].map((x) => <group key={x}>
      <mesh position={[x, 3.65, -13.91]}>
        <boxGeometry args={[3.7, 4.7, 0.075]} />
        <meshStandardMaterial color="#303132" roughness={1} />
      </mesh>
      <mesh position={[x, 1.3, -13.82]}>
        <boxGeometry args={[3.7, 0.045, 0.045]} />
        <meshBasicMaterial color="#424344" />
      </mesh>
    </group>)}
    {[-10.6, -5.8, -1].map((z) => <mesh key={z} position={[8.18, 3.4, z]}>
      <boxGeometry args={[0.07, 4.9, 4.3]} />
      <meshStandardMaterial color="#292b2d" roughness={1} />
    </mesh>)}
    {[-1.32, 1.32].map((offset, index) => <group key={offset} position={[boxX + offset, 4.66, -4.1]}>
      <mesh position={[0, 0.16, 0]}><boxGeometry args={[2.3, 0.28, 3.7]} /><meshStandardMaterial color="#17191a" metalness={0.48} roughness={0.62} /></mesh>
      <mesh position={[0, -0.025, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.08, 3.4]} />
        <meshBasicMaterial ref={softboxMaterialRefs[index]} color="#1c1d1e" toneMapped={false} side={DoubleSide} />
      </mesh>
      {[-1.15, 1.15].map((z) => <mesh key={z} position={[0, 0.51, z]}><cylinderGeometry args={[0.026, 0.026, 0.55, 8]} /><meshStandardMaterial color="#424648" metalness={0.7} roughness={0.5} /></mesh>)}
    </group>)}
    <rectAreaLight ref={benchLightRef} args={['#ded4c4', 0, 7, 3.5]} position={[0.45, 3.9, -10.8]} rotation={[0, 0, 0]} />
    <rectAreaLight ref={honeycombLightRef} args={['#f0f0ec', 0, 6.4, 3.2]} position={[7.65, 3.65, -9.6]} rotation={[0, -Math.PI / 2, 0]} />
    <rectAreaLight ref={sideWallLightRef} args={['#dacdb8', 0, 11.5, 6.5]} position={[6.8, 4.4, -6.8]} rotation={[0, Math.PI / 2, 0]} />
    <rectAreaLight ref={liftLightRef} args={['#d7d7d3', 2.2, 3.8, 4.2]} position={[-4.2, 5.8, -4.5]}
      onUpdate={(light) => light.lookAt(-5.9, 1.7, -7.4)} />
    <rectAreaLight ref={standLightRef} args={['#efeeea', 0, .93, 1.35]} position={[7.43, 2.14, -4.2]}
      onUpdate={(light) => light.lookAt(7.13, 1.02, -5.65)} />
  </group>
}
