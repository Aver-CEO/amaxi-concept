import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { CAR_MODEL_URL, OVERVIEW, ZONES, type Quality, type ZoneId } from '../service3d/config'
import { directorPhase, directorShade, glowLevels, initialDirector, isSettled, maintenancePose, smooth, stepDirector } from '../service3d/timeline'
import { isExtraZone, loadOperation, type ExtraZone } from '../service3d/operations'
import type { Operation } from '../service3d/operations/geometry'
import { createMercedesRig, type MercedesRig } from '../service3d/mercedesRig'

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
  onHover: (id: ZoneId, point: { x: number; y: number }) => void
  onReady: () => void
  onShade: (opacity: number) => void
  onError: () => void
  /** WebGL-контекст вернулся после потери: сцену нужно создать заново. */
  onRestore: () => void
  /** Состояние сцены для тестов и подписи: «узел|run» или «узел|done». */
  onState?: (state: string, phase: string) => void
}

type Resources = { geometries: Set<THREE.BufferGeometry>; materials: Set<THREE.Material>; textures: Set<THREE.Texture> }

function collect(roots: (THREE.Object3D | undefined)[]): Resources {
  const out: Resources = { geometries: new Set(), materials: new Set(), textures: new Set() }
  for (const root of roots) root?.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return
    out.geometries.add(node.geometry)
    for (const material of (Array.isArray(node.material) ? node.material : [node.material])) {
      out.materials.add(material)
      for (const val of Object.values(material)) if (val instanceof THREE.Texture) out.textures.add(val)
    }
  })
  return out
}

/** Освобождает ресурсы root; keep — то, что ещё нужно машине (клон материала делит с ней текстуры). */
function disposeRig(root: THREE.Object3D, keep?: Resources) {
  const own = collect([root])
  own.geometries.forEach(geometry => { if (!keep?.geometries.has(geometry)) geometry.dispose() })
  own.materials.forEach(material => { if (!keep?.materials.has(material)) material.dispose() })
  own.textures.forEach(texture => { if (!keep?.textures.has(texture)) texture.dispose() })
}

function useCarModel(onError: () => void) {
  const [rig, setRig] = useState<MercedesRig | null>(null)
  const error = useRef(onError)
  useEffect(() => { error.current = onError }, [onError])
  useEffect(() => {
    let alive = true
    let result: MercedesRig | undefined
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    loader.load(CAR_MODEL_URL, ({ scene }) => {
      if (!alive) { disposeRig(scene); return }
      try {
        result = createMercedesRig(scene)
        setRig(result)
      } catch {
        disposeRig(scene)
        error.current()
      }
    }, undefined, () => { if (alive) error.current() })
    return () => {
      alive = false
      if (result) { disposeRig(result.scene); result.hotspots.forEach(([,object])=>disposeRig(object)) }
    }
  }, [])
  return rig
}

function useOperations(rig: MercedesRig, selected: ZoneId | null) {
  const { gl, camera, scene } = useThree()
  const [operations] = useState(() => new Map<ExtraZone,Operation>())
  const [loaded, setLoaded] = useState(0)
  useEffect(() => {
    if (!isExtraZone(selected) || operations.has(selected)) return
    let cancelled = false
    let pending: THREE.Group | undefined
    const discard = () => {
      if (!pending) return
      pending.removeFromParent()
      // операция клонирует материалы кузова и стёкол: общие текстуры машины не трогаем
      disposeRig(pending, collect([rig.scene, rig.source, rig.vehicle]))
      pending = undefined
    }
    void loadOperation(selected).then(async ({ default: create }) => {
      if (cancelled) return
      const root = new THREE.Group()
      root.name = 'ServiceOperation-' + selected
      root.visible = false
      rig.vehicle.add(root)
      pending = root
      const apply = create({ ...rig, root })
      await gl.compileAsync(root, camera, scene)
      if (cancelled) return
      pending = undefined
      operations.set(selected, apply)
      setLoaded(count => count + 1)
    }).catch(error => {
      discard()
      console.error(error)
    })
    return () => { cancelled = true; discard() }
  }, [rig, selected, operations, gl, camera, scene])
  return { operations, loaded, target: isExtraZone(selected) && !operations.has(selected) ? null : selected }
}

/** Общие данные кадрирования: соотношение сторон области машины (для отъезда камеры на узких экранах). */
type FrameInfo = { stageAspect: number }

/**
 * Режиссёр: один useFrame ведёт и камеру, и детали по сценарию из timeline.ts -
 * подлёт камеры → подсветка → снятие детали → открытие внутреннего узла; при смене услуги - обратный порядок.
 */
function Director({ rig, active, hover, reducedMotion, frame, onState, onShade }: { rig: MercedesRig; frame: RefObject<FrameInfo> } & Pick<Props, 'active' | 'hover' | 'reducedMotion' | 'onState' | 'onShade'>) {
  const { camera, invalidate } = useThree()
  const st = useRef(initialDirector())
  const { operations, loaded, target } = useOperations(rig, active)
  const previousOperation = useRef<ExtraZone | null>(null)
  const leg = useRef({ n: -1, fromPos: new THREE.Vector3(...OVERVIEW.position), fromTarget: new THREE.Vector3(...OVERVIEW.target) })
  const look = useRef(new THREE.Vector3(...OVERVIEW.target))
  const label = useRef('')
  const tmp = useMemo(() => ({ pos: new THREE.Vector3(), target: new THREE.Vector3() }), [])
  useEffect(() => { invalidate() }, [active, hover, loaded, invalidate])

  useFrame((_, rawDt) => {
    // при frameloop="demand" первый кадр после простоя получает dt за всё время простоя - считаем его одним кадром;
    // в остальных кадрах берём реальное время, чтобы на медленных устройствах сценарий не растягивался
    const dt = rawDt > 0.25 ? 1 / 60 : rawDt
    const s = (st.current = stepDirector(st.current, target, dt, reducedMotion))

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

    const glow = glowLevels(s, 'locksmith', true)
    rig.apply(s.shown === 'locksmith' ? s.u : 0, Math.max(glow.part, hover === 'locksmith' ? .45 : 0), s.shown === 'locksmith' ? s.cart : 0)

    const maintenanceGlow = glowLevels(s, 'maintenance', false)
    rig.applyMaintenance(s.shown === 'maintenance' ? maintenancePose(s.u) : 0,
      Math.max(maintenanceGlow.part, hover === 'maintenance' ? .45 : 0), 0, s.shown === 'maintenance', s.cart)
    const current = isExtraZone(s.shown) ? s.shown : null
    if (previousOperation.current && previousOperation.current !== current) {
      operations.get(previousOperation.current)?.(0,false)
    }
    if (current) operations.get(current)?.(s.u,true,undefined,s.cam)
    previousOperation.current = current
    onShade(directorShade(s))
    const settled = isSettled(s, target)
    const next = `${s.shown ?? 'overview'}|${settled ? 'done' : 'run'}`
    const phase = directorPhase(s)
    const status = next + phase
    if (status !== label.current) { label.current = status; onState?.(next, phase) }
    if (!settled) invalidate()
  })
  return null
}

function Car({ rig, onPick, onHover }: { rig: MercedesRig } & Pick<Props, 'onPick' | 'onHover'>) {
  return <>
    <primitive object={rig.scene} />
    {rig.hotspots.map(([zone, object]) => (
      <primitive key={zone} object={object}
        onPointerOver={(event: ThreeEvent<PointerEvent>) => {
          event.stopPropagation()
          if (event.pointerType === 'mouse') onHover(zone, { x: event.clientX, y: event.clientY })
        }}
        onClick={(event: ThreeEvent<MouseEvent>) => {
          event.stopPropagation()
          onPick(zone)
        }} />
    ))}
  </>
}

function CanvasReady({ onReady, onError, onRestore }: Pick<Props, 'onReady' | 'onError' | 'onRestore'>) {
  const { gl, invalidate } = useThree()
  const first = useRef(true)
  const request = useRef(0)
  useFrame(() => {
    if (!first.current) return
    first.current = false
    request.current = requestAnimationFrame(onReady)
  })
  useEffect(() => {
    const canvas = gl.domElement
    invalidate()
    // Браузер может ненадолго отобрать WebGL-контекст (нагрузка на GPU при компиляции шейдеров).
    // three.js не даёт контексту пропасть насовсем: ждём восстановления и пересоздаём сцену;
    // статичная картинка - только если контекст не вернулся.
    let timer = 0
    const lost = () => { window.clearTimeout(timer); timer = window.setTimeout(onError, 4000) }
    const restored = () => { window.clearTimeout(timer); onRestore() }
    canvas.addEventListener('webglcontextlost', lost)
    canvas.addEventListener('webglcontextrestored', restored)
    return () => {
      cancelAnimationFrame(request.current)
      window.clearTimeout(timer)
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', restored)
    }
  }, [gl, invalidate, onError, onRestore])
  return null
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
  // fov камеры относится к высоте области машины; весь холст видит шире - это и есть зал вокруг
  cam.zoom = Math.min(1, r.height / H)
  cam.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H)
  cam.updateProjectionMatrix()
  frame.stageAspect = r.width / Math.max(1, r.height)
  return true
}

/**
 * Кадрирование: холст во весь первый экран, а машина - в центре области stageRef.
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
const FOG = '#11151b'

/** Окружение для отражений в краске: тот же зал - тёмная комната с потолочными линиями света и боковыми панелями. */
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
function makeFloorTexture(quality: Quality) {
  const s = quality === 'high' ? 512 : 256
  const span = 25 // метров на текстуру
  const c = document.createElement('canvas')
  c.width = c.height = s
  const g = c.getContext('2d')!
  g.fillStyle = '#202228'
  g.fillRect(0, 0, s, s)
  // зерно бетона
  const ppm = s / span
  g.lineWidth = 1.2
  for (let m = -8; m <= 8; m += 2) {
    const p = s / 2 + m * ppm
    const a = 0.09 * Math.max(0, 1 - Math.abs(m) / 9)
    g.strokeStyle = `rgba(0,0,0,${a * 3})`
    g.beginPath(); g.moveTo(p, 0); g.lineTo(p, s); g.moveTo(0, p); g.lineTo(s, p); g.stroke()
  }
  // мягкая тень под машиной (окклюзия у пола); жёсткую тень даёт верхний свет
  const sh = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s * 0.145)
  sh.addColorStop(0, 'rgba(2,2,3,0.97)')
  sh.addColorStop(0.55, 'rgba(4,4,5,0.94)')
  sh.addColorStop(1, 'rgba(12,13,16,0)')
  g.save(); g.translate(s / 2, s / 2); g.scale(0.6, 1.12); g.translate(-s / 2, -s / 2)
  g.fillStyle = sh; g.fillRect(0, 0, s, s); g.restore()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = quality === 'high' ? 8 : 4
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

  const floor = useMemo(() => makeFloorTexture(quality), [quality])
  useEffect(() => () => floor.dispose(), [floor])

  // потолочные светильники: ряды линий уходят вглубь зала и растворяются в темноте
  const strips = useMemo(() => {
    const list: [number, number, number][] = []
    for (let x = -12; x <= 6; x += 3) for (let z = -18; z <= 6; z += 6) list.push([x, 3.6, z])
    const strips = new THREE.InstancedMesh(
      new THREE.BoxGeometry(.16, .05, 4.6),
      new THREE.MeshBasicMaterial({ color: '#cfd6e0', fog: true }),
      list.length,
    )
    const matrix = new THREE.Matrix4()
    list.forEach(([x,y,z], i) => strips.setMatrixAt(i, matrix.makeTranslation(x,y,z)))
    return strips
  }, [])

  useEffect(() => () => { strips.geometry.dispose(); strips.material.dispose(); strips.dispose() }, [strips])

  return (
    <>
      <color attach="background" args={[FOG]} />
      <fog attach="fog" args={[FOG, 7, 21]} />
      <primitive object={env.texture} attach="environment" />

      <mesh rotation-x={-Math.PI / 2} position={[0, 0.001, 0]} receiveShadow>
        <planeGeometry args={[FLOOR_SIZE, FLOOR_SIZE]} />
        <meshStandardMaterial map={floor} roughness={0.79} metalness={0.08} envMapIntensity={0.42} />
      </mesh>
      <primitive object={strips} />
      {/* верхний свет даёт контактную тень; тень мягкая (PCF Soft) */}
      <directionalLight position={[0.8, 9, 1.6]} intensity={1.63} castShadow
        shadow-mapSize={quality === 'high' ? [2048, 2048] : [1024, 1024]} shadow-bias={-0.0004} shadow-normalBias={0.011}
        shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4} shadow-camera-near={2} shadow-camera-far={14} />
      <directionalLight position={[5, 2.6, 4]} intensity={1.10} color="#e8ecf2" />
      <directionalLight position={[4, 1.4, .7]} intensity={0.54} color="#d6e3f2" />
      <directionalLight position={[-5, 3, -6]} intensity={0.45} color="#cdd6e4" />
      <hemisphereLight args={['#dce5f0', '#363635', 0.37]} />
    </>
  )
}

export default function ServiceCar3D(props: Props) {
  const rig = useCarModel(props.onError)
  const frame = useRef<FrameInfo>({ stageAspect: 1.6 })
  const { quality } = props
  return (
    <Canvas
      frameloop="demand"
      shadows="percentage"
      dpr={[1, quality === 'high' ? 1.5 : 1.25]}
      gl={{ antialias: true, powerPreference: 'default' }}
      camera={{ fov: 30, near: 0.1, far: 60, position: OVERVIEW.position }}
      onCreated={({ gl, scene }) => {
        scene.environmentIntensity = 1.25
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.05
        gl.outputColorSpace = THREE.SRGBColorSpace
        gl.debug.checkShaderErrors = false
      }}
      aria-hidden
    >
      <Framing stageRef={props.stageRef} frame={frame} />
      <Studio quality={quality} />
      {rig && <Car rig={rig} onPick={props.onPick} onHover={props.onHover} />}
      {rig && <CanvasReady onReady={props.onReady} onError={props.onError} onRestore={props.onRestore} />}
      {rig && <Director key={rig.scene.uuid} rig={rig} active={props.active} hover={props.hover} reducedMotion={props.reducedMotion} frame={frame} onState={props.onState} onShade={props.onShade} />}
    </Canvas>
  )
}
