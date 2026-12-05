import { useEffect, useMemo } from 'react'
import { BoxGeometry, CylinderGeometry, MeshStandardMaterial, CatmullRomCurve3, TubeGeometry, Vector3 } from 'three'

// A stationary two-post lift in the neighbouring bay, clear of the BMW lane.
export function ServiceLift() {
  const r = useMemo(() => ({
    hose: new TubeGeometry(new CatmullRomCurve3([new Vector3(-1.72, 1.1, -0.28), new Vector3(-1.88, 2.3, -0.23), new Vector3(-1.7, 3.75, -0.22), new Vector3(-1.43, 3.8, -0.1)]), 24, 0.018, 6, false),
    box: new BoxGeometry(1, 1, 1),
    cylinder: new CylinderGeometry(0.5, 0.5, 1, 12),
    painted: new MeshStandardMaterial({ color: '#666c6e', metalness: 0.45, roughness: 0.52 }),
    carriage: new MeshStandardMaterial({ color: '#909798', metalness: 0.58, roughness: 0.42 }),
    edge: new MeshStandardMaterial({ color: '#414749', metalness: 0.35, roughness: 0.6 }),
    safety: new MeshStandardMaterial({ color: '#e4bb2b', metalness: 0.12, roughness: 0.67 }),
    rubber: new MeshStandardMaterial({ color: '#171a1b', metalness: 0.02, roughness: 0.9 }),
  }), [])
  useEffect(() => () => Object.values(r).forEach((resource) => resource.dispose()), [r])

  const block = (key: string, position: [number, number, number], size: [number, number, number], material = r.painted) =>
    <mesh key={key} geometry={r.box} material={material} position={position} scale={size} castShadow receiveShadow />

  const arm = (side: number, front: number) => {
    const startX = side * 1.43
    const startZ = front * 0.23
    const endX = side * 0.33
    const endZ = front * 0.73
    const dx = endX - startX
    const dz = endZ - startZ
    return <group key={`arm-${side}-${front}`}>
      <mesh geometry={r.box} material={r.carriage}
        position={[(startX + endX) / 2, 0.22, (startZ + endZ) / 2]}
        rotation={[0, -Math.atan2(dz, dx), 0]}
        scale={[Math.hypot(dx, dz), 0.12, 0.19]} castShadow receiveShadow />
      <mesh geometry={r.cylinder} material={r.edge}
        position={[startX, 0.22, startZ]} scale={[0.21, 0.15, 0.21]} castShadow />
      <mesh geometry={r.box} material={r.painted} position={[(startX + endX) / 2, 0.235, (startZ + endZ) / 2]} rotation={[0, -Math.atan2(dz, dx), 0]} scale={[Math.hypot(dx, dz) * 0.55, 0.14, 0.23]} castShadow />
      <mesh geometry={r.cylinder} material={r.carriage} position={[endX, 0.26, endZ]} scale={[0.085, 0.13, 0.085]} castShadow />
      <mesh geometry={r.cylinder} material={r.rubber}
        position={[endX, 0.32, endZ]} scale={[0.28, 0.09, 0.28]} castShadow receiveShadow />
    </group>
  }

  return <group name="AMAXI_adjacent_service_lift" position={[-5.6, -0.055, -7.8]}>
    {[-1, 1].map((side) => <group key={side}>
      {block(`base-${side}`, [side * 1.43, 0.075, 0], [0.88, 0.15, 1.04], r.edge)}
      {[-0.3, 0.3].map((z) => [-0.32, 0.32].map((x) =>
        <mesh key={`anchor-${side}-${x}-${z}`} geometry={r.cylinder} material={r.carriage}
          position={[side * 1.43 + x, 0.16, z]} scale={[0.075, 0.03, 0.075]} />))}
      {block(`column-${side}`, [side * 1.43, 2.07, -0.06], [0.46, 4.0, 0.36])}
      {block(`rail-left-${side}`, [side * 1.43 - 0.18, 2.07, 0.16], [0.095, 3.84, 0.13], r.edge)}
      {block(`rail-right-${side}`, [side * 1.43 + 0.18, 2.07, 0.16], [0.095, 3.84, 0.13], r.edge)}
      {block(`head-${side}`, [side * 1.43, 4.11, 0.02], [0.57, 0.13, 0.52], r.carriage)}
      {block(`slider-${side}`, [side * 1.43, 0.59, 0.23], [0.65, 0.69, 0.23], r.carriage)}
      {block(`guard-${side}`, [side * 1.43, 0.51, 0.37], [0.58, 0.41, 0.055], r.safety)}
      {arm(side, -1)}
      {arm(side, 1)}
    </group>)}
    <mesh geometry={r.hose} material={r.rubber} castShadow />
    {block('reservoir', [-1.85, 0.86, -0.12], [0.34, 0.55, 0.32], r.edge)}
    <mesh geometry={r.cylinder} material={r.carriage} position={[-1.85, 1.27, -0.12]} scale={[0.26, 0.3, 0.26]} castShadow />
    {[-1, 1].map(side => <group key={`mechanism-${side}`}>
      <mesh geometry={r.cylinder} material={r.carriage} position={[side * 1.43, 2.2, 0.19]} scale={[0.065, 3.25, 0.065]} castShadow />
      {Array.from({length: 12}, (_,i) => block(`lock-${i}`, [side * 1.43 + 0.13, 0.95 + i * 0.23, 0.245], [0.075, 0.045, 0.05], r.rubber))}
      {block(`bumper-${side}`, [side * 1.43, 0.85, 0.4], [0.32, 0.14, 0.06], r.rubber)}
    </group>)}
    {block('control-case' , [-1.09, 1.48, 0.43], [0.32, 0.53, 0.19], r.edge)}
    {block('control-face', [-1.09, 1.48, 0.537], [0.27, 0.45, 0.025], r.carriage)}
    <mesh geometry={r.cylinder} material={r.safety} position={[-1.12, 1.58, 0.56]}
      rotation={[Math.PI / 2, 0, 0]} scale={[0.075, 0.025, 0.075]} />
    <mesh geometry={r.cylinder} material={r.rubber} position={[-1.08, 1.37, 0.56]}
      rotation={[Math.PI / 2, 0, 0]} scale={[0.052, 0.025, 0.052]} />
  </group>
}
