import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { HOOD_HEM } from './hoodHem'
import { actionAmount } from './timeline'

type Point = [number, number, number]
const AIR: Point = [.48, .715, 1.61]
const OIL: Point = [-.43, .685, 1.91]
export const MAINTENANCE_CART = new T.Vector3(1.48, 0, 2.25)
const PLASTIC = '#303943'

export function createMaintenance(source: T.Group, vehicle: T.Group, trolley: T.Group) {
  const skin = source.getObjectByName('W212_HoodSkin')
  if (!(skin instanceof T.Mesh)) throw new Error('Missing W212 hood skin')

  function group(name: string, parent: T.Object3D, point: Point = [0, 0, 0]) {
    const node = new T.Group()
    node.name = name
    node.position.set(...point)
    parent.add(node)
    return node
  }
  const material = (color: string, metalness = .1, roughness = .55) =>
    new T.MeshStandardMaterial({ color, metalness, roughness })
  const shell = material(PLASTIC)
  const dark = material('#22272c', .05, .72)
  const rubber = material('#13171a', 0, .83)
  const alloy = material('#9b9b95', .62, .49)
  const clamp = material('#b8bec1', .64, .35)
  const yellow = material('#dca730', .26, .46)
  const clean = material('#f1c779', 0, .91)
  const used = material('#8c7150', 0, .94)
  const blue = material('#40738c', .05, .47)
  const sealRubber = material('#343839', 0, .78)
  const zinc = material('#5b626b', .68, .43)
  const reservoir = material('#c8bda0', .04, .53)

  function mesh(parent: T.Object3D, geo: T.BufferGeometry, mat: T.Material, point: Point) {
    const m = new T.Mesh(geo, mat)
    m.position.set(...point)
    m.castShadow = m.receiveShadow = true
    parent.add(m)
    return m
  }
  const box = (p: T.Object3D, size: Point, at: Point, mat = shell, radius = .012) =>
    mesh(p, new RoundedBoxGeometry(...size, 2, radius), mat, at)
  const cyl = (p: T.Object3D, r: number, h: number, at: Point, mat = shell, n = 24) =>
    mesh(p, new T.CylinderGeometry(r, r, h, n), mat, at)
  function tube(parent: T.Object3D, points: Point[], radius: number, mat = rubber) {
    const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)))
    return mesh(parent, new T.TubeGeometry(curve, 27, radius, 8, false), mat, [0, 0, 0])
  }

  const hinge = group('HoodHinge', vehicle, [0, .91, 1.005])
  const panel = group('HoodPanel', hinge)
  vehicle.updateMatrixWorld(true)
  panel.attach(skin)
  const hoodMat = (skin.material as T.MeshStandardMaterial).clone()
  skin.material = hoodMat
  // Reuse the panel's actual contours for the inner steel skin; keep the felt inside its perimeter.
  const inner = new T.Mesh(skin.geometry, shell.clone())
  inner.name = 'HoodInnerSkin'
  inner.position.copy(skin.position)
  inner.position.y -= .014
  inner.quaternion.copy(skin.quaternion)
  inner.scale.copy(skin.scale)
  inner.material.side = T.BackSide
  const liner = group('HoodLiner', panel)
  liner.add(inner)
  const hem = new T.BufferGeometry()
  const edge = HOOD_HEM.flatMap(([x,y,z]) => [
    x, y - hinge.position.y, z - hinge.position.z,
    x, y - hinge.position.y - .014, z - hinge.position.z,
  ])
  hem.setAttribute('position', new T.Float32BufferAttribute(edge, 3))
  hem.setIndex(HOOD_HEM.flatMap((_, i) => {
    const a = i * 2
    const b = ((i + 1) % HOOD_HEM.length) * 2
    return [a,b,a+1,b,b+1,a+1]
  }))
  hem.computeVertexNormals()
  const edgePaint = hoodMat.clone()
  edgePaint.side = T.DoubleSide
  edgePaint.roughness = .52
  mesh(panel, hem, edgePaint, [0,0,0]).name = 'HoodFoldedHem'
  panel.scale.set(.992, 1, .997)
  const felt = box(liner, [1.18, .023, .72], [0, -.085, .50], dark, .085)
  felt.rotation.x = .115
  for (const z of [.15,.84]) {
    const rail = box(liner, [1.24,.035,.05], [0,z>.5?-.129:-.094,z],shell,.015)
    rail.rotation.x = .115
  }
  for (const x of [-.61, .61]) {
    box(liner, [.096, .048, .19], [x, -.039, .01], zinc)
    cyl(liner,.024,.078,[x,-.019,.012],clamp,16).rotation.z=Math.PI/2
    box(liner,[.048,.024,.092],[Math.sign(x)*.52,-.148,.405],zinc)
    box(liner, [.032, .035, .70], [x * .86, -.102, .51], shell).rotation.x = .115
  }

  const bay = group('EngineBay', vehicle)
  box(bay, [1.43,.115,1.15], [0,.424,1.62], dark)
  for (const x of [-.71,.71]) {
    box(bay,[.065,.135,.96],[x*.92,.55,1.54],shell)
    const tower = cyl(bay,.086,.11,[x*.90,.69,1.22],alloy)
    tower.scale.z = 1.12
    cyl(bay,.029,.022,[x*.90,.752,1.22],clamp,6)
  }
  box(bay,[1.17,.069,.075],[0,.681,2.027],dark)
  box(bay,[1.40,.145,.083],[0,.69,1.10],shell)
  for (let i=0;i<16;i++) box(bay,[.010,.019,.071],[-.52+i*.068,.756,1.111],alloy)
  for (const x of [-.67,.67]) {
    box(bay,[.08,.04,.15],[x,.79,1.087],alloy)
    box(bay,[.11,.035,.095],[Math.sign(x)*.68,.669,1.29],zinc)
    cyl(bay,.018,.014,[Math.sign(x)*.68,.695,1.29],clamp,6)
    tube(bay,[[x,.69,1.34],[x*.92,.73,1.57],[x*.97,.68,1.94]],.014)
  }

  const engine = group('EngineAndIntake', bay)
  const outline = new T.Shape()
  outline.moveTo(-.175,-.265)
  outline.lineTo(.175,-.265)
  outline.lineTo(.255,-.105)
  outline.lineTo(.206,.075)
  outline.lineTo(.15,.243)
  outline.quadraticCurveTo(0,.28,-.15,.243)
  outline.lineTo(-.206,.075)
  outline.lineTo(-.255,-.105)
  outline.closePath()
  const cover = mesh(engine,new T.ExtrudeGeometry(outline,{
    depth:.025, bevelEnabled:true, bevelThickness:.011, bevelSize:.016, bevelSegments:2, steps:1,
  }),shell,[-.065,.738,1.48])
  cover.name='EngineUpperCover'
  cover.rotation.x=-Math.PI/2
  box(engine,[.49,.206,.62],[-.07,.579,1.56],alloy,.034)
  for (const x of [-.272,.12]) {
    const bank = box(engine,[.20,.116,.62],[x,.689,1.54],dark,.034)
    bank.rotation.z = x < 0 ? -.24 : .24
    for (let i=0;i<6;i++) box(engine,[.095,.025,.036],[x,.753,1.29+i*.082],shell)
  }
  box(engine,[.30,.04,.41],[-.065,.73,1.51],dark,.024)
  box(engine,[.142,.017,.392],[-.065,.772,1.49],zinc,.008)
  box(engine,[.37,.14,.16],[-.058,.651,1.862],alloy,.031)
  box(engine,[.23,.065,.115],[-.058,.735,1.867],shell,.022)
  for(const x of [-.203,.065]) for (const z of [1.31,1.74]) {
    cyl(engine,.016,.011,[x,.769,z],sealRubber,12)
    cyl(engine,.007,.007,[x,.778,z],clamp,6)
  }
  for(const x of [-.111,-.019]) box(engine,[.009,.006,.336],[x,.783,1.49],dark)
  for(const x of [-.28,.13]) {
    tube(engine,[[x,.69,1.27],[x*.75,.70,1.39],[x*.82,.68,1.75],[x,.62,1.88]],.028)
    tube(engine,[[x,.61,1.25],[x*.96,.61,1.48],[x*.88,.57,1.81]],.011,clamp)
  }
  for (const [x,z] of [[-.36,1.34],[.22,1.29],[.31,1.63]]) {
    tube(engine,[[x,.63,z-.18],[x,.68,z],[x+.07,.70,z+.13]],.007,sealRubber)
    box(engine,[.031,.017,.036],[x+.07,.70,z+.13],zinc,.004)
  }
  const intakePath: Point[] = [[.55,.658,1.825],[.54,.628,1.94],[.40,.630,2.017],[.25,.659,1.972],[.125,.688,1.90]]
  tube(bay,intakePath,.048)
  const bend = new T.CatmullRomCurve3(intakePath.map(point => new T.Vector3(...point)))
  const corrugation = new T.TorusGeometry(.048,.006,5,18)
  const tangent = new T.Vector3()
  for (let i=0;i<9;i++) {
    const at=.31+i*.039
    const rib=mesh(bay,corrugation,rubber,[0,0,0])
    bend.getPointAt(at,rib.position)
    rib.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),bend.getTangentAt(at,tangent))
  }
  cyl(bay,.057,.072,[.144,.681,1.909],alloy,22).rotation.z=Math.PI/2.65
  cyl(bay,.053,.035,[.53,.653,1.828],zinc,22).rotation.x=Math.PI/2
  tube(bay,[[-.61,.53,2.08],[-.53,.57,1.95],[-.24,.59,1.97],[-.20,.63,1.84]],.033)
  tube(bay,[[.57,.64,1.28],[.39,.67,1.24],[.20,.69,1.26],[.03,.68,1.27]],.013)
  box(bay,[.219,.036,.169],[-.53,.592,1.38],zinc,.012)
  box(bay,[.197,.105,.155],[-.53,.659,1.38],reservoir,.029)
  box(bay,[.201,.015,.159],[-.53,.653,1.38],sealRubber,.007)
  tube(bay,[[-.53,.63,1.45],[-.54,.61,1.56],[-.36,.59,1.67]],.014)
  tube(bay,[[.603,.64,1.42],[.579,.61,1.54],[.556,.60,1.84]],.012,zinc)
  cyl(bay,.042,.03,[-.53,.735,1.38],dark,12)
  cyl(bay,.034,.032,[.61,.75,1.32],blue,12)
  for(const x of [-.58,.57]) cyl(bay,.014,.02,[x*.91,.724,2.038],clamp,6)

  const airBox = group('AirFilterHousing', bay, AIR)
  box(airBox,[.305,.043,.44],[0,-.064,0],dark)
  for (const x of [-.145,.145]) box(airBox,[.022,.09,.43],[x,-.038,0],shell)
  for (const z of [-.211,.211]) box(airBox,[.30,.09,.021],[0,-.038,z],shell)
  const lid = group('AirFilterLid', bay)
  box(lid,[.321,.041,.448],[0,0,0],shell)
  box(lid,[.265,.024,.335],[-.011,.024,.022],shell,.021)
  box(lid,[.278,.013,.401],[0,-.022,0],sealRubber,.007)
  for (const x of [-.145,.145]) box(airBox,[.028,.012,.431],[x,.005,0],sealRubber,.005)
  for (const z of [-.209,.209]) box(airBox,[.298,.012,.027],[0,.005,z],sealRubber,.005)
  for (const z of [-.125,.125]) {
    box(airBox,[.05,.036,.044],[-.154,-.035,z],zinc)
    cyl(airBox,.009,.009,[-.171,-.012,z],clamp,6)
  }
  for (let i=0;i<5;i++) box(lid,[.23-i*.019,.01,.019],[-.014,.039,-.094+i*.046],zinc,.005)
  const clips = [-.14,.14].map(z => {
    const clip = group('AirBoxLatch', airBox,[.157,-.021,z])
    box(clip,[.021,.045,.042],[.008,.013,0],clamp,.004)
    return clip
  })

  function panelFilter(name: string, mat: T.Material) {
    const g = group(name, vehicle)
    for (const x of [-.123,.123]) box(g,[.018,.046,.378],[x,0,0],dark,.004)
    for (const z of [-.181,.181]) box(g,[.247,.046,.017],[0,0,z],dark,.004)
    for (const x of [-.121,.121]) box(g,[.024,.009,.377],[x,.022,0],sealRubber,.004)
    for (const z of [-.181,.181]) box(g,[.247,.009,.023],[0,.022,z],sealRubber,.004)
    const vertices: number[] = []
    for(let i=0;i<42;i++) {
      const z=-.173+i*.346/42
      const next=-.173+(i+1)*.346/42
      const y=i%2 ? -.020 : .021
      const nextY=i%2 ? .021 : -.020
      vertices.push(-.115,y,z,.115,y,z,.115,nextY,next,-.115,y,z,.115,nextY,next,-.115,nextY,next)
    }
    const pleats = new T.BufferGeometry()
    pleats.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    pleats.computeVertexNormals()
    mesh(g,pleats,mat,[0,0,0])
    return g
  }
  clean.side = used.side = T.DoubleSide
  const airOld = panelFilter('AirFilterUsed',used)
  const airNew = panelFilter('AirFilterNew',clean)

  const oilHousing = group('OilFilterHousing',bay,OIL)
  const wall = [[.049,-.165],[.065,-.165],[.065,-.025],[.049,-.025],[.049,-.165]].map(([r,y]) => new T.Vector2(r,y))
  mesh(oilHousing,new T.LatheGeometry(wall,32),alloy,[0,0,0])
  cyl(oilHousing,.081,.026,[0,-.149,0],zinc,20)
  for (const x of [-.062,.062]) cyl(oilHousing,.011,.009,[x,-.133,.035],clamp,6)
  const bore = mesh(oilHousing,new T.RingGeometry(.049,.066,32),alloy,[0,-.025,0])
  bore.rotation.x=-Math.PI/2
  cyl(oilHousing,.045,.013,[0,-.157,0],dark)
  const cap = group('OilFilterCap',vehicle)
  cyl(cap,.067,.035,[0,0,0],dark,14)
  cyl(cap,.027,.022,[0,.023,0],alloy,6)
  const seal = mesh(cap,new T.TorusGeometry(.052,.005,8,26),rubber,[0,-.018,0])
  seal.rotation.x=Math.PI/2

  function cartridge(name: string, mat: T.Material) {
    const g = group(name,vehicle)
    for (const y of [-.061,.061]) cyl(g,.044,.013,[0,y,0],dark)
    const vertices: number[] = []
    for(let i=0;i<72;i++){
      const a=i*Math.PI/36, b=(i+1)*Math.PI/36
      const r=i%2?.034:.046, s=i%2?.046:.034
      const x=r*Math.cos(a), z=r*Math.sin(a), xx=s*Math.cos(b), zz=s*Math.sin(b)
      vertices.push(x,-.055,z,xx,-.055,zz,xx,.055,zz,x,-.055,z,xx,.055,zz,x,.055,z)
    }
    const pleats=new T.BufferGeometry()
    pleats.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    pleats.computeVertexNormals()
    mesh(g,pleats,mat,[0,0,0])
    cyl(g,.016,.125,[0,0,0],alloy)
    return g
  }
  const oilOld=cartridge('OilCartridgeUsed',used)
  const oilNew=cartridge('OilCartridgeNew',clean)
  const wrench=group('OilCapRatchet',vehicle)
  const socketWall = [[.028,-.026],[.036,-.026],[.037,.012],[.028,.012],[.028,-.026]]
  mesh(wrench,new T.LatheGeometry(socketWall.map(([r,y])=>new T.Vector2(r,y)),24),clamp,[0,0,0])
  cyl(wrench,.051,.022,[0,.026,0],alloy)
  box(wrench,[.218,.024,.027],[.132,.026,0],alloy)
  box(wrench,[.113,.035,.045],[.208,.026,0],yellow)
  const supply = group('MaintenanceTray',trolley)
  box(supply,[.267,.017,.305],[0,.681,-.066],alloy)
  box(supply,[.104,.020,.253],[.207,.681,-.104],shell,.009)
  for (const x of [-.12,.12]) box(supply,[.014,.037,.285],[x,.706,-.066],dark)
  for (const z of [-.20,.069]) box(supply,[.25,.037,.012],[0,.696,z],dark)
  // The existing trolley is shared. Only its service-specific payload is switched.
  const guides = group('HoodStruts',bay)
  const struts = [-.68,.68].map(x => ({
    anchor: new T.Vector3(x,.68,1.29),
    tip: new T.Vector3(Math.sign(x)*.52,-.148,.405),
    cylinder: cyl(guides,.013,1,[0,0,0],dark,12),
    shaft: cyl(guides,.007,1,[0,0,0],alloy,12),
  }))
  for (const strut of struts) {
    strut.cylinder.name='HoodStrutBody'
    strut.shaft.name='HoodStrutRod'
  }
  const up = new T.Vector3(0,1,0)
  const axis = new T.Vector3()
  const tip = new T.Vector3()
  const span = new T.Vector3()
  const direction = new T.Vector3()
  const spot = new T.PointLight('#e4efff', 1.45, 2.4, 2)
  spot.position.set(.49,1.25,2.05)
  vehicle.add(spot)
  const hotspot=mesh(vehicle,new T.BoxGeometry(1.28,.065,.88),new T.MeshBasicMaterial({visible:false}),[0,.887,1.63])
  hotspot.name='HoodInteraction'
  hotspot.castShadow=hotspot.receiveShadow=false

  function path(node: T.Object3D, start: Point, end: Point, loft: number, amount: number) {
    node.position.set(
      T.MathUtils.lerp(start[0],end[0],amount),
      T.MathUtils.lerp(start[1],end[1],amount)+Math.sin(amount*Math.PI)*loft,
      T.MathUtils.lerp(start[2],end[2],amount),
    )
  }

  function apply(u: number, highlight: number, close = 0, active = false, climate = false) {
    const opening = actionAmount(u,[.015,.15]) * (1 - actionAmount(close,[.28,1]))
    hinge.rotation.x = -.98 * opening
    hoodMat.emissive.setRGB(.15,.085,.015).multiplyScalar(highlight*(1-opening))
    bay.visible = opening > .022
    spot.intensity = opening * (.8 + 1.0 * actionAmount(u,[.49,.67]))
    spot.position.x = T.MathUtils.lerp(.53,-.41,actionAmount(u,[.49,.67]))
    liner.visible = opening > .005
    guides.visible = opening > .038
    axis.set(1,0,0)
    for(const strut of struts){
      tip.copy(strut.tip).applyAxisAngle(axis,hinge.rotation.x).add(hinge.position)
      span.copy(tip).sub(strut.anchor)
      direction.copy(span).normalize()
      strut.cylinder.position.copy(strut.anchor).addScaledVector(span,.28)
      strut.shaft.position.copy(strut.anchor).addScaledVector(span,.71)
      for(const [part,portion] of [[strut.cylinder,.58],[strut.shaft,.55]] as const){
        part.quaternion.setFromUnitVectors(up,direction)
        part.scale.y=span.length()*portion
      }
    }
    supply.visible=active
    const airDoor = actionAmount(u,[.205,.28]) - actionAmount(u,[.477,.54])
    const latches = actionAmount(u,[.169,.205]) - actionAmount(u,[.54,.575])
    for(const clip of clips) clip.rotation.z=-.99*latches
    path(lid,[AIR[0],.773,AIR[2]],[.91,1.018,1.43],.11,airDoor)
    lid.rotation.z=-1.23*airDoor
    const cartX=trolley.position.x
    const cartZ=trolley.position.z
    path(airOld,AIR,[cartX,.715,cartZ-.066],.47,actionAmount(u,[.283,.36]))
    path(airNew,[cartX,.698,cartZ+.157],AIR,.48,actionAmount(u,[.378,.47]))
    const capSeat: Point=[OIL[0],.706,OIL[2]]
    const capRest: Point=[cartX-.213,.694,cartZ-.137]
    const oilRemove = actionAmount(u,[.665,.744])
    const oilReplace = actionAmount(u,[.761,.839])
    const capLift = actionAmount(u,[.625,.661]) - actionAmount(u,[.84,.91])
    path(cap,capSeat,capRest,.42,capLift)
    cap.rotation.y=2.2*(actionAmount(u,[.58,.612])-actionAmount(u,[.929,.968]))
    const oilSeat: Point=[OIL[0],.594,OIL[2]]
    path(oilOld,oilSeat,[cartX+.204,.756,cartZ-.137],.48,oilRemove)
    path(oilNew,[cartX+.205,.744,cartZ+.15],oilSeat,.48,oilReplace)
    const wrenchRest: Point=[cartX-.155,.703,cartZ-.306]
    const wrenchWork: Point=[OIL[0],.759,OIL[2]]
    const engage=(actionAmount(u,[.535,.58])-actionAmount(u,[.61,.643]))
      +(actionAmount(u,[.907,.929])-actionAmount(u,[.969,.993]))
    path(wrench,wrenchRest,wrenchWork,.42,engage)
    wrench.rotation.y=cap.rotation.y*engage
    // The old parts stay in the tray through the closing shot. Nothing runs backwards.
    for(const obj of [airOld,airNew,oilOld,oilNew,lid,cap,wrench]) obj.visible=active && (opening>.005 || obj===wrench || obj===airNew || obj===oilNew) || climate && opening>.022 && (obj===lid || obj===cap || obj===airOld || obj===oilOld)
    if (!active) {
      airOld.position.set(...AIR)
      oilOld.position.set(...oilSeat)
    }
  }

  return { hotspot, apply }
}
