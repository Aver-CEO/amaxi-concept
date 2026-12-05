import * as T from 'three'
import { box, caster, cylinder, finish, group, part, phase, travel, type OperationContext, type Point } from './geometry'

// Lower bumper hem stations sampled on the accepted W212, in vehicle coordinates.
// Offset from the model's centre, forward edge Z, underside height 14 mm behind it.
const HEM = [
  [0,2.452,.219], [.09,2.447,.219], [.18,2.435,.220], [.27,2.421,.221],
  [.36,2.408,.226], [.45,2.408,.211], [.52,2.401,.205], [.59,2.377,.207],
  [.65,2.351,.205], [.70,2.327,.206], [.74,2.302,.206], [.77,2.281,.207],
  [.79,2.261,.209], [.80,2.246,.212],
] as const
const MIDDLE = .05
const SEATED: Point = [0,.21,2.33]

function lipGeometry() {
  const span = new T.SplineCurve(HEM.map(([x,z]) => new T.Vector2(x,z)))
  const heights = new T.SplineCurve(HEM.map(([x,,y]) => new T.Vector2(x,y)))
  const positions: number[] = [], indices: number[] = []
  const sections = 72
  const profile = 10
  for (let section = 0; section <= sections; section++) {
    const u = 2 * section / sections - 1
    const {x,y:z} = span.getPoint(Math.abs(u))
    const {y} = heights.getPoint(Math.abs(u))
    const taper = 1 - .94 * T.MathUtils.smoothstep(x,.752,.805)
    const ring = [
      [-.065,-.022],[-.059,-.015],[-.017,-.0045],[.011,-.010],[.063,-.015],
      [.074,-.021],[.076,-.026],[.068,-.031],[.037,-.035],[-.061,-.031],
    ]
    for (const [depth,height] of ring) {
      positions.push(MIDDLE + Math.sign(u)*x, y + height*taper - SEATED[1], z + depth*taper - SEATED[2])
    }
    if (section === 0) continue
    for (let j = 0; j < profile; j++) {
      const a = (section - 1)*profile + j
      const b = (section - 1)*profile + (j + 1)%profile
      indices.push(a,b,a+profile,b,b+profile,a+profile)
    }
  }
  for (let j = 1; j < profile-1; j++) {
    const end = sections*profile
    indices.push(0,j+1,j,end,end+j,end+j+1)
  }
  const mesh = new T.BufferGeometry()
  mesh.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  mesh.setIndex(indices)
  mesh.computeVertexNormals()
  return mesh
}

export default function tuning({root}:OperationContext) {
  const graphite = finish('#20272e',.12,.51)
  const bracket = finish('#4a555c',.42,.49)
  const steel = finish('#aab6be',.72,.37)
  const rubber = finish('#23292e',.02,.82)
  const blue = finish('#365968',.28,.46)
  const yellow = finish('#c89642',.16,.5)

  const lip = group(root,'W212DemonstrationSplitter')
  part(lip,lipGeometry(),graphite)
  const fixtures = [-.54,.05,.64].map((x,index) => {
    const z = index === 1 ? 2.42 : 2.365
    const underside = index === 1 ? .216 : .202
    const mount = group(root,'BumperMountingPoint',[x,underside-.002,z])
    cylinder(mount,.020,.004,rubber,[0,0,0],16)
    cylinder(mount,.010,.004,steel,[0,-.002,0],12)
    cylinder(mount,.006,.004,rubber,[0,-.005,0],12)
    const bolt = group(lip,'CaptiveFastener',[x,underside-.034-SEATED[1],z-SEATED[2]])
    cylinder(bolt,.021,.004,bracket,[0,.0025,0],16)
    cylinder(bolt,.009,.024,steel,[0,-.004,0],12)
    cylinder(bolt,.013,.008,steel,[0,index === 2 ? -.017 : -.006,0],index === 2 ? 6 : 12)
    return {x,z,underside,bolt}
  })
  const fixing = fixtures[2]

  const trolley = group(root,'SplitterFittingTrolley')
  box(trolley,[1.70,.043,.53],blue,[.05,.102,-.02],.014)
  box(trolley,[1.65,.009,.47],rubber,[.05,.124,-.02],.004)
  for (const x of [-.67,.77]) for (const z of [-.195,.16]) caster(trolley,[x,0,z],bracket,rubber)
  for (const x of [-.53,.59]) {
    box(trolley,[.19,.033,.24],rubber,[x,.147,-.006],.012)
    box(trolley,[.18,.013,.067],rubber,[x,.157,-.111],.005)
  }
  for (const x of [-.70,.68]) {
    box(trolley,[.035,.115,.032],steel,[x,.166,.219],.008)
  }
  box(trolley,[1.42,.030,.031],steel,[-.01,.218,.219],.013)
  box(trolley,[.38,.034,.035],rubber,[-.01,.218,.219],.014)

  const driver = group(root,'RightAngleFastenerDriver')
  box(driver,[.072,.048,.079],blue,[0,-.052,.026],.014)
  box(driver,[.064,.055,.142],rubber,[0,-.054,.121],.018)
  box(driver,[.074,.057,.060],yellow,[0,-.052,.211],.009)
  box(driver,[.077,.014,.036],rubber,[0,-.072,.225],.006)
  box(driver,[.021,.008,.030],yellow,[0,-.028,.091],.004)
  const socket = group(driver,'Socket')
  cylinder(socket,.021,.018,bracket,[0,-.026,0],16)
  part(socket,new T.LatheGeometry([
    [.010,.002],[.015,.002],[.018,-.001],[.018,-.014],
    [.014,-.017],[.009,-.017],[.009,-.003],[.010,.002],
  ].map(([r,y])=>new T.Vector2(r,y)),16),steel)
  box(socket,[.004,.003,.008],bracket,[.012,.002,0],.001)

  const stock = new T.Vector3(), staged = new T.Vector3(), parked = new T.Vector3()
  const fit = new T.Vector3(...SEATED)
  const socketAt = new T.Vector3(fixing.x,fixing.underside-.044,fixing.z)
  return (u:number,active:boolean,_returnFrom?:number,camera=1) => {
    root.visible = active
    if (!active) return
    const arrival = phase(camera,[0,1])
    const retreat = phase(u,[.91,1])
    travel(trolley,[-.14,0,4.62],[-.14,0,3.19],arrival)
    trolley.position.x -= 2.05*retreat
    trolley.position.z -= .35*retreat
    stock.set(trolley.position.x,.207,trolley.position.z)
    staged.set(0,.117,2.46)
    const bring = phase(u,[.075,.36])
    const align = phase(u,[.36,.48])
    const seat = phase(u,[.48,.57])
    lip.position.copy(stock).lerp(staged,bring)
    lip.position.z -= .13*align
    lip.position.y += (fit.y-staged.y)*seat
    if (seat === 1) lip.position.copy(fit)

    const liftTool = phase(u,[.57,.67])
    const engage = phase(u,[.67,.72])
    const tighten = phase(u,[.72,.80])
    const clear = phase(u,[.80,.84])
    const stow = phase(u,[.83,.91])
    parked.set(trolley.position.x+.31,.205,trolley.position.z-.216)
    const working = socketAt.y - .048*(1-engage+clear) + .012*tighten
    driver.position.set(
      T.MathUtils.lerp(parked.x,fixing.x,liftTool*(1-stow)),
      T.MathUtils.lerp(parked.y,working,liftTool*(1-stow)),
      T.MathUtils.lerp(parked.z,fixing.z,liftTool*(1-stow)),
    )
    driver.rotation.y = T.MathUtils.lerp(Math.PI/2,-.32,liftTool*(1-stow))
    socket.rotation.y = 4*Math.PI*tighten
    fixing.bolt.position.y = fixing.underside-.034-SEATED[1] + .012*tighten
    fixing.bolt.rotation.y = 4*Math.PI*tighten
  }
}
