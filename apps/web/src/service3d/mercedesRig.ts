import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { batchServiceRig } from './batchServiceRig'
import { refineHeadlamps } from './headlamps'
import { createServiceLift } from './serviceLift'
import { actionAmount } from './timeline'
import type { ZoneId } from './config'
import { createMaintenance, MAINTENANCE_CART } from './maintenanceRig'

const CENTER = new T.Vector3(.754, .32, 1.539)
const HOME_CART = new T.Vector3(3.65, 0, 2.9)
const PARK_CART = new T.Vector3(1.94, 0, 2.42)
const SOCKET_CONTACT_OFFSET = .163
const LIFT = .145
const brakeNames: Record<string, string> = {
  W212_BrakeCaliper: 'FrontBrakeRotor',
  W212_BrakeBacking: 'FrontBrakeBacking',
  W212_BrakeRotor: 'FrontBrakeCaliper',
}

function group(name: string, parent: T.Object3D, position = new T.Vector3()) {
  const node = new T.Group()
  node.name = name
  node.position.copy(position)
  parent.add(node)
  return node
}

function mesh(parent: T.Object3D, geo: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number) {
  const m = new T.Mesh(geo, mat)
  m.position.set(x, y, z)
  m.castShadow = m.receiveShadow = true
  parent.add(m)
  return m
}

function paint(color: string, metalness: number, roughness: number) {
  return new T.MeshStandardMaterial({ color, metalness, roughness })
}

function splitServiceWheel(source: T.Group, vehicle: T.Group, wheel: T.Group, brakes: T.Group) {
  const original = source.getObjectByName('W212_WheelAssemblies')
  if (!original) throw new Error('Missing W212 wheel assemblies')
  vehicle.updateMatrixWorld(true)
  const v = new T.Vector3()
  for (const obj of [...original.children]) {
    if (!(obj instanceof T.Mesh)) continue
    const geometry = obj.geometry as T.BufferGeometry
    const pos = geometry.getAttribute('position')
    const selected = new Uint8Array(pos.count)
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld)
      selected[i] = Number(v.z > 0 && v.x > 0)
    }
    const front: number[] = []
    const rest: number[] = []
    const indices = geometry.index
    const count = indices?.count ?? pos.count
    for (let i = 0; i < count; i += 3) {
      const a = indices?.getX(i) ?? i
      const b = indices?.getX(i + 1) ?? i + 1
      const c = indices?.getX(i + 2) ?? i + 2
      const dest = selected[a] && selected[b] && selected[c] ? front : rest
      dest.push(a, b, c)
    }
    if (!front.length || !rest.length) throw new Error('W212 wheel split is incomplete')
    const world = obj.matrixWorld.clone()
    geometry.setIndex(rest)
    if (obj.name === 'W212_WheelHardware') continue
    const frontGeometry = geometry.clone().setIndex(front)
    const brake = brakeNames[obj.name]
    const attachTo = brake ? brakes : wheel
    const detail = new T.Mesh(frontGeometry, (obj.material as T.Material).clone())
    detail.name = brake ?? obj.name.replace('W212_', 'Front')
    attachTo.updateWorldMatrix(true, false)
    detail.applyMatrix4(attachTo.matrixWorld.clone().invert().multiply(world))
    attachTo.add(detail)
  }
}

export function createMercedesRig(source: T.Group) {
  const scene = new T.Group()
  scene.name = 'MercedesW212Service'
  const vehicle = group('VehicleOnStands', scene)
  vehicle.add(source)
  source.rotation.y = Math.PI / 2
  source.position.set(-.05, .003, -.093)
  source.traverse(obj => {
    if (!(obj instanceof T.Mesh)) return
    const material = obj.material as T.MeshStandardMaterial
    if (material.name === 'Body_Color') {
      material.color.set('#a5afb9')
      material.metalness = .6
      material.roughness = .36
      if (material instanceof T.MeshPhysicalMaterial) {
        material.clearcoat = .22
        material.clearcoatRoughness = .39
      }
    } else if (material.name.startsWith('Translucent_Glass_Gray')) {
      material.roughness = .14
      material.metalness = .08
      material.color.set('#44515d')
      material.opacity = Math.min(material.opacity, .46)
    } else if (material.name === 'Projector_Lights') {
      material.roughness = .23
      material.metalness = .68
      material.color.set('#aab5bf')
    } else if (['grille', 'Grills', 'Interior_1', 'Leather_1'].includes(material.name)) {
      material.color.set(material.name === 'Leather_1' ? '#34313a' : '#252e36')
      material.roughness = .59
    }
  })
  const wheel = group('FrontServiceWheel', vehicle, CENTER)
  const brakes = group('FrontBrakeAssembly', vehicle, CENTER)
  splitServiceWheel(source, vehicle, wheel, brakes)
  source.traverse(object => {
    if (!(object instanceof T.Mesh)) return
    const material = object.material as T.MeshStandardMaterial
    if (material.name === 'M_0131_Silver.006') material.color.set('#77838e')
    if (material.name === 'wheel1') { material.color.set('#414b55'); material.roughness = .37 }
    if (material.name === 'gum.006') { material.color.set('#25292b'); material.roughness = .81 }
  })
  for (const child of wheel.children) {
    if (!(child instanceof T.Mesh)) continue
    const base = source.getObjectByName(child.name.replace(/^Front/, 'W212_'))
    if (base instanceof T.Mesh) (child.material as T.Material).copy(base.material as T.Material)
  }

  const graphite = paint('#272c31', .47, .42)
  const rubber = paint('#141619', .06, .86)
  const steel = paint('#a2adb6', .75, .35)
  const yellow = paint('#e3af20', .33, .48)
  const rotor = brakes.getObjectByName('FrontBrakeRotor') as T.Mesh
  const caliper = brakes.getObjectByName('FrontBrakeCaliper') as T.Mesh
  const rotorFinish = rotor.material as T.MeshStandardMaterial
  rotorFinish.color.set('#8a949e')
  rotorFinish.metalness = .65
  rotorFinish.roughness = .44
  const caliperFinish = caliper.material as T.MeshStandardMaterial
  caliperFinish.color.set('#74665a')
  caliperFinish.metalness = .53
  caliperFinish.roughness = .53
  const brushed = paint('#697482', .76, .45)
  const bolts = group('FrontWheelFasteners', vehicle, CENTER)
  const boltCenters = Array.from({ length: 5 }, (_, index) => {
    const angle = Math.PI / 2 + index * Math.PI * 2 / 5
    return new T.Vector3(.126, .056 * Math.sin(angle), .056 * Math.cos(angle))
  })
  const hub = mesh(brakes, new T.CylinderGeometry(.083, .089, .039, 40), brushed, .087, 0, 0)
  hub.rotation.z = Math.PI / 2
  for (const hole of boltCenters) {
    const bore = mesh(brakes, new T.CircleGeometry(.009, 18), rubber, .107, hole.y, hole.z)
    bore.rotation.y = Math.PI / 2
  }
  const removable = boltCenters.map((point, index) => {
    const bolt = group('WheelBolt_' + (index + 1), bolts, point)
    mesh(bolt, new T.CylinderGeometry(.007, .008, .033, 12), steel, -.016, 0, 0).rotation.z = Math.PI / 2
    mesh(bolt,new T.CylinderGeometry(.011,.008,.009,12),brushed,-.004,0,0).rotation.z=Math.PI/2
    mesh(bolt, new T.CylinderGeometry(.013, .013, .016, 6), steel, .009, 0, 0).rotation.z = Math.PI / 2
    return bolt
  })
  const pilot = mesh(brakes, new T.CylinderGeometry(.036, .043, .026, 32), steel, .111, 0, 0)
  pilot.rotation.z = Math.PI / 2
  const hubSeal = mesh(brakes, new T.TorusGeometry(.036,.003,6,36),rubber,.124,0,0)
  hubSeal.rotation.y = Math.PI / 2
  const retainer = mesh(brakes, new T.CylinderGeometry(.019,.019,.012,12),brushed,.126,0,0)
  retainer.rotation.z = Math.PI / 2
  const frictionRing = mesh(brakes, new T.RingGeometry(.086, .166, 64), steel, .0165, 0, 0)
  frictionRing.name = 'BrakeFrictionFace'
  frictionRing.rotation.y = Math.PI / 2
  const hat = mesh(brakes,new T.RingGeometry(.059,.091,40),steel,.078,0,0)
  hat.rotation.y=Math.PI/2
  const suspension = group('FrontSuspension', brakes)
  mesh(suspension, new T.CylinderGeometry(.03, .038, .43, 16), brushed, -.143, .22, 0).rotation.z = -.23
  mesh(suspension, new T.CylinderGeometry(.017, .017, .31, 16), steel, -.173, .37, 0).rotation.z = -.23
  const spring = Array.from({ length: 101 }, (_, i) => {
    const u = i / 100
    return new T.Vector3(-.17 + .047 * Math.cos(u * 12 * Math.PI), .14 + u * .31, .047 * Math.sin(u * 12 * Math.PI))
  })
  mesh(suspension, new T.TubeGeometry(new T.CatmullRomCurve3(spring), 88, .008, 8, false), graphite, 0, 0, 0)
  const arm = mesh(suspension, new RoundedBoxGeometry(.46, .045, .07, 2, .018), brushed, -.23, -.12, -.03)
  arm.rotation.y = -.15
  for (const [x,y,z] of [[-.048,-.12,-.05],[-.136,.125,.005],[-.208,.445,0]]) {
    mesh(suspension,new T.CylinderGeometry(.031,.034,.046,18),rubber,x,y,z).rotation.z=Math.PI/2
    mesh(suspension,new T.CylinderGeometry(.012,.012,.052,6),steel,x+.008,y,z).rotation.z=Math.PI/2
  }
  const line = new T.CatmullRomCurve3([[-.142,.32,0],[-.12,.18,-.097],[-.026,.105,-.132],[.01,.065,-.145]].map(p=>new T.Vector3(...p)))
  mesh(suspension,new T.TubeGeometry(line,18,.007,6,false),rubber,0,0,0)

  refineHeadlamps(source, vehicle)
  const applyLift = createServiceLift(scene, vehicle)

  const trolley = group('RollingToolTrolley', scene, HOME_CART)
  mesh(trolley, new RoundedBoxGeometry(.57, .56, .69, 3, .033), graphite, 0, .351, 0)
  mesh(trolley, new RoundedBoxGeometry(.61, .042, .74, 2, .012), rubber, 0, .654, 0)
  for (const x of [-.291,.291]) mesh(trolley,new RoundedBoxGeometry(.022,.035,.735,1,.009),brushed,x,.681,0)
  for (const z of [-.353,.353]) mesh(trolley,new RoundedBoxGeometry(.593,.035,.022,1,.009),brushed,0,.681,z)
  for(const x of [-.274,.274]) mesh(trolley,new RoundedBoxGeometry(.043,.54,.053,2,.010),brushed,x,.349,-.32)
  mesh(trolley,new RoundedBoxGeometry(.526,.045,.609,2,.010),graphite,0,.090,0)
  for (const y of [.22, .35, .48]) {
    mesh(trolley, new RoundedBoxGeometry(.49, .105, .033, 2, .01), brushed, 0, y, -.35)
    mesh(trolley, new RoundedBoxGeometry(.32, .023, .025, 2, .007), graphite, 0, y + .025, -.375)
  }
  for (const z of [-.23, .23]) mesh(trolley, new RoundedBoxGeometry(.043, .065, .08, 2, .01), steel, .31, .59, z)
  mesh(trolley, new T.CylinderGeometry(.018, .018, .48, 12), steel, .34, .61, 0).rotation.x = Math.PI / 2
  const forkPlate = new RoundedBoxGeometry(.038,.055,.008,1,.003)
  const castors = [-.23, .23].flatMap(x => [-.28, .28].map(z => {
    mesh(trolley, new RoundedBoxGeometry(.07, .067, .075, 2, .01), steel, x, .09, z)
    const swivel = group('Caster', trolley, new T.Vector3(x, .051, z))
    swivel.rotation.y = -Math.atan2(PARK_CART.z - HOME_CART.z, PARK_CART.x - HOME_CART.x)
    for (const z of [-.018,.018]) mesh(swivel,forkPlate,brushed,0,.019,z)
    const tyre = mesh(swivel, new T.CylinderGeometry(.05, .05, .028, 20), rubber, 0, 0, 0)
    tyre.rotation.x = Math.PI / 2
    mesh(swivel,new T.CylinderGeometry(.025,.025,.032,14),brushed,0,0,0).rotation.x=Math.PI/2
    mesh(swivel,new T.CylinderGeometry(.009,.009,.04,6),steel,0,0,0).rotation.x=Math.PI/2
    return swivel
  }))
  const wheelSupplies = group('WheelServiceSupplies', trolley)
  mesh(wheelSupplies, new RoundedBoxGeometry(.23, .028, .20, 2, .01), yellow, 0, .685, .20)
  mesh(wheelSupplies, new RoundedBoxGeometry(.17, .024, .155, 2, .01), graphite, 0, .681, -.06)
  mesh(wheelSupplies, new RoundedBoxGeometry(.018, .065, .145, 2, .007), steel, -.059, .703, -.06)
  const tool = group('ImpactWrench', scene)
  const motor = mesh(tool,new T.CylinderGeometry(.052,.043,.149,16),yellow,.062,0,0)
  motor.rotation.z=Math.PI/2
  const nose = mesh(tool,new T.CylinderGeometry(.038,.046,.058,20),brushed,-.047,0,0)
  nose.rotation.z=Math.PI/2
  mesh(tool,new T.CylinderGeometry(.019,.019,.029,16),steel,-.077,0,0).rotation.z=Math.PI/2
  mesh(tool,new T.CylinderGeometry(.04,.043,.025,16),graphite,.147,0,0).rotation.z=Math.PI/2
  mesh(tool,new RoundedBoxGeometry(.118,.075,.094,2,.021),yellow,.073,-.023,0)
  mesh(tool, new RoundedBoxGeometry(.105, .122, .078, 3, .02), rubber, .072, -.072, 0).rotation.z = .15
  mesh(tool, new RoundedBoxGeometry(.125, .058, .103, 3, .013), graphite, .075, -.137, 0)
  mesh(tool, new RoundedBoxGeometry(.031, .044, .025, 2, .005), graphite, .034, -.055, .014)
  for (let i = 0; i < 4; i++) {
    mesh(tool, new RoundedBoxGeometry(.014, .033, .004, 2, .0015), graphite, .031 + i * .022, .006, .046)
  }
  mesh(tool, new RoundedBoxGeometry(.027, .036, .054, 2, .009), graphite, .017, -.053, 0)
  mesh(tool, new RoundedBoxGeometry(.083, .012, .103, 2, .004), yellow, .075, -.124, 0)
  mesh(tool,new RoundedBoxGeometry(.146,.037,.125,2,.010),rubber,.076,-.151,0)
  mesh(tool,new RoundedBoxGeometry(.021,.014,.070,1,.004),yellow,.131,-.135,0)
  mesh(tool,new RoundedBoxGeometry(.019,.022,.038,1,.005),steel,-.013,-.042,0)
  mesh(tool,new RoundedBoxGeometry(.017,.032,.031,1,.005),rubber,.027,-.054,0)
  const socket = group('ImpactSocket', tool, new T.Vector3(-.115, 0, 0))
  const socketProfile = [[.014,.04],[.022,.04],[.023,.034],[.023,-.036],[.018,-.04],[.014,-.04],[.014,.04]]
  mesh(socket,new T.LatheGeometry(socketProfile.map(([r,y])=>new T.Vector2(r,y)),18),steel,0,0,0).rotation.z=Math.PI/2
  const rimGlow = wheel.children.flatMap(o => o instanceof T.Mesh && o.name === 'FrontAlloyFace' ? [o.material as T.MeshStandardMaterial] : [])
  scene.traverse(obj => {
    if (obj instanceof T.Mesh) {
      const rotorSurface = obj.name === 'BrakeFrictionFace'
      obj.castShadow = !rotorSurface && !(obj.material as T.Material).transparent
      obj.receiveShadow = !rotorSurface
    }
  })
  const hotspot = mesh(scene, new T.SphereGeometry(.29, 12, 8), new T.MeshBasicMaterial({ visible: false }), CENTER.x + .14, CENTER.y, CENTER.z)
  hotspot.name = 'FrontWheelInteraction'
  hotspot.castShadow = hotspot.receiveShadow = false
  const current = new T.Vector3()
  const approach = new T.Vector3()
  const dock = new T.Vector3()
  const tray = new T.Vector3()
  const target = new T.Vector3()

  function apply(u: number, highlight: number, cartProgress = 0) {
    const cart = actionAmount(cartProgress, [0, 1])
    const rise = actionAmount(u, [.12, .225])
    const removal = actionAmount(u, [.69, .81])
    const park = actionAmount(u, [.81, .966])
    const spread = actionAmount(u, [.94, 1])
    vehicle.position.y = LIFT * rise
    wheel.position.set(CENTER.x + .49 * removal + .15 * park, CENTER.y - LIFT * park, CENTER.z - .64 * park)
    wheel.rotation.x = -1.45 * park
    brakes.position.x = CENTER.x + .053 * spread
    suspension.position.x = -.025 * spread
    applyLift(u, vehicle.position.y)
    trolley.visible = cart > 0
    tool.visible = cart > 0
    trolley.position.lerpVectors(HOME_CART, PARK_CART, cart)
    for (const caster of castors) caster.rotation.z = HOME_CART.distanceTo(PARK_CART) * cart / .05
    dock.copy(trolley.position).add(new T.Vector3(-.08, .835, -.06))
    current.copy(dock)
    let turn = 0
    boltCenters.forEach((point, i) => {
      const from = i === 0 ? .245 : .39 + (i - 1) * .071
      const duration = i === 0 ? .145 : .071
      const t = (u - from) / duration
      const seat = i === 0 ? .34 : .43
      const extract = actionAmount(t, [.48, .69])
      target.copy(CENTER).add(point)
      target.y += vehicle.position.y
      target.x += SOCKET_CONTACT_OFFSET
      approach.copy(target)
      approach.x += .125
      if (t >= 0 && t < 1) {
        if (t < .24) current.lerpVectors(dock, approach, actionAmount(t, [0, .24]))
        else if (t < seat) current.lerpVectors(approach, target, actionAmount(t, [.24, seat]))
        else if (t < .69) {
          current.copy(target)
          current.x += .048 * extract
          turn = Math.PI * 8 * actionAmount(t, [seat, .69])
        } else {
          approach.copy(target); approach.x += .048
          current.lerpVectors(approach, dock, actionAmount(t, [.69, 1]))
        }
      }
      const bolt = removable[i]
      bolt.position.copy(point)
      bolt.position.x += .048 * extract
      const stow = actionAmount(t, [.69, 1])
      tray.copy(PARK_CART).add(new T.Vector3(-.075 + i * .034, .696, .20))
      tray.sub(CENTER)
      tray.y -= LIFT * rise
      bolt.position.lerp(tray, stow)
      bolt.rotation.x = extract * Math.PI * 4
    })
    tool.position.copy(current)
    socket.rotation.x = turn
    for (const material of rimGlow) {
      material.emissive.setRGB(.22, .117, .003).multiplyScalar(highlight * .15 * (1 - removal))
    }
  }
  const maintenance = createMaintenance(source, vehicle, trolley)

  function applyMaintenance(u: number, highlight: number, close: number, active: boolean, cartProgress = 0) {
    const travel = actionAmount(cartProgress, [0, 1]) * (1 - actionAmount(close, [0, .62]))
    wheelSupplies.visible = !active
    if (active) {
      trolley.visible = travel > 0
      trolley.position.lerpVectors(HOME_CART, MAINTENANCE_CART, travel)
      for (const caster of castors) caster.rotation.z = HOME_CART.distanceTo(MAINTENANCE_CART) * travel / .05
    }
    maintenance.apply(u, highlight, close, active)
  }
  batchServiceRig(scene, source)
  apply(0, 0)
  applyMaintenance(0, 0, 0, false)
  const hotspots: [ZoneId, T.Mesh][] = [
    ['locksmith',hotspot], ['maintenance',maintenance.hotspot],
  ]
  const extraHotspots = [
    ['glass',[.18,.29,.55],[.72,1.135,.15]],
    ['electric',[.30,.15,.23],[.70,.665,2.12]],
    ['ac',[.29,.12,.32],[-.56,.789,1.72]],
    ['body',[.13,.21,.66],[.84,.765,1.42]],
    ['tuning',[1.17,.155,.25],[0,.238,2.27]],
  ] as const
  const hitMaterial = new T.MeshBasicMaterial({visible:false})
  for (const [zone,size,position] of extraHotspots) {
    const hitbox=new T.Mesh(new T.BoxGeometry(...size),hitMaterial)
    hitbox.position.set(position[0],position[1],position[2])
    hotspots.push([zone,hitbox])
  }
  return {
    scene, source, vehicle, hotspots, apply, applyMaintenance,
    openHood: (amount: number) => maintenance.apply(.015+.135*amount,0,0,false,true),
  }
}

export type MercedesRig = ReturnType<typeof createMercedesRig>
