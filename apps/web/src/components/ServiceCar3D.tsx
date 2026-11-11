import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { CAR_MODEL_URL, DRACO_PATH, OVERVIEW, ZONES, type Quality, type ZoneId } from '../service3d/config'
import { actionAmount, glowLevels, initialDirector, isSettled, smooth, stepDirector } from '../service3d/timeline'

/**
 * Интерактивная машина автосервиса (React Three Fiber). Грузится отдельным чанком только на /service.
 *  - холст занимает весь первый экран: студия (зал, потолочные светильники, пол с отражением) общая
 *    для текста и машины; машина кадрируется в правую часть через смещение проекции камеры;
 *  - frameloop="demand": кадр рисуется только во время перехода, разборки или наведения;
 *  - двигаются только детали, реально существующие в модели (см. ZONES в config.ts).
 */
type Props = {
  active: ZoneId | null
  hover: ZoneId | null
  quality: Quality
  reducedMotion: boolean
  /** Область, в центре которой должна стоять машина (правая колонка первого экрана). */
  stageRef: RefObject<HTMLElement | null>
  onPick: (id: ZoneId) => void
  onHover: (id: ZoneId | null) => void
  onReady: () => void
  onError: () => void
  /** Состояние сцены для тестов и подписи: «узел|run» или «узел|done». */
  onState?: (state: string) => void
}

const GLOW = new THREE.Color(0xffc400)
const REVEAL = new THREE.Color(0xffb020)
const tint = new THREE.Color()
type ZoneMat = THREE.MeshStandardMaterial & { userData: { base?: THREE.Color } }

type Move = {
  obj: THREE.Object3D
  restPos: THREE.Vector3
  restQuat: THREE.Quaternion
  steps: { zone: ZoneId; at: [number, number]; offset?: THREE.Vector3; axis?: THREE.Vector3; angle?: number }[]
}
type Rig = {
  scene: THREE.Group
  part: Map<ZoneId, ZoneMat[]>
  reveal: Map<ZoneId, ZoneMat[]>
  moves: Move[]
  hover: Map<ZoneId, number>
}

/** Клонирует материалы деталей (с потомками), чтобы подсветка не задевала соседние детали. */
function cloneMats(root: THREE.Object3D | undefined, out: ZoneMat[]) {
  root?.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    const clone = (src: THREE.Material) => {
      if (!(src instanceof THREE.MeshStandardMaterial)) return src
      const c = src.clone() as ZoneMat
      c.userData.base = c.emissive.clone().multiplyScalar(c.emissiveIntensity)
      c.emissiveIntensity = 1
      out.push(c)
      return c
    }
    m.material = Array.isArray(m.material) ? m.material.map(clone) : clone(m.material)
  })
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
        scene.updateMatrixWorld(true)
        scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true } })
        const part = new Map<ZoneId, ZoneMat[]>()
        const reveal = new Map<ZoneId, ZoneMat[]>()
        const byObj = new Map<THREE.Object3D, Move>()
        const parentInv = new THREE.Quaternion()
        for (const z of ZONES) {
          if (!z.model) continue
          const p: ZoneMat[] = []
          const r: ZoneMat[] = []
          for (const name of z.model.highlight) cloneMats(scene.getObjectByName(name), p)
          for (const name of z.model.reveal ?? []) cloneMats(scene.getObjectByName(name), r)
          part.set(z.id, p)
          reveal.set(z.id, r)
          for (const a of z.model.actions) {
            const obj = scene.getObjectByName(a.node)
            if (!obj?.parent) continue
            // смещения и оси заданы в системе машины — переводим в систему родителя детали
            obj.parent.getWorldQuaternion(parentInv).invert()
            let mv = byObj.get(obj)
            if (!mv) { mv = { obj, restPos: obj.position.clone(), restQuat: obj.quaternion.clone(), steps: [] }; byObj.set(obj, mv) }
            mv.steps.push(a.kind === 'move'
              ? { zone: z.id, at: a.at, offset: new THREE.Vector3(...a.offset).applyQuaternion(parentInv) }
              : { zone: z.id, at: a.at, axis: new THREE.Vector3(...a.axis).normalize().applyQuaternion(parentInv).normalize(), angle: a.angle })
          }
          for (const name of [...z.model.highlight, ...(z.model.reveal ?? []), ...z.model.actions.map((a) => a.node)])
            scene.getObjectByName(name)?.traverse((o) => { o.userData.zone = z.id })
        }
        setRig({ scene, part, reveal, moves: [...byObj.values()], hover: new Map(ZONES.map((z) => [z.id, 0])) })
        cb.current.onReady()
      },
      undefined,
      () => { if (alive) cb.current.onError() },
    )
    return () => { alive = false; draco.dispose() }
  }, [])
  return rig
}

/** Общие данные кадрирования: соотношение сторон области машины (для отъезда камеры на узких экранах). */
type FrameInfo = { stageAspect: number }

/**
 * Режиссёр: один useFrame ведёт и камеру, и детали по сценарию из timeline.ts —
 * подлёт камеры → подсветка → снятие детали → открытие внутреннего узла; при смене услуги — обратный порядок.
 */
function Director({ rig, active, hover, reducedMotion, frame, onState }: { rig: Rig; frame: RefObject<FrameInfo> } & Pick<Props, 'active' | 'hover' | 'reducedMotion' | 'onState'>) {
  const { camera, invalidate } = useThree()
  const st = useRef(initialDirector())
  const leg = useRef({ n: -1, fromPos: new THREE.Vector3(...OVERVIEW.position), fromTarget: new THREE.Vector3(...OVERVIEW.target) })
  const look = useRef(new THREE.Vector3(...OVERVIEW.target))
  const label = useRef('')
  const tmp = useMemo(() => ({ pos: new THREE.Vector3(), target: new THREE.Vector3(), q: new THREE.Quaternion(), q2: new THREE.Quaternion() }), [])
  useEffect(() => { invalidate() }, [active, hover, invalidate])

  useFrame((_, rawDt) => {
    // при frameloop="demand" первый кадр после простоя получает dt за всё время простоя — считаем его одним кадром;
    // в остальных кадрах берём реальное время, чтобы на медленных устройствах сценарий не растягивался
    const dt = rawDt > 0.25 ? 1 / 60 : rawDt
    const s = (st.current = stepDirector(st.current, active, dt, reducedMotion))

    // --- камера
    const preset = ZONES.find((z) => z.id === s.shown)?.model?.camera ?? OVERVIEW
    tmp.target.set(...preset.target)
    tmp.pos.set(...preset.position)
    const aspect = frame.current.stageAspect
    if (aspect < 1.4) tmp.pos.sub(tmp.target).multiplyScalar(Math.min(1.7, 1.4 / aspect)).add(tmp.target)
    if (leg.current.n !== s.leg) {
      leg.current.n = s.leg
      leg.current.fromPos.copy(camera.position)
      leg.current.fromTarget.copy(look.current)
    }
    const c = smooth(s.cam)
    camera.position.lerpVectors(leg.current.fromPos, tmp.pos, c)
    look.current.lerpVectors(leg.current.fromTarget, tmp.target, c)
    camera.lookAt(look.current)

    // --- детали
    for (const mv of rig.moves) {
      mv.obj.position.copy(mv.restPos)
      mv.obj.quaternion.copy(mv.restQuat)
      for (const step of mv.steps) {
        const e = step.zone === s.shown ? actionAmount(s.u, step.at) : 0
        if (e === 0) continue
        if (step.offset) mv.obj.position.addScaledVector(step.offset, e)
        if (step.axis) mv.obj.quaternion.premultiply(tmp.q.setFromAxisAngle(step.axis, step.angle! * e))
      }
    }

    // --- подсветка: сценарий + наведение (наведение мягко догоняет)
    let hoverMoving = false
    const k = reducedMotion ? 1 : Math.min(1, dt * 6)
    for (const z of ZONES) {
      if (!z.model) continue
      const h0 = rig.hover.get(z.id)!
      const hGoal = hover === z.id && s.shown !== z.id ? 0.45 : 0
      const h = Math.abs(hGoal - h0) < 0.003 ? hGoal : h0 + (hGoal - h0) * k
      if (h !== hGoal) hoverMoving = true
      rig.hover.set(z.id, h)
      const g = glowLevels(s, z.id, !!z.model.reveal?.length)
      const strength = z.model.glow ?? 0.16
      for (const m of rig.part.get(z.id) ?? []) m.emissive.copy(m.userData.base!).add(tint.copy(GLOW).multiplyScalar(Math.max(g.part, h) * strength))
      for (const m of rig.reveal.get(z.id) ?? []) m.emissive.copy(m.userData.base!).add(tint.copy(REVEAL).multiplyScalar(g.reveal * 0.035))
    }

    const settled = isSettled(s, active)
    const next = `${s.shown ?? 'overview'}|${settled ? 'done' : 'run'}`
    if (next !== label.current) { label.current = next; onState?.(next) }
    if (!settled || hoverMoving) invalidate()
  })
  return null
}

function Car({ rig, onPick, onHover }: { rig: Rig } & Pick<Props, 'onPick' | 'onHover'>) {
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

/** Смещение проекции и масштаб: ракурсы из config.ts заполняют область машины, зал продолжается вокруг. */
function applyFraming(cam: THREE.PerspectiveCamera, canvasEl: HTMLCanvasElement, stage: HTMLElement | null, frame: FrameInfo) {
  const canvas = canvasEl.getBoundingClientRect()
  if (!stage || canvas.width < 2 || canvas.height < 2) return false
  const r = stage.getBoundingClientRect()
  const W = canvas.width
  const H = canvas.height
  const cx = r.left + r.width / 2 - canvas.left
  const cy = r.top + r.height / 2 - canvas.top
  cam.aspect = W / H
  // fov камеры относится к высоте области машины; весь холст видит шире — это и есть зал вокруг
  cam.zoom = Math.min(1, r.height / H)
  cam.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H)
  cam.updateProjectionMatrix()
  frame.stageAspect = r.width / Math.max(1, r.height)
  return true
}

/**
 * Кадрирование: холст во весь первый экран, а машина — в центре области stageRef.
 * Смещаем центр проекции (setViewOffset) и масштабируем так, чтобы ракурсы из config.ts
 * заполняли именно эту область, а зал продолжался вокруг неё без границ.
 */
function Framing({ stageRef, frame }: { stageRef: RefObject<HTMLElement | null>; frame: RefObject<FrameInfo> }) {
  const get = useThree((s) => s.get)
  const size = useThree((s) => s.size)
  useEffect(() => {
    const { camera, gl, invalidate } = get()
    const apply = () => { if (applyFraming(camera as THREE.PerspectiveCamera, gl.domElement, stageRef.current, frame.current)) invalidate() }
    apply()
    const ro = new ResizeObserver(apply)
    if (stageRef.current) ro.observe(stageRef.current)
    ro.observe(gl.domElement)
    return () => ro.disconnect()
  }, [get, size, stageRef, frame])
  return null
}

const FLOOR_SIZE = 70
const FOG = '#07080a'

/** Окружение для отражений в краске: тот же зал — тёмная комната с потолочными линиями света и боковыми панелями. */
function makeEnvScene() {
  const s = new THREE.Scene()
  const basic = (c: THREE.ColorRepresentation, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })
  const room = new THREE.Mesh(new THREE.BoxGeometry(26, 9, 26), new THREE.MeshBasicMaterial({ color: 0x0a0b0d, side: THREE.BackSide }))
  room.position.y = 4.5
  s.add(room)
  for (let i = -2; i <= 2; i++) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 11), basic(0xffffff, 4.2))
    strip.rotation.x = Math.PI / 2
    strip.position.set(i * 1.9, 3.6, 0)
    s.add(strip)
  }
  const box = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 5.2), basic(0xe9eef6, 1.6))
  box.rotation.x = Math.PI / 2
  box.position.set(0, 3.5, 0)
  s.add(box)
  for (const x of [-6.5, 6.5]) {
    const side = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 1.1), basic(0xdfe6f0, 0.9))
    side.rotation.y = Math.PI / 2
    side.position.set(x, 1.7, 0)
    s.add(side)
  }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), basic(0x050506))
  floor.rotation.x = -Math.PI / 2
  s.add(floor)
  return s
}

/** Текстура пола: тёмный полированный бетон со швами плит, лёгким зерном и мягкой тенью-«контактом» под машиной. */
function makeFloorTexture() {
  const s = 1024
  const span = 16 // метров на текстуру
  const c = document.createElement('canvas')
  c.width = c.height = s
  const g = c.getContext('2d')!
  g.fillStyle = 'rgba(12,13,16,0.9)'
  g.fillRect(0, 0, s, s)
  // зерно бетона
  const img = g.getImageData(0, 0, s, s)
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rnd() - 0.5) * 7
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n
  }
  g.putImageData(img, 0, 0)
  // швы плит 2 × 2 м, затухают к краям
  const ppm = s / span
  g.lineWidth = 1.2
  for (let m = -8; m <= 8; m += 2) {
    const p = s / 2 + m * ppm
    const a = 0.09 * Math.max(0, 1 - Math.abs(m) / 9)
    g.strokeStyle = `rgba(0,0,0,${a * 3})`
    g.beginPath(); g.moveTo(p, 0); g.lineTo(p, s); g.moveTo(0, p); g.lineTo(s, p); g.stroke()
  }
  // мягкая тень под машиной (окклюзия у пола); жёсткую тень даёт верхний свет
  const sh = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s * 0.2)
  sh.addColorStop(0, 'rgba(2,2,3,0.97)')
  sh.addColorStop(0.55, 'rgba(4,4,5,0.94)')
  sh.addColorStop(1, 'rgba(12,13,16,0)')
  g.save(); g.translate(s / 2, s / 2); g.scale(0.6, 1.12); g.translate(-s / 2, -s / 2)
  g.fillStyle = sh; g.fillRect(0, 0, s, s); g.restore()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
  // текстура покрывает центральные span метров пола; дальше повторяется краевой (ровный) цвет
  const k = FLOOR_SIZE / span
  t.repeat.set(k, k)
  t.offset.set(0.5 - k / 2, 0.5 - k / 2)
  return t
}

function Studio({ quality }: { quality: Quality }) {
  const gl = useThree((s) => s.gl)
  const env = useMemo(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const envScene = makeEnvScene()
    const rt = pmrem.fromScene(envScene, 0.035)
    pmrem.dispose()
    envScene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose() } })
    return rt
  }, [gl])
  useEffect(() => () => env.dispose(), [env])

  // зеркальная подложка пола: пониженное разрешение даёт мягкое, размытое отражение
  const mirror = useMemo(() => {
    const scale = quality === 'high' ? 0.5 : 0.33
    const r = new Reflector(new THREE.PlaneGeometry(FLOOR_SIZE, FLOOR_SIZE), {
      textureWidth: Math.round(Math.min(1400, window.innerWidth) * scale),
      textureHeight: Math.round(Math.min(900, window.innerHeight) * scale),
      color: 0x8c9098,
      clipBias: 0.003,
    })
    r.rotation.x = -Math.PI / 2
    r.position.y = -0.002
    return r
    // размер текстуры зеркала выбирается один раз — при изменении окна достаточно масштабирования
  }, [quality])
  useEffect(() => () => { mirror.geometry.dispose(); (mirror.material as THREE.Material).dispose(); mirror.dispose() }, [mirror])

  const floor = useMemo(() => makeFloorTexture(), [])
  useEffect(() => () => floor.dispose(), [floor])

  // потолочные светильники: ряды линий уходят вглубь зала и растворяются в темноте
  const strips = useMemo(() => {
    const list: [number, number, number][] = []
    for (let x = -12; x <= 6; x += 3) for (let z = -18; z <= 6; z += 6) list.push([x, 3.6, z])
    return list
  }, [])

  return (
    <>
      <color attach="background" args={[FOG]} />
      <fog attach="fog" args={[FOG, 7, 21]} />
      <primitive object={env.texture} attach="environment" />
      <primitive object={mirror} />
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.001, 0]} receiveShadow>
        <planeGeometry args={[FLOOR_SIZE, FLOOR_SIZE]} />
        <meshStandardMaterial map={floor} transparent roughness={0.6} metalness={0} envMapIntensity={0.25} depthWrite={false} />
      </mesh>
      {strips.map((p, i) => (
        <mesh key={i} position={p}>
          <boxGeometry args={[0.16, 0.05, 4.6]} />
          <meshBasicMaterial color="#cfd6e0" />
        </mesh>
      ))}
      {/* верхний свет даёт контактную тень; тень мягкая (PCF Soft) */}
      <directionalLight position={[0.8, 9, 1.6]} intensity={2.1} castShadow
        shadow-mapSize={quality === 'high' ? [2048, 2048] : [1024, 1024]} shadow-bias={-0.0004} shadow-normalBias={0.02}
        shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4} shadow-camera-near={2} shadow-camera-far={14} />
      <directionalLight position={[5, 2.6, 4]} intensity={0.9} color="#e8ecf2" />
      <directionalLight position={[-5, 3, -6]} intensity={0.45} color="#cdd6e4" />
      <hemisphereLight args={['#c9d2de', '#050506', 0.18]} />
    </>
  )
}

export default function ServiceCar3D(props: Props) {
  const rig = useCarModel(props.onReady, props.onError)
  const frame = useRef<FrameInfo>({ stageAspect: 1.6 })
  const { quality } = props
  return (
    <Canvas
      frameloop="demand"
      shadows="soft"
      dpr={[1, quality === 'high' ? 1.5 : 1.25]}
      gl={{ antialias: quality === 'high', powerPreference: 'default' }}
      camera={{ fov: 30, near: 0.1, far: 60, position: OVERVIEW.position }}
      onCreated={({ gl, scene }) => {
        scene.environmentIntensity = 1.25
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.12
        gl.outputColorSpace = THREE.SRGBColorSpace
        gl.debug.checkShaderErrors = false
      }}
      aria-hidden
    >
      <Framing stageRef={props.stageRef} frame={frame} />
      <Studio quality={quality} />
      {rig && <Car rig={rig} onPick={props.onPick} onHover={props.onHover} />}
      {rig && <Director rig={rig} active={props.active} hover={props.hover} reducedMotion={props.reducedMotion} frame={frame} onState={props.onState} />}
    </Canvas>
  )
}
