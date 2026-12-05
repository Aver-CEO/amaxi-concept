import { useEffect, useLayoutEffect, useMemo, type RefObject } from 'react'
import { BoxGeometry, CanvasTexture, CylinderGeometry, InstancedMesh, Color, MeshBasicMaterial, MeshStandardMaterial, Object3D, SRGBColorSpace } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

type Edge = { key: string; y: number; z: number; length: number; angle: number }

function makeOakGrain(seed: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 512
  const context = canvas.getContext('2d')!
  let value = seed * 38279 + 1
  const random = () => { value = (value * 1664525 + 1013904223) >>> 0; return value / 4294967296 }
  context.fillStyle = ['#a78761', '#ad8b65', '#a1815c'][seed % 3]
  context.fillRect(0, 0, 128, 512)
  for (let i = 0; i < 80; i++) {
    const x = random() * 128
    const bend = (random() - 0.5) * 18
    context.strokeStyle = i % 5 === 0 ? 'rgba(60,40,24,.16)' : 'rgba(235,211,169,.12)'
    context.lineWidth = 0.4 + random() * 2.2
    context.beginPath()
    context.moveTo(x, 0)
    context.bezierCurveTo(x + bend, 150, x - bend * 0.6, 360, x + bend * 0.3, 512)
    context.stroke()
  }
  const texture = new CanvasTexture(canvas)
  texture.anisotropy = 8
  texture.colorSpace = SRGBColorSpace
  return texture
}

function makeHexEdges() {
  const radius = 0.8
  const width = Math.sqrt(3) * radius
  const seen = new Set<string>()
  const edges: Edge[] = []
  for (let row = 0; row < 2; row++) for (let column = 0; column < 4; column++) {
    const centerY = 3.05 + row * 1.5 * radius
    const centerZ = -7.2 - column * width - row * width / 2
    const vertices = Array.from({ length: 6 }, (_, index) => {
      const angle = index * Math.PI / 3
      return { y: centerY + Math.cos(angle) * radius, z: centerZ + Math.sin(angle) * radius }
    })
    for (let index = 0; index < 6; index++) {
      const a = vertices[index]
      const b = vertices[(index + 1) % 6]
      const endpoints = [a, b].map((p) => `${p.y.toFixed(3)}:${p.z.toFixed(3)}`).sort()
      const key = endpoints.join('|')
      if (seen.has(key)) continue
      seen.add(key)
      edges.push({ key, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, length: Math.hypot(b.y - a.y, b.z - a.z), angle: Math.atan2(b.z - a.z, b.y - a.y) })
    }
  }
  return edges
}

function makeSlats(geometry: RoundedBoxGeometry, materials: MeshStandardMaterial[]) {
  const dummy = new Object3D()
  const createWall = (positions: number[], side: boolean, left = false) => materials.map((material, variation) => {
    const selected = positions.filter((_, index) => index % materials.length === variation)
    const mesh = new InstancedMesh(geometry, material, selected.length)
    mesh.name = side ? `oak_${left ? 'left' : 'right'}_${variation}` : `oak_back_${variation}`
    mesh.castShadow = true
    mesh.receiveShadow = true
    selected.forEach((coordinate, index) => {
      dummy.position.set(side ? left ? -13.6 : 8.1 : coordinate, 4.4, side ? coordinate : -13.78)
      dummy.rotation.set(0, side ? left ? -Math.PI / 2 : Math.PI / 2 : 0, 0)
      dummy.updateMatrix()
      mesh.setMatrixAt(index, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    return mesh
  })
  const back = Array.from({ length: 128 }, (_, index) => -13.5 + index * 0.17)
  const side = Array.from({ length: 113 }, (_, index) => -13.52 + index * 0.17)
  return [...createWall(back, false), ...createWall(side, true), ...createWall(side, true, true)]
}

export function DetailingArchitecture({ hexMaterialRef, oakLevelRef }: {
  hexMaterialRef: RefObject<MeshBasicMaterial | null>
  oakLevelRef: RefObject<{value:number} | null>
}) {
  const resources = useMemo(() => {
    const oak = Array.from({ length: 12 }, (_, index) => makeOakGrain(3 + index * 7))
    const oakLevel = { value: .28 }
    const oakMats = oak.map((map) => {
      const material = new MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.003, roughness: 0.73, metalness: 0 })
      // Subtle bounced light from the recessed strip, fading down each slat.
      material.onBeforeCompile = (shader) => {
        shader.uniforms.oakLevel = oakLevel
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying float oakHeight;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\noakHeight = position.y;')
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float oakHeight;\nuniform float oakLevel;')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0,0.68,0.37) * oakLevel * (0.09 + 0.76 * smoothstep(-2.1,4.24,oakHeight));')
      }
      return material
    })
    const slatGeometry = new RoundedBoxGeometry(0.138, 8.48, 0.12, 2, 0.012)
    return {
      edges: makeHexEdges(),
      tube: new CylinderGeometry(0.028, 0.028, 1, 8),
      oak,
      oakMats,
      oakLevel,
      slatGeometry,
      slats: makeSlats(slatGeometry, oakMats),
      trimGeometry: new BoxGeometry(1, 1, 1),
      frame: new MeshStandardMaterial({ color: '#414648', metalness: 0.68, roughness: 0.48 }),
      led: new MeshBasicMaterial({ color: '#272a2b', toneMapped: false }),
      cove: new MeshBasicMaterial({color:new Color('#c58b50').multiplyScalar(.32)}),
      trim: new MeshStandardMaterial({ color: '#866d50', roughness: 0.72 }),
    }
  }, [])
  useEffect(() => () => {
    resources.tube.dispose()
    resources.slatGeometry.dispose()
    resources.trimGeometry.dispose()
    resources.oak.forEach((texture) => texture.dispose())
    resources.oakMats.forEach((material) => material.dispose())
    resources.frame.dispose()
    resources.led.dispose()
    resources.trim.dispose()
    resources.cove.dispose()
  }, [resources])
  useLayoutEffect(() => {
    hexMaterialRef.current = resources.led
    oakLevelRef.current = resources.oakLevel
    return () => { hexMaterialRef.current = null; oakLevelRef.current = null }
  }, [hexMaterialRef, oakLevelRef, resources])
  return <group name="AMAXI_wall_details">
    {/* The honeycomb profiles are actual tubes in the plane of the right wall. */}
    {resources.slats.map((slats) => <primitive key={slats.name} object={slats} />)}
    <mesh geometry={resources.trimGeometry} material={resources.trim} position={[-2.7, 0.13, -13.64]} scale={[21.7, 0.18, 0.08]} />
    <mesh geometry={resources.trimGeometry} material={resources.trim} position={[7.97, 0.13, -3.99]} scale={[0.08, 0.18, 19.15]} />
    <mesh geometry={resources.trimGeometry} material={resources.trim} position={[7.98, 4.4, -13.63]} scale={[0.075, 8.52, 0.075]} />
    <mesh geometry={resources.trimGeometry} material={resources.frame} position={[-2.7,8.55,-13.49]} scale={[21.6,.15,.24]} />
    <mesh geometry={resources.trimGeometry} material={resources.frame} position={[7.84,8.55,-4.0]} scale={[.24,.15,19.42]} />
    <mesh geometry={resources.trimGeometry} material={resources.cove} position={[-2.7,8.46,-13.61]} scale={[21.5,.027,.05]} />
    <mesh geometry={resources.trimGeometry} material={resources.cove} position={[7.98,8.46,-4.0]} scale={[.05,.027,19.37]} />
    {[0.13, 8.66].map(y => <group key={y}>
      <mesh geometry={resources.trimGeometry} material={resources.frame} position={[-2.7, y, -13.65]} scale={[21.7, 0.12, 0.12]} />
      {[-13.49, 7.98].map(x => <mesh key={x} geometry={resources.trimGeometry} material={resources.frame} position={[x, y, -4]} scale={[0.12, 0.12, 19.6]} />)}
    </group>)}
    <mesh geometry={resources.trimGeometry} material={resources.trim} position={[-13.49, 4.4, -13.63]} scale={[0.12, 8.52, 0.12]} />
    {[2.55, 4.8].flatMap((y) => [-7.35, -12.1].map((z) =>
      <mesh key={`hex-mount-${y}-${z}`} geometry={resources.trimGeometry} material={resources.frame}
        position={[7.98, y, z]} scale={[0.24, 0.055, 0.055]} castShadow />))}
    {resources.edges.map((edge) => <group key={edge.key} position={[7.88, edge.y, edge.z]} rotation={[edge.angle, 0, 0]}>
      <mesh geometry={resources.tube} material={resources.frame} scale={[1.65, edge.length + 0.035, 1.65]} receiveShadow />
      <mesh geometry={resources.tube} material={resources.led} position={[-0.055, 0, 0]} scale={[1, edge.length - 0.018, 1]} />
    </group>)}
  </group>
}
