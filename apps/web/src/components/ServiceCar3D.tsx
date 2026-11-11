import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { CAR_MODEL_URL, DRACO_PATH, OVERVIEW, ZONES, type Quality, type ZoneId } from '../service3d/config'

/**
 * Интерактивная машина автосервиса (React Three Fiber). Грузится отдельным чанком только на /service.
 *  - frameloop="demand": кадр рисуется только во время перехода камеры, движения детали или наведения;
 *    в покое сцена не нагружает GPU;
 *  - движение камеры ограничено заранее заданными ракурсами (без свободного вращения);
 *  - двигаются только детали, реально существующие в модели (см. ZONES в config.ts).
 */
type Props = {
  active: ZoneId | null
  hover: ZoneId | null
  quality: Quality
  reducedMotion: boolean
  onPick: (id: ZoneId) => void
  onHover: (id: ZoneId | null) => void
  onReady: () => void
  onError: () => void
}

const GLOW = new THREE.Color(0xffc400)
const tint = new THREE.Color()
type ZoneMat = THREE.MeshStandardMaterial & { userData: { base?: THREE.Color; zone?: ZoneId } }

type Rig = {
  scene: THREE.Group
  mats: Map<ZoneId, ZoneMat[]>
  moves: { zone: ZoneId; obj: THREE.Object3D; restPos: THREE.Vector3; restQuat: THREE.Quaternion; offset?: THREE.Vector3; axis?: THREE.Vector3; angle?: number }[]
  progress: Map<ZoneId, number>
  glow: Map<ZoneId, number>
}

function useCarModel(onReady: () => void, onError: () => void) {
  const [rig, setRig] = useState<Rig | null>(null)
  const cb = useRef({ onReady, onError })
  useEffect(() => { cb.current = { onReady, onError } })
  useEffect(() => {
    let alive = true
    const draco = new DRACOLoader().setDecoderPath(DRACO_PATH)
    const loader = new GLTFLoader().setDRACOLoader(draco)
    loader.load(
      CAR_MODEL_URL,
      (gltf) => {
        if (!alive) return
        const scene = gltf.scene
        const mats = new Map<ZoneId, ZoneMat[]>()
        const moves: Rig['moves'] = []
        for (const z of ZONES) {
          if (!z.model) continue
          const list: ZoneMat[] = []
          // подсветка: материалы деталей зоны клонируем, чтобы не трогать соседние детали
          for (const name of z.model.highlight) {
            scene.getObjectByName(name)?.traverse((o) => {
              const m = o as THREE.Mesh
              if (!m.isMesh) return
              const clone = (src: THREE.Material) => {
                if (!(src instanceof THREE.MeshStandardMaterial)) return src
                const c = src.clone() as ZoneMat
                c.userData.base = c.emissive.clone().multiplyScalar(c.emissiveIntensity)
                c.emissiveIntensity = 1
                list.push(c)
                return c
              }
              m.material = Array.isArray(m.material) ? m.material.map(clone) : clone(m.material)
            })
          }
          mats.set(z.id, list)
          for (const a of z.model.actions) {
            const obj = scene.getObjectByName(a.node)
            if (!obj) continue
            moves.push({
              zone: z.id, obj, restPos: obj.position.clone(), restQuat: obj.quaternion.clone(),
              offset: a.kind === 'move' ? new THREE.Vector3(...a.offset) : undefined,
              axis: a.kind === 'rotate' ? new THREE.Vector3(...a.axis).normalize() : undefined,
              angle: a.kind === 'rotate' ? a.angle : undefined,
            })
          }
          // выбор кликом/касанием по деталям зоны
          for (const name of [...z.model.highlight, ...z.model.actions.map((a) => a.node)])
            scene.getObjectByName(name)?.traverse((o) => { o.userData.zone = z.id })
        }
        setRig({ scene, mats, moves, progress: new Map(ZONES.map((z) => [z.id, 0])), glow: new Map(ZONES.map((z) => [z.id, 0])) })
        cb.current.onReady()
      },
      undefined,
      () => { if (alive) cb.current.onError() },
    )
    return () => { alive = false; draco.dispose() }
  }, [])
  return rig
}

function Car({ rig, active, hover, reducedMotion, onPick, onHover }: { rig: Rig } & Pick<Props, 'active' | 'hover' | 'reducedMotion' | 'onPick' | 'onHover'>) {
  const invalidate = useThree((s) => s.invalidate)
  const q = useMemo(() => new THREE.Quaternion(), [])
  useEffect(() => { invalidate() }, [active, hover, invalidate])

  useFrame((_, dt) => {
    // при frameloop="demand" первый кадр после простоя получает dt в секунды — ограничиваем, иначе переход «прыгает»
    const k = reducedMotion ? 1 : Math.min(1, Math.min(dt, 1 / 30) * 5)
    let moving = false
    for (const z of ZONES) {
      const p = rig.progress.get(z.id)!
      const goal = active === z.id ? 1 : 0
      const next = Math.abs(goal - p) < 0.002 ? goal : p + (goal - p) * k
      if (next !== goal) moving = true
      rig.progress.set(z.id, next)
      const g = rig.glow.get(z.id)!
      const gGoal = active === z.id ? 1 : hover === z.id ? 0.45 : 0
      const gNext = Math.abs(gGoal - g) < 0.002 ? gGoal : g + (gGoal - g) * k
      if (gNext !== gGoal) moving = true
      rig.glow.set(z.id, gNext)
      // подсветка добавляется к собственному свечению детали: фары становятся ярче, краска — лишь тёплый отсвет
      const strength = z.model?.glow ?? 0.16
      for (const m of rig.mats.get(z.id) ?? []) m.emissive.copy(m.userData.base!).add(tint.copy(GLOW).multiplyScalar(gNext * strength))
    }
    for (const mv of rig.moves) {
      const p = rig.progress.get(mv.zone)!
      const e = p * p * (3 - 2 * p) // плавный старт и остановка
      if (mv.offset) mv.obj.position.copy(mv.restPos).addScaledVector(mv.offset, e)
      if (mv.axis && mv.angle !== undefined) mv.obj.quaternion.copy(mv.restQuat).multiply(q.setFromAxisAngle(mv.axis, mv.angle * e))
    }
    if (moving) invalidate()
  })

  const zoneOf = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    let o: THREE.Object3D | null = e.object
    while (o && !o.userData.zone) o = o.parent
    return (o?.userData.zone as ZoneId | undefined) ?? null
  }
  return (
    <primitive
      object={rig.scene}
      onPointerMove={(e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); const z = zoneOf(e); onHover(z); document.body.style.cursor = z ? 'pointer' : '' }}
      onPointerOut={() => { onHover(null); document.body.style.cursor = '' }}
      onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); const z = zoneOf(e); if (z) onPick(z) }}
    />
  )
}

/** Камера: плавный переход к ракурсу выбранного узла, без свободного вращения. */
function CameraRig({ active, reducedMotion }: { active: ZoneId | null; reducedMotion: boolean }) {
  const { camera, invalidate, size } = useThree()
  const target = useRef(new THREE.Vector3(...OVERVIEW.target))
  const goalPos = useMemo(() => new THREE.Vector3(), [])
  const goalTarget = useMemo(() => new THREE.Vector3(), [])
  useEffect(() => { invalidate() }, [active, size, invalidate])
  useFrame((_, dt) => {
    const preset = ZONES.find((z) => z.id === active)?.model?.camera ?? OVERVIEW
    goalPos.set(...preset.position)
    goalTarget.set(...preset.target)
    // узкий экран: камера отходит, чтобы машина помещалась целиком
    const aspect = size.width / Math.max(1, size.height)
    if (aspect < 1.4) goalPos.sub(goalTarget).multiplyScalar(Math.min(1.6, 1.4 / aspect)).add(goalTarget)
    const k = reducedMotion ? 1 : Math.min(1, Math.min(dt, 1 / 30) * 3.2)
    camera.position.lerp(goalPos, k)
    target.current.lerp(goalTarget, k)
    camera.lookAt(target.current)
    if (camera.position.distanceTo(goalPos) > 0.002 || target.current.distanceTo(goalTarget) > 0.002) invalidate()
  })
  return null
}

/** Тёмная студия: окружение для отражений (считается один раз), пол с мягким светом и тонкой сеткой. */
function Studio() {
  const gl = useThree((s) => s.gl)
  const env = useMemo(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const rt = pmrem.fromScene(new RoomEnvironment(), 0.04)
    pmrem.dispose()
    return rt
  }, [gl])
  useEffect(() => () => env.dispose(), [env])

  const floorTex = useMemo(() => {
    const s = 1024
    const c = document.createElement('canvas')
    c.width = c.height = s
    const g = c.getContext('2d')!
    const bg = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
    // центр чуть светлее, к краю — полностью прозрачно: пол растворяется в фоне студии без линии горизонта
    bg.addColorStop(0, 'rgba(34,37,43,1)')
    bg.addColorStop(0.4, 'rgba(20,22,26,1)')
    bg.addColorStop(0.75, 'rgba(12,13,15,0.85)')
    bg.addColorStop(1, 'rgba(11,12,14,0)')
    g.fillStyle = bg
    g.fillRect(0, 0, s, s)
    // тонкая сетка 1 м (пол 16 м → 64 px на метр), гаснет к краям
    for (let i = 0; i <= 16; i++) {
      const p = (i / 16) * s
      for (const [x0, y0, x1, y1] of [[p, 0, p, s], [0, p, s, p]] as const) {
        const lg = g.createLinearGradient(x0, y0, x1, y1)
        lg.addColorStop(0, 'rgba(255,255,255,0)')
        lg.addColorStop(0.5, `rgba(255,255,255,${0.07 * (1 - Math.abs(i - 8) / 9)})`)
        lg.addColorStop(1, 'rgba(255,255,255,0)')
        g.strokeStyle = lg
        g.lineWidth = 1.5
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke()
      }
    }
    // тень под машиной
    const sh = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s * 0.17)
    sh.addColorStop(0, 'rgba(0,0,0,0.75)')
    sh.addColorStop(1, 'rgba(0,0,0,0)')
    g.save(); g.translate(s / 2, s / 2); g.scale(0.62, 1.15); g.translate(-s / 2, -s / 2)
    g.fillStyle = sh; g.fillRect(0, 0, s, s); g.restore()
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 4
    return t
  }, [])

  return (
    <>
      {/* окружение для отражений в краске; интенсивность задаётся в onCreated */}
      <primitive object={env.texture} attach="environment" />
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.001, 0.2]}>
        <circleGeometry args={[8, 64]} />
        <meshStandardMaterial map={floorTex} color="#2c3036" roughness={0.85} metalness={0} envMapIntensity={0.15} transparent depthWrite={false} />
      </mesh>
      <directionalLight position={[3, 6, 4]} intensity={1.6} />
      <directionalLight position={[-4, 3, -5]} intensity={0.7} color="#e8ecf2" />
      <hemisphereLight args={['#dfe6f0', '#0b0c0e', 0.35]} />
    </>
  )
}

export default function ServiceCar3D(props: Props) {
  const rig = useCarModel(props.onReady, props.onError)
  const { quality } = props
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, quality === 'high' ? 1.5 : 1.25]}
      gl={{ antialias: quality === 'high', alpha: true, powerPreference: 'default' }}
      camera={{ fov: 30, near: 0.1, far: 60, position: OVERVIEW.position }}
      onCreated={({ gl, scene }) => {
        scene.environmentIntensity = 0.55
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.05
        gl.outputColorSpace = THREE.SRGBColorSpace
        gl.debug.checkShaderErrors = false
      }}
      aria-hidden
    >
      <Studio />
      {rig && <Car rig={rig} active={props.active} hover={props.hover} reducedMotion={props.reducedMotion} onPick={props.onPick} onHover={props.onHover} />}
      <CameraRig active={props.active} reducedMotion={props.reducedMotion} />
    </Canvas>
  )
}
