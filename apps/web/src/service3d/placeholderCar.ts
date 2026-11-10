/**
 * ВРЕМЕННАЯ схематичная модель автомобиля из простых форм (не финальная фотореалистичная машина).
 * Нужна, пока нет GLB из Blender. Размеры — условный седан ~4,6 м.
 *
 * Детали, относящиеся к зонам услуг, помечены userData.zone — сцена подсвечивает их так же,
 * как подсвечивала бы меши «zone_<id>» в настоящей модели.
 */
import * as THREE from 'three'
import type { Quality, ZoneId } from './config'

const WHEEL_X = 1.4
const WHEEL_R = 0.36
const TRACK = 0.8 // половина колеи по оси z

type Mats = Record<'paint' | 'glass' | 'trim' | 'tire' | 'rim' | 'light' | 'tail' | 'caliper', THREE.MeshStandardMaterial>

function materials(): Mats {
  return {
    paint: new THREE.MeshStandardMaterial({ color: 0x4a515c, metalness: 0.7, roughness: 0.3 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x141a22, metalness: 0.9, roughness: 0.05 }),
    trim: new THREE.MeshStandardMaterial({ color: 0x111317, metalness: 0.3, roughness: 0.6 }),
    tire: new THREE.MeshStandardMaterial({ color: 0x0e0f11, metalness: 0, roughness: 0.9, side: THREE.DoubleSide }),
    rim: new THREE.MeshStandardMaterial({ color: 0x9aa1ab, metalness: 0.95, roughness: 0.25 }),
    light: new THREE.MeshStandardMaterial({ color: 0xdfe6ee, emissive: 0xcfd8e3, emissiveIntensity: 0.6, metalness: 0.2, roughness: 0.2 }),
    tail: new THREE.MeshStandardMaterial({ color: 0x5a0d10, emissive: 0x8a1116, emissiveIntensity: 0.5, roughness: 0.4 }),
    caliper: new THREE.MeshStandardMaterial({ color: 0x3a3f47, metalness: 0.6, roughness: 0.4 }),
  }
}

/** Профиль кузова сбоку (x — вперёд, y — вверх) с вырезами колёсных арок. */
function bodyShape() {
  const s = new THREE.Shape()
  const archR = 0.46, sill = 0.36
  s.moveTo(-2.3, sill + 0.02)
  s.lineTo(-2.33, 0.74)
  s.quadraticCurveTo(-2.3, 0.94, -2.02, 0.97) // крышка багажника
  s.lineTo(-1.25, 0.99)
  s.lineTo(1.12, 0.97) // линия окон до основания лобового стекла
  s.quadraticCurveTo(1.7, 0.92, 2.18, 0.78) // капот
  s.quadraticCurveTo(2.36, 0.72, 2.36, 0.56) // нос
  s.lineTo(2.33, sill + 0.04)
  s.lineTo(WHEEL_X + archR, sill)
  s.absarc(WHEEL_X, sill, archR, 0, Math.PI, false) // передняя арка
  s.lineTo(-WHEEL_X + archR, sill)
  s.absarc(-WHEEL_X, sill, archR, 0, Math.PI, false) // задняя арка
  s.lineTo(-2.3, sill + 0.02)
  return s
}

/** Профиль остекления (кабина). */
function cabinShape() {
  const s = new THREE.Shape()
  s.moveTo(-1.32, 0.97)
  s.quadraticCurveTo(-1.05, 1.34, -0.72, 1.42)
  s.lineTo(0.32, 1.44)
  s.quadraticCurveTo(0.62, 1.4, 1.14, 0.97)
  s.lineTo(-1.32, 0.97)
  return s
}

/** Панель капота — отдельная деталь, чтобы подсвечивать зону ТО. */
function hoodShape() {
  const s = new THREE.Shape()
  s.moveTo(1.16, 0.975)
  s.quadraticCurveTo(1.7, 0.925, 2.16, 0.79)
  s.lineTo(2.14, 0.755)
  s.quadraticCurveTo(1.68, 0.885, 1.16, 0.935)
  s.lineTo(1.16, 0.975)
  return s
}

function extrude(shape: THREE.Shape, depth: number, bevel: number, curve: number) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: curve })
  g.translate(0, 0, -depth / 2)
  g.computeVertexNormals()
  return g
}

function mesh(g: THREE.BufferGeometry, m: THREE.Material, zone?: ZoneId) {
  const o = new THREE.Mesh(g, m)
  if (zone) o.userData.zone = zone
  return o
}

function wheel(mats: Mats, seg: number, zone?: ZoneId) {
  const g = new THREE.Group()
  // шина: протектор (полый цилиндр) + боковина-кольцо, чтобы диск было видно
  const tread = mesh(new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.25, seg, 1, true), mats.tire)
  tread.rotation.x = Math.PI / 2
  g.add(tread)
  const wall = mesh(new THREE.RingGeometry(0.25, WHEEL_R, seg), mats.tire)
  wall.position.z = 0.125
  g.add(wall)
  const back = mesh(new THREE.CircleGeometry(WHEEL_R, seg), mats.tire) // внутренняя сторона закрыта
  back.position.z = -0.125
  back.rotation.y = Math.PI
  g.add(back)
  // наружная сторона колеса — +z (для левого борта колесо развёрнуто)
  const rimMat = zone ? mats.rim.clone() : mats.rim
  const ring = mesh(new THREE.TorusGeometry(0.225, 0.03, 8, seg), rimMat, zone)
  ring.position.z = 0.12
  g.add(ring)
  const hub = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 12), rimMat, zone)
  hub.rotation.x = Math.PI / 2
  hub.position.z = 0.125
  g.add(hub)
  for (let i = 0; i < 5; i++) {
    const spoke = mesh(new THREE.BoxGeometry(0.05, 0.19, 0.03), rimMat, zone)
    const a = (i / 5) * Math.PI * 2
    spoke.position.set(Math.sin(a) * 0.135, Math.cos(a) * 0.135, 0.12)
    spoke.rotation.z = -a
    g.add(spoke)
  }
  // тормозной диск и суппорт видны между спицами
  const disc = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, seg), mats.caliper)
  disc.rotation.x = Math.PI / 2
  disc.position.z = 0.07
  g.add(disc)
  const cal = mesh(new THREE.BoxGeometry(0.1, 0.18, 0.05), zone ? mats.caliper.clone() : mats.caliper, zone)
  cal.position.set(0.15, 0.06, 0.08)
  g.add(cal)
  return g
}

/** Собирает автомобиль. Возвращает группу; ноль — на уровне земли, центр — между осями. */
export function buildPlaceholderCar(quality: Quality): THREE.Group {
  const curve = quality === 'high' ? 14 : 8
  const seg = quality === 'high' ? 32 : 18
  const mats = materials()
  const car = new THREE.Group()
  car.name = 'placeholder-car'

  car.add(mesh(extrude(bodyShape(), 1.72, 0.07, curve), mats.paint))
  car.add(mesh(extrude(cabinShape(), 1.46, 0.08, curve), mats.glass.clone(), 'glass'))
  // фаска кузова (0,07) выдвигает его поверхность наружу — капот поднимаем на ту же величину
  const hood = mesh(extrude(hoodShape(), 1.6, 0.02, curve), mats.paint.clone(), 'maintenance')
  hood.position.y = 0.075
  car.add(hood)

  // боковая панель задней двери (зона кузовных работ) — на видимом борту
  const panel = mesh(new THREE.BoxGeometry(1.15, 0.36, 0.02), mats.paint.clone(), 'body')
  panel.position.set(-0.55, 0.66, 0.935)
  car.add(panel)
  // линии стоек и молдинги — для читаемости формы
  const sill = mesh(new THREE.BoxGeometry(2.3, 0.06, 1.8), mats.trim)
  sill.position.set(0, 0.39, 0)
  car.add(sill)

  // фары и фонари
  for (const z of [-0.62, 0.62]) {
    const head = mesh(new THREE.BoxGeometry(0.08, 0.08, 0.36), mats.light.clone(), 'electric')
    head.position.set(2.3, 0.68, z)
    car.add(head)
    const tail = mesh(new THREE.BoxGeometry(0.06, 0.08, 0.42), mats.tail)
    tail.position.set(-2.33, 0.8, z)
    car.add(tail)
    const mirror = mesh(new THREE.BoxGeometry(0.16, 0.08, 0.14), mats.trim)
    mirror.position.set(0.95, 1.0, z > 0 ? 0.95 : -0.95)
    car.add(mirror)
  }
  // решётка радиатора (зона кондиционера: конденсер за ней)
  const grille = mesh(new THREE.BoxGeometry(0.06, 0.2, 1.0), mats.trim.clone(), 'ac')
  grille.position.set(2.35, 0.47, 0)
  car.add(grille)

  // колёса: переднее правое (к зрителю) — зона «Слесарные работы»
  for (const x of [WHEEL_X, -WHEEL_X])
    for (const z of [TRACK, -TRACK]) {
      const w = wheel(mats, seg, x > 0 && z > 0 ? 'locksmith' : undefined)
      w.position.set(x, WHEEL_R, z)
      if (z < 0) w.rotation.y = Math.PI
      car.add(w)
    }
  return car
}
