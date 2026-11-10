/**
 * 3D-сцена первого экрана автосервиса: настоящая GLB-модель автомобиля в студийном свете.
 * Загружается отдельным чанком (import()) только на странице «Автосервис» и только если
 * задан CAR_MODEL_URL. Своей геометрии автомобиля здесь нет: без модели сцена не создаётся.
 *
 * Производительность:
 *  - окружение RoomEnvironment считается один раз; три источника света, без теней в реальном времени
 *    (мягкая тень — заранее нарисованная текстура под машиной), без постэффектов;
 *  - pixelRatio ограничен (1,5 / 1,25), на слабых устройствах — без сглаживания;
 *  - кадр рисуется только по событию (загрузка, смена зоны, движение мыши, изменение размера)
 *    и только пока блок виден. Бесконечной анимации нет.
 */
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { CAMERA, MODEL, ZONES, type Quality, type ZoneId } from './config'

export type SceneOptions = {
  modelUrl: string
  quality: Quality
  reducedMotion: boolean
  /** Метки зон (HTML-кнопки): сцена ставит их над нужной точкой автомобиля. */
  hotspots: () => Map<ZoneId, HTMLElement>
  /** Модель показана. */
  onReady: () => void
  /** Модель не загрузилась или WebGL потерян — оболочка покажет статичный вариант. */
  onFail: (reason: string) => void
}

export type ServiceScene = { setActive(id: ZoneId | null): void; dispose(): void }

/** Подсветка зоны: жёлтый акцент AMAXI с умеренной яркостью, без «неона». */
const GLOW = new THREE.Color(0xffc400).multiplyScalar(0.3)

const FORWARD_ROT: Record<typeof MODEL.forward, number> = { '+x': 0, '-x': Math.PI, '+z': Math.PI / 2, '-z': -Math.PI / 2 }

/** Приводит модель к виду «нос по +X, длина MODEL.length, колёса на полу, центр в начале координат». */
function normalize(model: THREE.Object3D) {
  model.rotation.y = FORWARD_ROT[MODEL.forward] + MODEL.extraRotationY
  model.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(model)
  const size = box.getSize(new THREE.Vector3())
  model.scale.multiplyScalar(MODEL.length / Math.max(size.x, 1e-6))
  model.updateMatrixWorld(true)
  const b2 = new THREE.Box3().setFromObject(model)
  const c = b2.getCenter(new THREE.Vector3())
  model.position.set(model.position.x - c.x, model.position.y - b2.min.y, model.position.z - c.z)
  model.updateMatrixWorld(true)
  return new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3())
}

/** Мягкая контактная тень: радиальный градиент по размеру машины (дешевле теней в реальном времени). */
function contactShadow(size: THREE.Vector3) {
  const px = 256
  const c = document.createElement('canvas')
  c.width = c.height = px
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(px / 2, px / 2, 0, px / 2, px / 2, px / 2)
  grad.addColorStop(0, 'rgba(0,0,0,0.62)')
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)')
  grad.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, px, px)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size.x * 1.35, size.z * 1.9), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }))
  m.rotation.x = -Math.PI / 2
  m.position.y = 0.003
  m.renderOrder = -1
  return m
}

type ZoneMat = THREE.MeshStandardMaterial & { userData: { base?: THREE.Color } }

export function createServiceScene(canvas: HTMLCanvasElement, opts: SceneOptions): ServiceScene {
  const { quality, reducedMotion } = opts
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: quality === 'high', powerPreference: 'default' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality === 'high' ? 1.5 : 1.25))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.0
  // Проверка шейдеров делает синхронные запросы к GPU и печатает в консоль шум драйверов.
  renderer.debug.checkShaderErrors = false

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04)
  scene.environment = envRT.texture
  scene.environmentIntensity = 0.8
  pmrem.dispose()

  // студийный свет: рисующий спереди-сверху, мягкое заполнение, контровой сзади
  const key = new THREE.DirectionalLight(0xffffff, 2.0)
  key.position.set(5, 7, 6)
  scene.add(key)
  scene.add(new THREE.HemisphereLight(0xe8ecf2, 0x1a1c20, 0.45))
  const rim = new THREE.DirectionalLight(0xfff1d6, 0.9)
  rim.position.set(-6, 4, -5)
  scene.add(rim)

  const camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 0.1, 100)
  const target = new THREE.Vector3(...CAMERA.target)
  const baseCam = new THREE.Vector3(...CAMERA.position)
  const baseTarget = new THREE.Vector3(...CAMERA.target)
  const camHome = new THREE.Vector3()
  let radius = MODEL.length * 0.55 // радиус описанной сферы модели; уточняется после загрузки

  let car: THREE.Object3D | null = null
  let disposed = false
  let active: ZoneId | null = null
  const zoneMats = new Map<ZoneId, ZoneMat[]>()
  const glow = new Map<ZoneId, number>(ZONES.map((z) => [z.id, 0]))
  const anchors = new Map<ZoneId, THREE.Object3D>()

  // --- размеры ---
  let width = 1, height = 1
  const resize = () => {
    const r = canvas.getBoundingClientRect()
    width = Math.max(1, r.width)
    height = Math.max(1, r.height)
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    const overlay = window.matchMedia('(min-width: 1024px)').matches // карточка услуги поверх сцены
    target.copy(baseTarget)
    if (overlay) target.x += CAMERA.wideShiftX
    // Камера всегда смотрит с направления CAMERA.position (ракурс 3/4), а расстояние подбирается так,
    // чтобы модель целиком помещалась в кадр по ширине и высоте (с учётом сдвига под карточку).
    const vfov = THREE.MathUtils.degToRad(camera.fov)
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect)
    const fitR = radius + Math.abs(target.x - baseTarget.x) * 0.8
    const dist = (fitR * CAMERA.margin) / Math.sin(Math.min(vfov, hfov) / 2)
    camHome.copy(baseCam).sub(baseTarget).normalize().multiplyScalar(dist).add(target)
    camera.updateProjectionMatrix()
    requestRender()
  }

  // --- курсор (только мышь): небольшой параллакс, затухает сам ---
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 }
  const onPointer = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || reducedMotion || !CAMERA.parallax) return
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1
    requestRender()
  }
  window.addEventListener('pointermove', onPointer, { passive: true })

  // --- отрисовка по требованию ---
  const v = new THREE.Vector3()
  let last = performance.now()
  let lastDraw = 0
  let visible = true
  let running = false
  const minFrameMs = quality === 'lite' ? 32 : 15

  function frame(): boolean {
    const now = performance.now()
    const dt = Math.min((now - last) / 1000, 0.05)
    last = now
    let moving = false
    pointer.x += (pointer.tx - pointer.x) * 0.08
    pointer.y += (pointer.ty - pointer.y) * 0.08
    if (Math.abs(pointer.tx - pointer.x) + Math.abs(pointer.ty - pointer.y) > 0.002) moving = true
    camera.position.copy(camHome)
    camera.position.x += pointer.x * CAMERA.parallax
    camera.position.y += -pointer.y * CAMERA.parallax * 0.6
    camera.lookAt(target)

    for (const z of ZONES) {
      const goal = active === z.id ? 1 : 0
      const cur = glow.get(z.id)!
      const next = reducedMotion ? goal : cur + (goal - cur) * Math.min(1, dt * 9)
      if (Math.abs(next - goal) > 0.003) moving = true
      glow.set(z.id, next)
      for (const m of zoneMats.get(z.id) ?? []) m.emissive.copy(m.userData.base!).lerp(GLOW, next)
    }
    renderer.render(scene, camera)

    const els = opts.hotspots()
    for (const z of ZONES) {
      const el = els.get(z.id)
      if (!el) continue
      const a = anchors.get(z.id)
      if (a) a.getWorldPosition(v)
      else v.set(...z.anchor)
      v.project(camera)
      el.style.transform = `translate3d(${((v.x * 0.5 + 0.5) * width).toFixed(1)}px, ${((-v.y * 0.5 + 0.5) * height).toFixed(1)}px, 0) translate(-50%, -50%)`
      el.style.visibility = v.z < 1 ? 'visible' : 'hidden'
    }
    return moving
  }

  function loop() {
    if (disposed || !running) return
    if (!visible || document.hidden) { running = false; return }
    const now = performance.now()
    let moving = true
    if (now - lastDraw >= minFrameMs) { lastDraw = now; moving = frame() }
    if (moving) requestAnimationFrame(loop)
    else running = false
  }
  function requestRender() {
    if (disposed || !visible || document.hidden || !car) return
    if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop) }
  }

  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) requestRender() })
  io.observe(canvas)
  const ro = new ResizeObserver(resize)
  ro.observe(canvas)
  const onVis = () => { if (!document.hidden) requestRender() }
  document.addEventListener('visibilitychange', onVis)
  const onLost = (e: Event) => { e.preventDefault(); opts.onFail('Потерян контекст WebGL') }
  canvas.addEventListener('webglcontextlost', onLost)

  // --- подбор точек меток: только dev-сервер, /service?zones-debug (в production-сборку не попадает) ---
  let onDebugClick: ((e: MouseEvent) => void) | null = null
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('zones-debug')) {
    const ray = new THREE.Raycaster()
    onDebugClick = (e) => {
      if (!car) return
      const r = canvas.getBoundingClientRect()
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera)
      const hit = ray.intersectObject(car, true)[0]
      if (hit) console.info(`[zones-debug] anchor: [${hit.point.toArray().map((n) => n.toFixed(2)).join(', ')}]  объект: ${hit.object.name || '(без имени)'}`)
    }
    canvas.style.pointerEvents = 'auto'
    canvas.addEventListener('click', onDebugClick)
  }

  // --- загрузка модели ---
  const loader = new GLTFLoader()
  loader.setMeshoptDecoder(MeshoptDecoder)
  loader.loadAsync(opts.modelUrl)
    .then((gltf) => {
      if (disposed) return
      const model = gltf.scene
      const size = normalize(model)
      radius = size.length() / 2
      // соглашение об именах: «zone_<id>…» — подсвечиваемые детали, «anchor_<id>» — точка метки
      model.traverse((o) => {
        const zm = /^zone_([a-z]+)/.exec(o.name)
        if (zm) o.traverse((child) => { child.userData.zone = zm[1] })
        const am = /^anchor_([a-z]+)/.exec(o.name)
        if (am && ZONES.some((z) => z.id === am[1])) anchors.set(am[1] as ZoneId, o)
      })
      model.traverse((o) => {
        const id = o.userData.zone as ZoneId | undefined
        const mesh = o as THREE.Mesh
        if (!id || !mesh.isMesh) return
        // материалы деталей зоны клонируем, чтобы подсветка не перекрашивала соседние детали
        const clone = (m: THREE.Material) => {
          if (!(m instanceof THREE.MeshStandardMaterial)) return m
          const c = m.clone() as ZoneMat
          c.userData.base = c.emissive.clone().multiplyScalar(c.emissiveIntensity)
          c.emissiveIntensity = 1
          if (!zoneMats.has(id)) zoneMats.set(id, [])
          zoneMats.get(id)!.push(c)
          return c
        }
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map(clone) : clone(mesh.material)
      })
      scene.add(contactShadow(size))
      scene.add(model)
      car = model
      resize()
      opts.onReady()
    })
    .catch((err) => {
      if (disposed) return
      console.warn('Модель автомобиля не загрузилась, показан статичный блок:', err)
      opts.onFail('Модель не загрузилась')
    })

  return {
    setActive(id) { active = id; requestRender() },
    dispose() {
      disposed = true
      io.disconnect(); ro.disconnect()
      window.removeEventListener('pointermove', onPointer)
      document.removeEventListener('visibilitychange', onVis)
      canvas.removeEventListener('webglcontextlost', onLost)
      if (onDebugClick) canvas.removeEventListener('click', onDebugClick)
      disposeObject(scene)
      envRT.dispose()
      renderer.dispose()
    },
  }
}

function disposeObject(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    m.geometry?.dispose()
    const mats = Array.isArray(m.material) ? m.material : [m.material]
    for (const mat of mats) {
      if (!mat) continue
      for (const val of Object.values(mat)) if (val instanceof THREE.Texture) val.dispose()
      mat.dispose()
    }
  })
}
