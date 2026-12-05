import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import { Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { gsap } from 'gsap'
import { ACESFilmicToneMapping, AmbientLight, Box3, CanvasTexture, Color, DirectionalLight, DoubleSide, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, PMREMGenerator, RectAreaLight, Scene, SpotLight, Sprite, SpriteMaterial, Vector3 } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js'
import { separateRollingWheels } from './wheels'
import { separateHeadlampGlass } from './headlightGlass'
import { addProjectorDetails } from './projectorDetails'
import { WheelDust } from './wheelDust'
import { StudioRoom } from './StudioRoom'

const MODEL_URL = import.meta.env.BASE_URL + 'models/bmw-x3.glb'
const FINAL_X = 2.25
const DESKTOP_YAW = -0.35
const MOBILE_YAW = -0.15
const DESKTOP_DRIVE_DISTANCE = 8.8
const MOBILE_DRIVE_DISTANCE = 8
const DRIVE_START = .98
const DRIVE_DURATION = 2.66
const DRIVE_EASE = 'sine.inOut'
export const HERO_DURATION = 4.3
const QUERY = new URLSearchParams(window.location.pathname.endsWith('/bmw-preview.html') ? window.location.search : '')
const LIGHTS_OFF = QUERY.has('lights-off')
const DETAIL = QUERY.has('detail')
const CLEAN = QUERY.has('clean')
const NEUTRAL = QUERY.has('neutral')
const QUALITY = QUERY.has('quality')
const QUALITY_FOCUS = QUERY.get('focus') ?? 'full'
const QUALITY_LIGHTING = QUERY.get('lighting') ?? 'both'
const BEFORE_PAINT = QUALITY && QUERY.has('before-paint')
const CAPTURE_AT = QUERY.has('at') ? Number(QUERY.get('at')) : null
const DIAGNOSTIC_FRAME = CAPTURE_AT !== null && Number.isFinite(CAPTURE_AT)
const NO_DUST = QUERY.has('no-dust')
const ROOM_SHOT = QUERY.get('room-shot')
const ROOM_CAMERAS: Record<string, {position: [number,number,number]; target: [number,number,number]; fov: number}> = {
  lift: {position:[-2.9,3.1,-0.3], target:[-5.6,1.65,-7.8], fov:39},
  tools: {position:[0.5,2.65,-7.6], target:[0.45,2.0,-12.3], fov:48},
  wall: {position:[4.3,3.8,-3.5], target:[8.1,3.5,-9.8], fov:48},
}
const ROOM_CAMERA = ROOM_SHOT ? ROOM_CAMERAS[ROOM_SHOT] : undefined
const ROOM_ONLY = QUERY.has('room-only')
const HOOD_DETAIL = QUERY.has('hood-detail')
const PAINT_SHADOW = QUERY.has('paint-shadow')
const NO_TOP_LIGHT = QUERY.has('no-top-light')
const NO_ENVIRONMENT = QUERY.has('no-environment')
const LAMP_DISABLED = LIGHTS_OFF || NEUTRAL || QUALITY
RectAreaLightUniformsLib.init()
function finishMaterial(source: MeshStandardMaterial): MeshStandardMaterial {
  const physical = source.name === 'Carro_Pintura' || source.name === 'Carro_Vidros' || source.name === 'Carro_Vidros_1'
  const material = physical
    ? new MeshPhysicalMaterial({
      name: source.name,
      color: source.color.clone(),
      map: source.map,
      normalMap: source.normalMap,
      roughnessMap: source.roughnessMap,
      metalnessMap: source.metalnessMap,
      aoMap: source.aoMap,
      alphaMap: source.alphaMap,
      side: source.side,
    })
    : source.clone()
  // The source GLB uses one material for several separate front and trim meshes.
  // Names below were confirmed with a temporary mesh-color diagnostic render.
  switch (source.name) {
    case 'Carro_Pintura': {
      const paint = material as MeshPhysicalMaterial
      paint.color.set(BEFORE_PAINT ? '#586471' : '#d5d3cf')
      paint.metalness = BEFORE_PAINT ? 0.55 : 0.12
      paint.roughness = BEFORE_PAINT ? 0.24 : 0.32
      paint.clearcoat = BEFORE_PAINT ? 0.84 : 0.88
      paint.clearcoatRoughness = BEFORE_PAINT ? 0.14 : 0.24
      paint.envMapIntensity = BEFORE_PAINT ? 0.86 : 0.79
      break
    }
    case 'Carro_Metal_Preto_1': // grille slats, lower intakes, dark window trim
      material.color.set('#252d34')
      material.metalness = 0.34
      material.roughness = 0.52
      material.envMapIntensity = 0.22
      break
    case 'Carro_Metal_Preto':
      material.color.set('#161a20')
      material.metalness = 0.18
      material.roughness = 0.6
      material.envMapIntensity = 0.14
      break
    case 'Carro_Cromado': // grille and lower-intake bright perimeter
      material.color.set('#838d98')
      material.metalness = 0.74
      material.roughness = 0.38
      material.envMapIntensity = 0.27
      break
    case 'Carro_Roda': // visible spoke faces
      material.color.set('#929ba4')
      material.metalness = 0.75
      material.roughness = 0.3
      material.envMapIntensity = 0.42
      break
    case 'Carro_Roda_1': // dark recesses of the wheel
      material.color.set('#20252b')
      material.metalness = 0.3
      material.roughness = 0.62
      material.envMapIntensity = 0.1
      break
    case 'Carro_Pneu':
      // The 1024px source atlas already contains tread and embossed sidewall
      // lettering. Dark multiplication had erased it almost completely.
      material.color.set('#d0d0d0')
      material.metalness = 0
      material.roughness = 0.98
      material.envMapIntensity = 0.05
      break
    case 'Carro_Freio':
      // This source base-color map is high-contrast white noise; on the cast
      // brake shape it reads as a chalky patch, so use solid dark alloy here.
      material.map = null
      material.color.set('#666c72')
      material.metalness = 0.58
      material.roughness = 0.57
      material.envMapIntensity = 0.24
      break
    case 'Carro_Freio_Disco':
      material.color.set('#a0a4a8')
      material.metalness = 0.74
      material.roughness = 0.4
      material.envMapIntensity = 0.22
      break
    case 'Carro_Vidros':
    case 'Carro_Vidros_1': // window glass only
      material.color.set('#40474b')
      material.metalness = 0.04
      material.roughness = 0.14
      material.transparent = true
      material.opacity = 0.65
      material.depthWrite = true
      material.envMapIntensity = 0.5
      ;(material as MeshPhysicalMaterial).specularIntensity = 0.46
      break
    case 'Carro_Vidro_Laranja': // amber lamp lens, not a window
      material.color.set('#a7531d')
      material.roughness = 0.26
      material.opacity = 0.8
      break
    case 'Carro_Vidros_Vermelhos': // rear lamp lens, not a window
      material.color.set('#822322')
      material.roughness = 0.22
      material.opacity = 0.86
      break
    case 'Carro_Plastico':
    case 'Carro_Plastico_1':
      material.color.set('#1a1f25')
      material.metalness = 0.03
      material.roughness = 0.76
      material.envMapIntensity = 0.12
      break
    case 'Carro_Metal_Farol':
    case 'Carro_Metal_Farol_1':
      material.color.set('#515b64')
      material.metalness = 0.42
      material.roughness = 0.42
      material.envMapIntensity = 0.24
      break
    case 'Carro_Refletor_Farol':
    case 'Carro_Refletor_Farol_1':
      material.color.set('#7c858d')
      material.metalness = 0.42
      material.roughness = 0.28
      material.envMapIntensity = 0.3
      break
  }
  if (NEUTRAL) {
    material.metalness = 0
    material.roughness = 0.9
    material.envMapIntensity = 0
    if (material instanceof MeshPhysicalMaterial) material.clearcoat = 0
  }
  material.needsUpdate = true
  return material
}

function lightOriginalLens(material: MeshStandardMaterial, mesh: Mesh, strength: { value: number }) {
  // Illuminate only existing inner optical geometry. The transparent cover
  // receives no emission, so the whole headlamp cannot turn into amber glass.
  const centers = [-1, 1].flatMap((side) => [
    mesh.worldToLocal(new Vector3(side * 0.53, 0.84, 2.13)),
    mesh.worldToLocal(new Vector3(side * 0.705, 0.84, 2.10)),
  ])
  const radius = new Vector3(0.075, 0.055, 0.12).divide(mesh.getWorldScale(new Vector3()))
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uLampStrength = strength
    shader.uniforms.uLampCenters = { value: centers }
    shader.uniforms.uLampRadius = { value: radius }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOpticLocal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOpticLocal = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOpticLocal;\nuniform vec3 uLampCenters[4];\nuniform vec3 uLampRadius;\nuniform float uLampStrength;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float lensGlow = 0.0;
        for (int i = 0; i < 4; i++) {
          vec3 lampOffset = (vOpticLocal - uLampCenters[i]) / uLampRadius;
          lensGlow += exp(-1.3 * dot(lampOffset, lampOffset));
        }
        totalEmissiveRadiance += vec3(1.0, 0.97, 0.92) * lensGlow * uLampStrength;`)
  }
  material.customProgramCacheKey = () => 'bmw-original-lens-glow-white-v5'
  material.needsUpdate = true
}

// Read-only diagnostics, enabled explicitly for acceptance measurements.
function RenderDiagnostics() {
  const samples = useRef<number[]>([])
  useFrame(({ gl }, delta) => {
    if (delta > 0 && delta < 0.5 && samples.current.length < 900) samples.current.push(delta * 1000)
    const sorted = [...samples.current].sort((a, b) => a - b)
    const ctx = gl.getContext()
    const ext = ctx.getExtension('WEBGL_debug_renderer_info')
    gl.domElement.dataset.renderStats = JSON.stringify({
      css: [gl.domElement.clientWidth, gl.domElement.clientHeight],
      buffer: [gl.domElement.width, gl.domElement.height], dpr: gl.getPixelRatio(),
      gpu: ext ? ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unavailable',
      frames: sorted.length, medianMs: sorted[Math.floor(sorted.length * 0.5)],
      p95Ms: sorted[Math.floor(sorted.length * 0.95)], calls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
    })
  })
  return null
}

function StudioEnvironment() {
  const { gl, invalidate } = useThree()
  const environment = useMemo(() => {
    const pmrem = new PMREMGenerator(gl)
    const studio = new Scene()
    studio.background = new Color('#191b1c')
    const panels: Mesh[] = []
    const addPanel = (position: [number, number, number], width: number, height: number, color: string) => {
      const panel = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(1.3), side: DoubleSide, toneMapped: false }))
      panel.position.set(...position)
      panel.lookAt(0, 0, 0)
      studio.add(panel)
      panels.push(panel)
    }
    // Separate studio cards make the clearcoat follow the hood and fender curvature.
    addPanel([3.01, 5.0, -3.25], 4.25, 3.65, '#cecdca')
    addPanel([-5, 7, 4], 3.2, 0.8, '#858481')
    addPanel([9, 4, 2], 1.8, 4.2, '#777673')
    addPanel([-4, 3, -6], 4, 3, '#484848')
    const env = pmrem.fromScene(studio, 0.14)
    panels.forEach((panel) => { panel.geometry.dispose(); (panel.material as MeshBasicMaterial).dispose() })
    pmrem.dispose()
    return env
  }, [gl])
  useEffect(() => { invalidate(); return () => environment.dispose() }, [environment, invalidate])
  return <primitive object={environment.texture} attach="environment" />
}

function SoftContactShadow({ centers }: { centers: Vector3[] }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 256
    const context = canvas.getContext('2d')!
    const gradient = context.createRadialGradient(128, 128, 2, 128, 128, 124)
    gradient.addColorStop(0, 'rgba(255,255,255,0.95)')
    gradient.addColorStop(0.25, 'rgba(255,255,255,0.66)')
    gradient.addColorStop(0.55, 'rgba(255,255,255,0.24)')
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, 256, 256)
    return new CanvasTexture(canvas)
  }, [])
  useEffect(() => () => texture.dispose(), [texture])
  return <group position={[0, -0.014, 0]}>
    <mesh rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[3.5, 6.7]} />
      <meshBasicMaterial map={texture} color="#000000" transparent depthWrite={false} toneMapped={false} opacity={0.45} />
    </mesh>
    {centers.map((center, index) =>
      <mesh key={index} position={[center.x, 0.004, center.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.95, 1.25]} />
        <meshBasicMaterial map={texture} color="#000000" transparent depthWrite={false} toneMapped={false} opacity={0.95} />
      </mesh>)}
  </group>
}

function createHeadlights(scale: number, center: Vector3, groundY: number, reduced: boolean) {
  const group = new Group()
  const glows: SpriteMaterial[] = []
  const spots: SpotLight[] = []
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const context = canvas.getContext('2d')!
  const gradient = context.createRadialGradient(64, 64, 3, 64, 64, 64)
  gradient.addColorStop(0, 'rgba(255,250,243,0.58)')
  gradient.addColorStop(0.23, 'rgba(255,250,243,0.14)')
  gradient.addColorStop(1, 'rgba(255,250,243,0)')
  context.fillStyle = gradient
  context.fillRect(0, 0, 128, 128)
  const glowTexture = new CanvasTexture(canvas)
  for (const side of [-1, 1]) {
    // Source reflector clusters were measured at x ±0.67, y 0.87, z 2.10.
    const x = (side * 0.67 - center.x) * scale
    const y = (0.87 - groundY) * scale - 0.025
    const z = (2.12 - center.z) * scale
    const glowMaterial = new SpriteMaterial({ map: glowTexture, color: '#fffaf3', transparent: true, opacity: reduced ? 0.08 : 0, depthWrite: false, toneMapped: false })
    const glow = new Sprite(glowMaterial)
    glow.position.set(x, y, z + 0.16)
    glow.scale.set(0.24 * scale, 0.12 * scale, 1)
    group.add(glow)
    glows.push(glowMaterial)

    const spot = new SpotLight('#fffaf3', reduced ? 7 : 0, 9, 0.58, 1, 2)
    spot.layers.set(1)
    const target = new Object3D()
    // Start the beam in front of the lens so its cone does not wash the bumper.
    spot.position.set(x, y, z + 0.2)
    target.position.set(x + side * 0.04, -0.03, z + 3.6)
    spot.target = target
    group.add(spot, target)
    spots.push(spot)
  }
  return {
    group, glows, spots,
    dispose: () => {
      glows.forEach((material) => material.dispose())
      glowTexture.dispose()
    },
  }
}

function BMW({ mobile, reduced, replay, onLoaded }: { mobile: boolean; reduced: boolean; replay: number; onLoaded: (start: () => void) => void }) {
  const gltf = useLoader(GLTFLoader, MODEL_URL, (loader) => loader.setMeshoptDecoder(MeshoptDecoder))
  const { invalidate } = useThree()
  const carRef = useRef<Group>(null)
  const afterFrame = useRef<(() => void) | null>(null)
  const presentationFrame = useRef(0)
  useFrame(() => {
    const present = afterFrame.current
    if (!present) return
    afterFrame.current = null
    // Fiber renders after its subscribers. The next browser frame can expose that buffer.
    presentationFrame.current = requestAnimationFrame(present)
  })
  const ambientRef = useRef<AmbientLight>(null)
  const hemisphereRef = useRef<HemisphereLight>(null)
  const keyRef = useRef<DirectionalLight>(null)
  const rimRef = useRef<DirectionalLight>(null)
  const frontRef = useRef<DirectionalLight>(null)
  const warmRef = useRef<DirectionalLight>(null)
  const topLeftRef = useRef<RectAreaLight>(null)
  const topRightRef = useRef<RectAreaLight>(null)
  const topKeyRef = useRef<DirectionalLight>(null)
  const softboxLeftRef = useRef<MeshBasicMaterial>(null)
  const softboxRightRef = useRef<MeshBasicMaterial>(null)
  const hexMaterialRef = useRef<MeshBasicMaterial>(null)
  const oakLevelRef = useRef<{value:number}>(null)
  const sideFillRef = useRef<RectAreaLight>(null)
  const frontFillRef = useRef<RectAreaLight>(null)
  const liftLightRef = useRef<RectAreaLight>(null)
  const standLightRef = useRef<RectAreaLight>(null)
  const benchLightRef = useRef<RectAreaLight>(null)
  const honeycombLightRef = useRef<RectAreaLight>(null)
  const sideWallLightRef = useRef<RectAreaLight>(null)
  const { clone, materials, finalEnvironment, wheelGroups, wheelRadius, wheelCenters, wheelGeometries, headlights, reflectorMaterials, lensStrengths, dust } = useMemo(() => {
    const clone = gltf.scene.clone(true) as Group
    const materials: MeshStandardMaterial[] = []
    const lensStrengths: { uniform: { value: number }; max: number }[] = []
    const replacements = new Map<MeshStandardMaterial, MeshStandardMaterial>()
    clone.updateMatrixWorld(true)
    clone.traverse((object) => {
      if (!(object instanceof Mesh)) return
      object.castShadow = true
      // Shadow-map self-shadowing can form a fine repeated pattern on the smooth lacquer.
      // Keep a diagnostic opt-in so both renders can be captured with identical settings.
      const sourceMaterials = Array.isArray(object.material) ? object.material : [object.material]
      object.receiveShadow = PAINT_SHADOW || !sourceMaterials.some((material) => material.name === 'Carro_Pintura')
      const replace = (source: MeshStandardMaterial) => {
        let material = replacements.get(source)
        if (!material) {
          material = finishMaterial(source)
          replacements.set(source, material)
          materials.push(material)
        }
        return material
      }
      if (Array.isArray(object.material)) object.material = object.material.map((item) => replace(item as MeshStandardMaterial))
      else object.material = replace(object.material as MeshStandardMaterial)
      // Object_17 is the camera-left kidney grille: it shares the dark trim
      // material with the other inserts but receives less of the studio reflection.
      if (object.name === 'Object_17' && !Array.isArray(object.material)) {
        const leftGrille = object.material.clone()
        leftGrille.color.set('#303942')
        leftGrille.roughness = 0.49
        leftGrille.envMapIntensity = 0.25
        object.material = leftGrille
        materials.push(leftGrille)
      }
      if (['Object_9', 'Object_10', 'Object_11', 'Object_12'].includes(object.name) && !Array.isArray(object.material)) {
        const innerOptic = object.material.clone()
        object.material = innerOptic
        materials.push(innerOptic)
        const strength = { value: reduced && !LAMP_DISABLED ? 1 : 0 }
        lightOriginalLens(innerOptic, object, strength)
        lensStrengths.push({ uniform: strength, max: 1 })
      }
    })
    clone.updateMatrixWorld(true)
    const glass = separateHeadlampGlass(clone)
    materials.push(glass.material)
    const projectors = addProjectorDetails(clone)
    materials.push(...projectors.materials)
    const wheels = separateRollingWheels(clone)
    const bounds = new Box3().setFromObject(clone)
    const size = bounds.getSize(new Vector3())
    const center = bounds.getCenter(new Vector3())
    const scale = 6.25 / Math.max(size.x, size.z)
    clone.scale.setScalar(scale)
    // The actual tire tread, rather than the model's global bounds, defines the ground plane.
    clone.position.set(-center.x * scale, -wheels.groundY * scale, -center.z * scale)
    const wheelCenters = wheels.centers.map((point) => new Vector3((point.x - center.x) * scale, 0, (point.z - center.z) * scale))
    const dust = new WheelDust(wheelCenters, mobile ? 1.9 : FINAL_X, mobile ? MOBILE_YAW : DESKTOP_YAW, mobile ? MOBILE_DRIVE_DISTANCE : DESKTOP_DRIVE_DISTANCE, mobile, DRIVE_START, DRIVE_DURATION, DRIVE_EASE)
    dust.mesh.visible = !NO_DUST && !ROOM_ONLY
    const finalEnvironment = materials.map((material) => [material, material.envMapIntensity] as const)
    if (!reduced) materials.forEach((material) => { material.envMapIntensity *= 0.035 })
    const reflectorMaterials = materials.filter((material) => material.name === 'Carro_Refletor_Farol')
    reflectorMaterials.forEach((material) => { material.emissive.set('#fffaf3'); material.emissiveIntensity = reduced && !LAMP_DISABLED ? 0.65 : 0 })
    return {
      clone, materials, finalEnvironment,
      wheelGroups: wheels.groups, wheelRadius: wheels.radius * scale, wheelCenters, wheelGeometries: [...wheels.geometries, ...glass.geometries, ...projectors.geometries],
      headlights: createHeadlights(scale, center, wheels.groundY, reduced && !LAMP_DISABLED), reflectorMaterials, lensStrengths, dust,
    }
  }, [gltf.scene, reduced, mobile])
  useEffect(() => {
    return () => {
      materials.forEach((material) => material.dispose())
      wheelGeometries.forEach((geometry) => geometry.dispose())
      headlights.dispose()
      dust.dispose()
    }
  }, [materials, wheelGeometries, headlights, dust])
  useLayoutEffect(() => {
    const car = carRef.current
    const ambient = ambientRef.current
    const hemisphere = hemisphereRef.current
    const key = keyRef.current
    const rim = rimRef.current
    const front = frontRef.current
    const warm = warmRef.current
    const topLeft = topLeftRef.current
    const topRight = topRightRef.current
    const topKey = topKeyRef.current
    const softboxLeft = softboxLeftRef.current
    const softboxRight = softboxRightRef.current
    const hexMaterial = hexMaterialRef.current
    const benchLight = benchLightRef.current
    const honeycombLight = honeycombLightRef.current
    const sideWallLight = sideWallLightRef.current
    const oakLevel = oakLevelRef.current
    const sideFill = sideFillRef.current
    const frontFill = frontFillRef.current
    const liftLight = liftLightRef.current
    const standLight = standLightRef.current
    if (!car || !ambient || !hemisphere || !key || !rim || !front || !warm || !topLeft || !topRight || !topKey || !softboxLeft || !softboxRight || !hexMaterial || !benchLight || !honeycombLight || !sideWallLight || !oakLevel || !sideFill || !frontFill || !liftLight || !standLight) return
    const finishX = mobile ? 1.9 : FINAL_X
    const yaw = mobile ? MOBILE_YAW : DESKTOP_YAW
    const driveDistance = mobile ? MOBILE_DRIVE_DISTANCE : DESKTOP_DRIVE_DISTANCE
    const travelX = Math.sin(yaw) * driveDistance
    const travelZ = Math.cos(yaw) * driveDistance
    const lamps = { value: reduced && !LAMP_DISABLED ? 1 : 0 }
    const drive = { value: reduced ? 1 : 0 }
    const blink = { value: 1 }
    const bench = { value: reduced ? 1 : 0 }
    const honey = { value: reduced ? 1 : 0 }
    const top = { value: reduced ? 1 : 0 }
    const clock = { value: reduced ? HERO_DURATION : 0 }
    const oak = { value: reduced ? 1 : 0 }
    const hexIdle = new Color('#272a2b'), hexLit = new Color('#c1c1bb')
    const boxIdle = new Color('#1c1d1e'), boxLit = new Color('#a3a3a0')
    sideFill.lookAt(finishX + .60, .55, .95)
    frontFill.position.set(finishX - .90, 1.35, 6.15)
    frontFill.lookAt(finishX, .54, 2.57)
    topLeft.position.set(finishX - 0.27, 4.55, -4.1)
    topRight.position.set(finishX + 2.37, 4.55, -4.1)
    topLeft.lookAt(finishX - 0.3, 0, 0)
    topRight.lookAt(finishX + 0.4, 0, 0)
    topKey.position.set(finishX + 2.8, 8, 1.5)
    car.visible = !ROOM_ONLY
    const apply = () => {
      const light = 0.057 + oak.value * .025 + honey.value * .046 + drive.value * .477
      const direct = QUALITY && QUALITY_LIGHTING === 'environment' ? 0 : 1
      const environment = QUALITY && QUALITY_LIGHTING === 'direct' ? 0 : 1
      ambient.intensity = (QUALITY ? 0.55 : NEUTRAL ? 0.7 : 0.13) * light * direct
      hemisphere.intensity = (QUALITY ? 0.8 : NEUTRAL ? 0.8 : 0.42) * light * direct
      key.intensity = (QUALITY ? 1.55 : NEUTRAL ? 1.3 : 1.65) * light * direct
      rim.intensity = (QUALITY ? 0.65 : NEUTRAL ? 0.3 : 0.7) * light * direct
      front.intensity = (QUALITY ? 0.9 : NEUTRAL ? 0.7 : 0.56) * light * direct
      warm.intensity = (QUALITY || NEUTRAL ? 0 : 0.14) * light * direct
      finalEnvironment.forEach(([material, intensity]) => { material.envMapIntensity = intensity * (QUALITY ? 0.6 : 0.08 + honey.value * 0.08 + drive.value * 0.22 + top.value * 0.43) * environment * (NO_ENVIRONMENT ? 0 : 1) })
      car.position.set(finishX - travelX * (1 - drive.value), 0, -travelZ * (1 - drive.value))
      const angle = driveDistance * drive.value / wheelRadius
      wheelGroups.forEach((wheel) => { wheel.rotation.x = angle })
      const lampLevel = LAMP_DISABLED ? 0 : lamps.value * blink.value
      reflectorMaterials.forEach((material) => { material.emissiveIntensity = 0.65 * lampLevel })
      lensStrengths.forEach(({ uniform, max }) => { uniform.value = max * lampLevel })
      headlights.glows.forEach((material) => { material.opacity = 0.12 * lampLevel })
      headlights.spots.forEach((spot) => { spot.intensity = 7 * lampLevel })
      benchLight.intensity = bench.value * (1.9 + .58 * top.value)
      honeycombLight.intensity = honey.value * 1.4
      sideWallLight.intensity = honey.value * 1.24
      oakLevel.value = .28 + .24 * oak.value
      hexMaterial.color.copy(hexIdle).lerp(hexLit, honey.value)
      topLeft.intensity = NO_TOP_LIGHT ? 0 : top.value * 0.77
      topRight.intensity = NO_TOP_LIGHT ? 0 : top.value * 0.77
      topKey.intensity = NO_TOP_LIGHT ? 0 : top.value * 0.22
      sideFill.intensity = NO_TOP_LIGHT ? 0 : top.value * 1.64
      frontFill.intensity = NO_TOP_LIGHT ? 0 : top.value * 1.35
      liftLight.intensity = 2.2 + .95 * top.value
      standLight.intensity = 1.65 * top.value
      softboxLeft.color.copy(boxIdle).lerp(boxLit, top.value)
      softboxRight.color.copy(boxIdle).lerp(boxLit, top.value)
      dust.update(clock.value)
      invalidate()
    }
    apply()
    const timeline = reduced ? null : gsap.timeline({ paused: true, onUpdate: apply, onComplete: apply })
      .to(clock, { value: HERO_DURATION, duration: HERO_DURATION, ease: 'none' }, 0)
      .to(bench, { value: 1, duration: .54, ease: 'sine.inOut' }, .04)
      .to(oak, { value: 1, duration: .62, ease: 'sine.inOut' }, .24)
      .to(honey, { value: 1, duration: .58, ease: 'sine.inOut' }, .49)
      .to(lamps, { value: 1, duration: .35, ease: 'power2.out' }, .73)
      .to(drive, { value: 1, duration: DRIVE_DURATION, ease: DRIVE_EASE }, DRIVE_START)
      .to(blink, { value: .22, duration: .085, ease: 'power1.inOut' }, 3.51)
      .to(blink, { value: 1, duration: .19, ease: 'power1.inOut' }, 3.595)
      .to(top, { value: 1, duration: .57, ease: 'sine.inOut' }, 3.71)
    if (DIAGNOSTIC_FRAME) {
      timeline?.seek(Math.max(0, Math.min(HERO_DURATION, CAPTURE_AT!)))
      apply()
    }
    let started = false
    const visibility = () => {
      if (started) timeline?.paused(document.hidden)
    }
    afterFrame.current = () => onLoaded(() => {
      invalidate()
      if (started || !timeline || DIAGNOSTIC_FRAME) return
      started = true
      document.addEventListener('visibilitychange', visibility)
      visibility()
    })
    return () => {
      afterFrame.current = null
      cancelAnimationFrame(presentationFrame.current)
      document.removeEventListener('visibilitychange', visibility)
      timeline?.kill()
    }
  }, [mobile, reduced, replay, onLoaded, invalidate, finalEnvironment, wheelGroups, wheelRadius, reflectorMaterials, lensStrengths, headlights, dust])
  const initial = reduced ? 1 : 0.035
  return <>
    <StudioRoom mobile={mobile} softboxMaterialRefs={[softboxLeftRef, softboxRightRef]} hexMaterialRef={hexMaterialRef} benchLightRef={benchLightRef} honeycombLightRef={honeycombLightRef} sideWallLightRef={sideWallLightRef} oakLevelRef={oakLevelRef} liftLightRef={liftLightRef} standLightRef={standLightRef} />
    <ambientLight ref={ambientRef} intensity={0.13 * initial} />
    <hemisphereLight ref={hemisphereRef} args={[QUALITY ? '#ffffff' : '#d0cfcc', QUALITY ? '#303030' : '#191919', 0.58 * initial]} />
    <directionalLight ref={keyRef} position={[-4, 7, 6]} intensity={2.2 * initial} color={QUALITY ? '#ffffff' : '#f0efec'} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9} shadow-camera-near={1} shadow-camera-far={24} shadow-bias={-0.0002} shadow-radius={5} />
    <directionalLight ref={rimRef} position={[4, 5, -5]} intensity={1.1 * initial} color={QUALITY ? '#ffffff' : '#c9c8c5'} />
    <directionalLight ref={frontRef} position={[6, 4, 8]} intensity={1.0 * initial} color={QUALITY ? '#ffffff' : '#b8b7b4'} />
    <directionalLight ref={warmRef} position={[7, 2, 4]} intensity={0.2 * initial} color="#f3f2ef" />
    <rectAreaLight ref={topLeftRef} args={['#f4f3f0', 0, 2.08, 3.4]} position={[FINAL_X - 0.27, 4.55, -4.1]} />
    <rectAreaLight ref={topRightRef} args={['#f4f3f0', 0, 2.08, 3.4]} position={[FINAL_X + 2.37, 4.55, -4.1]} />
    <rectAreaLight ref={sideFillRef} args={['#eff0ef', 0, 2.9, 2.0]} position={[5.85, 1.35, 1.55]} />
    <rectAreaLight ref={frontFillRef} args={['#f0f0ee', 0, 3.25, 1.65]} />
    <directionalLight ref={topKeyRef} position={[FINAL_X + 2.8, 8, 1.5]} intensity={0} color="#e7e5e0" />
    <group ref={carRef} position={reduced
      ? [mobile ? 1.9 : FINAL_X, 0, 0]
      : mobile
        ? [1.9 - Math.sin(MOBILE_YAW) * MOBILE_DRIVE_DISTANCE, 0, -Math.cos(MOBILE_YAW) * MOBILE_DRIVE_DISTANCE]
        : [FINAL_X - Math.sin(DESKTOP_YAW) * DESKTOP_DRIVE_DISTANCE, 0, -Math.cos(DESKTOP_YAW) * DESKTOP_DRIVE_DISTANCE]} rotation={[0, mobile ? MOBILE_YAW : DESKTOP_YAW, 0]}>
      <primitive object={clone} />
      <primitive object={headlights.group} />
      <SoftContactShadow centers={wheelCenters} />
    </group>
    <primitive object={dust.mesh} />
  </>
}

class PreviewBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onError() }
  render() { return this.state.failed ? null : this.props.children }
}


export const previewDiagnostics = { QUERY, QUALITY, CLEAN, CAPTURE_AT, QUALITY_FOCUS, DIAGNOSTIC_FRAME, LIGHTS_OFF, HOOD_DETAIL, PAINT_SHADOW }

function ContextLoss({ onError }: { onError: () => void }) {
  const { gl } = useThree()
  useEffect(() => {
    const canvas = gl.domElement
    canvas.addEventListener('webglcontextlost', onError)
    return () => canvas.removeEventListener('webglcontextlost', onError)
  }, [gl, onError])
  return null
}

export default function BMWScene({ mobile, context = false, reduced, replay = 0, onReady, onError }: {
  mobile: boolean
  context?: boolean
  reduced: boolean
  replay?: number
  onReady: (start: () => void) => void
  onError: () => void
}) {
  return (
    <PreviewBoundary onError={onError}>
      <Canvas key={`${mobile ? 'mobile' : 'desktop'}-${reduced ? 'still' : 'motion'}-${replay}`} frameloop="demand" dpr={QUERY.has('dpr2') && window.devicePixelRatio >= 2 ? 2 : [1, 1.5]} shadows="percentage"
        camera={{ position: ROOM_CAMERA ? ROOM_CAMERA.position : HOOD_DETAIL ? [2.7, 2.6, 6.3] : QUALITY ? QUALITY_FOCUS === 'wheel' ? [3.0, 1.4, 6.5] : QUALITY_FOCUS === 'front-alt' ? [4.5, 2.1, 8.2] : QUALITY_FOCUS === 'glass' ? [3.3, 2.5, 8.2] : QUALITY_FOCUS === 'panels' ? [4.5, 2.1, 8.2] : QUALITY_FOCUS === 'full' ? [2.85, 2.5, 11.8] : [2.2, 1.9, 8.5] : DETAIL ? [2, 1.9, 8.5] : mobile ? [0, 2.2, context ? 7.4 : 15] : [0, 2.5, 10.8], fov: ROOM_CAMERA ? ROOM_CAMERA.fov : HOOD_DETAIL ? 20 : QUALITY ? QUALITY_FOCUS === 'full' ? 32 : QUALITY_FOCUS === 'wheel' ? 17 : 18 : DETAIL ? 18 : mobile ? 36 : 32 }}
        gl={{ antialias: true, alpha: true, preserveDrawingBuffer: QUALITY || CAPTURE_AT !== null, powerPreference: 'high-performance' }}
        onCreated={({ gl, camera }) => {
          gl.toneMapping = ACESFilmicToneMapping
          gl.toneMappingExposure = 0.92
          if (ROOM_CAMERA) camera.lookAt(...ROOM_CAMERA.target)
          else if (HOOD_DETAIL) camera.lookAt(2.85, 1.17, 1.25)
          else if (QUALITY) camera.lookAt(...(QUALITY_FOCUS === 'wheel' ? [2.0, 0.58, 1.4] : QUALITY_FOCUS === 'front-alt' ? [2.1, 0.95, 1.45] : QUALITY_FOCUS === 'glass' ? [2.7, 1.55, 0.8] : QUALITY_FOCUS === 'panels' ? [3.0, 1.1, 0] : QUALITY_FOCUS === 'full' ? [2.85, 1.05, 0] : [1.6, 0.8, 1.4]) as [number, number, number])
          else if (DETAIL) camera.lookAt(1.6, 0.8, 1.4)
          else camera.lookAt(mobile ? 2.3 : 0, mobile ? 0.75 : 1.32, 0)
        }}>
        <StudioEnvironment />
        {QUERY.has('measure') && <RenderDiagnostics />}
        <ContextLoss onError={onError} />
        <Suspense fallback={null}><BMW mobile={mobile} reduced={reduced} replay={replay} onLoaded={onReady} /></Suspense>
      </Canvas>
    </PreviewBoundary>
  )
}
