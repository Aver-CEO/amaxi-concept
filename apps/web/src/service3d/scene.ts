/**
 * 3D-сцена первого экрана автосервиса. Загружается отдельным чанком (import()) только
 * на странице «Автосервис», вместе с three.js.
 *
 * Принципы производительности:
 *  - один направленный свет + окружение RoomEnvironment (считается один раз), без теней и постэффектов;
 *  - pixelRatio ограничен (1,5 / 1,25), на слабых устройствах — без сглаживания;
 *  - кадры рисуются только пока блок виден и вкладка активна;
 *  - при prefers-reduced-motion — без анимации, перерисовка только по действию пользователя.
 */
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { CAR_LENGTH, CAR_MODEL_URL, ZONES, type Quality, type ZoneId } from './config'
import { buildPlaceholderCar } from './placeholderCar'

export type SceneOptions = {
  quality: Quality
  reducedMotion: boolean
  /** Метки зон (HTML-кнопки): сцена каждый кадр ставит их над нужной точкой автомобиля. */
  hotspots: () => Map<ZoneId, HTMLElement>
  /** Модель не загрузилась или WebGL потерян — оболочка переключится на статичный вариант. */
  onFail: (reason: string) => void
  /** Сообщает, что показано: финальная модель или схематичная заготовка. */
  onReady: (kind: 'model' | 'placeholder') => void
}

export type ServiceScene = { setActive(id: ZoneId | null): void; dispose(): void }

const ACCENT = new THREE.Color(0xffc400)
/** Цвет подсветки зоны: жёлтый акцент с умеренной яркостью, без «неона». */
const GLOW = ACCENT.clone().multiplyScalar(0.34)

/** Кольцо-подложка с мягкой тенью и тонкой разметкой — «пост» автосервиса. */
function floor(quality: Quality) {
  const size = 256
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  grad.addColorStop(0, 'rgba(0,0,0,0.75)')
  grad.addColorStop(0.45, 'rgba(0,0,0,0.35)')
  grad.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const group = new THREE.Group()
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(7, 4), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }))
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.002
  group.add(shadow)
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(3.05, 3.08, quality === 'high' ? 128 : 64),
    new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.35, depthWrite: false }),
  )
  ring.rotation.x = -Math.PI / 2
  ring.position.y = 0.001
  group.add(ring)
  const grid = new THREE.GridHelper(12, 24, 0x3a3f47, 0x2a2e35)
  const gm = grid.material as THREE.Material
  gm.transparent = true
  gm.opacity = 0.35
  gm.depthWrite = false
  group.add(grid)
  return group
}

/** Подгоняет загруженную модель: длина CAR_LENGTH, центр между осями, колёса на земле. */
function normalize(model: THREE.Object3D) {
  const box = new THREE.Box3().setFromObject(model)
  const size = box.getSize(new THREE.Vector3())
  const scale = CAR_LENGTH / Math.max(size.x, size.z)
  model.scale.multiplyScalar(scale)
  if (size.z > size.x) model.rotation.y = -Math.PI / 2 // модель смотрит вдоль z — разворачиваем носом по x
  const b2 = new THREE.Box3().setFromObject(model)
  const center = b2.getCenter(new THREE.Vector3())
  model.position.x -= center.x
  model.position.z -= center.z
  model.position.y -= b2.min.y
}

async function loadModel(url: string): Promise<THREE.Group> {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('three/examples/jsm/libs/meshopt_decoder.module.js'),
  ])
  const loader = new GLTFLoader()
  loader.setMeshoptDecoder(MeshoptDecoder)
  const gltf = await loader.loadAsync(url)
  const root = new THREE.Group()
  root.name = 'service-car'
  normalize(gltf.scene)
  root.add(gltf.scene)
  // соглашение об именах: меши «zone_<id>…» подсвечиваются, пустые «anchor_<id>» задают точку метки
  gltf.scene.traverse((o) => {
    const m = /^zone_([a-z]+)/.exec(o.name)
    if (m) o.traverse((child) => { child.userData.zone = m[1] })
    const a = /^anchor_([a-z]+)/.exec(o.name)
    if (a) root.userData[`anchor_${a[1]}`] = o
  })
  return root
}

type ZoneMat = THREE.MeshStandardMaterial & { userData: { base?: THREE.Color } }

export function createServiceScene(canvas: HTMLCanvasElement, opts: SceneOptions): ServiceScene {
  const { quality, reducedMotion } = opts
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: quality === 'high', powerPreference: 'default' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality === 'high' ? 1.5 : 1.25))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.2
  // Проверка шейдеров делает синхронные запросы к GPU (подтормаживает) и печатает в консоль шум драйверов.
  renderer.debug.checkShaderErrors = false

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04)
  scene.environment = envRT.texture
  scene.environmentIntensity = 0.9
  pmrem.dispose()

  const key = new THREE.DirectionalLight(0xffffff, 1.6)
  key.position.set(4, 6, 5)
  scene.add(key)
  const rim = new THREE.DirectionalLight(0xffd36a, 0.5) // тёплый контровой — фирменный жёлтый отблеск
  rim.position.set(-6, 3, -4)
  scene.add(rim)

  scene.add(floor(quality))
  const stage = new THREE.Group() // всё, что «дышит» в idle-анимации
  scene.add(stage)
  let car: THREE.Group = buildPlaceholderCar(quality)
  stage.add(car)

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60)
  // на широком экране смещаем машину вправо: слева внизу — карточка услуги
  const target = new THREE.Vector3(-1.1, 0.3, 0)
  const baseCam = new THREE.Vector3(6.6, 2.4, 7.8)

  // --- зоны: материалы для подсветки ---
  const zoneMats = new Map<ZoneId, ZoneMat[]>()
  const collectZones = () => {
    zoneMats.clear()
    car.traverse((o) => {
      const id = o.userData.zone as ZoneId | undefined
      const mesh = o as THREE.Mesh
      if (!id || !mesh.isMesh) return
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      for (const m of list) {
        if (!(m instanceof THREE.MeshStandardMaterial)) continue
        const zm = m as ZoneMat
        zm.userData.base ??= zm.emissive.clone().multiplyScalar(zm.emissiveIntensity) // исходное свечение (фары и т. п.)
        zm.emissiveIntensity = 1
        if (!zoneMats.has(id)) zoneMats.set(id, [])
        if (!zoneMats.get(id)!.includes(zm)) zoneMats.get(id)!.push(zm)
      }
    })
  }
  collectZones()
  const glow = new Map<ZoneId, number>(ZONES.map((z) => [z.id, 0]))
  let active: ZoneId | null = null

  const anchorOf = (id: ZoneId, out: THREE.Vector3) => {
    const obj = car.userData[`anchor_${id}`] as THREE.Object3D | undefined
    if (obj) return obj.getWorldPosition(out)
    const z = ZONES.find((x) => x.id === id)!
    return car.localToWorld(out.set(...z.anchor))
  }

  // --- размеры ---
  let width = 1, height = 1
  const resize = () => {
    const r = canvas.getBoundingClientRect()
    width = Math.max(1, r.width)
    height = Math.max(1, r.height)
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    // на узких экранах отодвигаем камеру, чтобы машина целиком помещалась
    const fit = camera.aspect < 1.25 ? 1.25 / camera.aspect : 1
    // карточка услуги лежит поверх сцены только на широких экранах (lg) — там машину сдвигаем вправо
    const overlay = window.matchMedia('(min-width: 1024px)').matches
    target.x = overlay ? -1.1 : 0.15
    target.y = overlay ? 0.3 : 0.5
    camera.position.copy(baseCam).sub(target).multiplyScalar(Math.min(fit, 1.9)).add(target)
    camera.updateProjectionMatrix()
    requestRender()
  }

  // --- курсор (только мышь): лёгкий параллакс камеры ---
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 }
  const onPointer = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || reducedMotion) return
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1
    requestRender()
  }
  window.addEventListener('pointermove', onPointer, { passive: true })

  // --- цикл отрисовки ---
  const camPos = new THREE.Vector3()
  const v = new THREE.Vector3()
  let last = performance.now()
  let lastDraw = 0
  const start = last
  // не чаще ~60 кадров/с (экраны 120–240 Гц не должны умножать нагрузку), на слабых устройствах ~30
  const minFrameMs = quality === 'lite' ? 32 : 15
  let visible = true
  let running = false
  let settleFrames = 0
  let disposed = false

  function frame() {
    const now = performance.now()
    const t = (now - start) / 1000
    const dt = Math.min((now - last) / 1000, 0.05)
    last = now
    let moving = false
    if (!reducedMotion) {
      stage.rotation.y = -0.28 + Math.sin(t * 0.32) * 0.07 // медленное «покачивание» ракурса
      stage.position.y = Math.sin(t * 0.9) * 0.008
      pointer.x += (pointer.tx - pointer.x) * 0.05
      pointer.y += (pointer.ty - pointer.y) * 0.05
      moving = true
    } else stage.rotation.y = -0.28
    camPos.copy(camera.position)
    camera.position.x += pointer.x * 0.35
    camera.position.y += -pointer.y * 0.2
    camera.lookAt(target)

    // плавная подсветка активной зоны
    for (const z of ZONES) {
      const goal = active === z.id ? 1 : 0
      const cur = glow.get(z.id)!
      const next = reducedMotion ? goal : cur + (goal - cur) * Math.min(1, dt * 9)
      if (Math.abs(next - goal) > 0.002) moving = true
      glow.set(z.id, next)
      for (const m of zoneMats.get(z.id) ?? []) m.emissive.copy(m.userData.base!).lerp(GLOW, next)
    }

    renderer.render(scene, camera)

    // метки поверх canvas
    const els = opts.hotspots()
    for (const z of ZONES) {
      const el = els.get(z.id)
      if (!el) continue
      anchorOf(z.id, v).project(camera)
      const x = (v.x * 0.5 + 0.5) * width
      const y = (-v.y * 0.5 + 0.5) * height
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`
      el.style.visibility = v.z < 1 ? 'visible' : 'hidden'
    }
    camera.position.copy(camPos)
    return moving
  }

  function loop() {
    if (disposed || !running) return
    if (!visible || document.hidden) { running = false; return } // блок не виден — не рисуем
    const now = performance.now()
    let moving = true
    if (now - lastDraw >= minFrameMs) { lastDraw = now; moving = frame() }
    if (moving || settleFrames-- > 0) requestAnimationFrame(loop)
    else running = false
  }
  function requestRender() {
    if (disposed || !visible || document.hidden) return
    settleFrames = reducedMotion ? 1 : 30 // без анимации достаточно одного кадра после действия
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
  resize()

  // финальная модель, если задана; при ошибке остаётся схематичная
  if (CAR_MODEL_URL) {
    loadModel(CAR_MODEL_URL)
      .then((model) => {
        if (disposed) return
        stage.remove(car)
        disposeObject(car)
        car = model
        stage.add(car)
        collectZones()
        opts.onReady('model')
        requestRender()
      })
      .catch((err) => {
        console.warn('Модель автомобиля не загрузилась, показана схематичная заготовка:', err)
        opts.onReady('placeholder')
      })
  } else opts.onReady('placeholder')

  return {
    setActive(id) { active = id; requestRender() },
    dispose() {
      disposed = true
      io.disconnect(); ro.disconnect()
      window.removeEventListener('pointermove', onPointer)
      document.removeEventListener('visibilitychange', onVis)
      canvas.removeEventListener('webglcontextlost', onLost)
      disposeObject(scene)
      envRT.dispose()
      renderer.dispose()
    },
  }
}

function disposeObject(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh && !(o as THREE.LineSegments).isLineSegments) return
    m.geometry?.dispose()
    const mats = Array.isArray(m.material) ? m.material : [m.material]
    for (const mat of mats) {
      if (!mat) continue
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose()
      mat.dispose()
    }
  })
}
