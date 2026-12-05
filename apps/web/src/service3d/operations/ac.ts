import * as T from 'three'
import { box, cylinder, finish, group, part, phase, tube, type OperationContext, type Point } from './geometry'

const TRAVEL = 1.05
const WHEEL_RADIUS = .044
const PARK_X = 1.54
const PARK_Z = 1.62
const SIDES = 8
const SECTIONS = 38

function createDisplay() {
  const canvas = document.createElement('canvas')
  canvas.width = 320
  canvas.height = 150
  const ctx = canvas.getContext('2d')!
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  const draw = (measuring: boolean) => {
    ctx.fillStyle = '#143a37'
    ctx.fillRect(0,0,320,150)
    ctx.fillStyle = '#d0f6dc'
    ctx.font = '700 22px monospace'
    ctx.fillText(measuring ? 'PRESSURE CHECK' : 'CONNECT LP + HP',17,31)
    ctx.fillStyle = '#4aa991'
    ctx.fillRect(17,42,286,2)
    ctx.fillStyle = '#c4ead1'
    ctx.font = '700 31px monospace'
    ctx.fillText(measuring ? 'LP  2.4 bar' : 'LP   --',17,78)
    ctx.fillText(measuring ? 'HP 11.6 bar' : 'HP   --',17,113)
    ctx.font = '16px monospace'
    ctx.fillText('DEMO',246,137)
    texture.needsUpdate = true
  }
  draw(false)
  return {texture,draw}
}

function serviceHose(parent: T.Group, material: T.Material) {
  const geometry = new T.BufferGeometry()
  const positions = new T.BufferAttribute(new Float32Array((SECTIONS+1)*SIDES*3),3).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position',positions)
  const indices:number[]=[]
  for(let i=0;i<SECTIONS;i++)for(let j=0;j<SIDES;j++){
    const a=i*SIDES+j,b=i*SIDES+(j+1)%SIDES
    indices.push(a,b,a+SIDES,b,b+SIDES,a+SIDES)
  }
  geometry.setIndex(indices)
  const mesh = part(parent,geometry,material)
  mesh.frustumCulled=false
  const points = Array.from({length:8},()=>new T.Vector3())
  const curve = new T.CatmullRomCurve3(points,false,'centripetal')
  const center = new T.Vector3(), tangent = new T.Vector3(), normal = new T.Vector3(), binormal = new T.Vector3()
  const up = new T.Vector3(0,1,0), fallback = new T.Vector3(1,0,0)
  return {
    points,
    update(){
      for(let i=0;i<=SECTIONS;i++){
        curve.getPoint(i/SECTIONS,center)
        curve.getTangent(i/SECTIONS,tangent)
        normal.crossVectors(tangent,Math.abs(tangent.y)>.96?fallback:up).normalize()
        binormal.crossVectors(tangent,normal)
        for(let j=0;j<SIDES;j++){
          const angle=j/SIDES*2*Math.PI
          const a=.010*Math.cos(angle), b=.010*Math.sin(angle)
          positions.setXYZ(i*SIDES+j,center.x+normal.x*a+binormal.x*b,center.y+normal.y*a+binormal.y*b,center.z+normal.z*a+binormal.z*b)
        }
      }
      positions.needsUpdate=true
      geometry.computeVertexNormals()
    },
  }
}

export default function climate({root,openHood}:OperationContext) {
  const graphite=finish('#293741',.34,.47), side=finish('#607988',.40,.48)
  const rubber=finish('#20252a',.06,.82), metal=finish('#adb9be',.67,.33)
  const black=finish('#161d23',.09,.67), nickel=finish('#c6c9bc',.72,.36)
  const machine=group(root,'RefrigerantServiceStation')
  box(machine,[.481,.077,.376],black,[0,.125,0],.018)
  box(machine,[.456,.541,.329],graphite,[0,.411,0],.029)
  box(machine,[.422,.160,.328],side,[0,.695,0],.024)
  for(const x of [-.218,.218])box(machine,[.037,.546,.294],side,[x,.415,-.012],.012)
  box(machine,[.332,.326,.030],black,[0,.387,.171],.012)
  for(let y=.258;y<.525;y+=.039)box(machine,[.273,.011,.017],side,[0,y,.189],.003)
  for(const x of [-.166,.166])for(const y of [.255,.518])cylinder(machine,.006,.013,metal,[x,y,.191],8).rotation.x=Math.PI/2
  tube(machine,[[-.169,.734,-.15],[-.183,.823,-.15],[.183,.823,-.15],[.169,.734,-.15]],.012,metal)
  box(machine,[.209,.025,.033],rubber,[0,.827,-.15],.010)

  const control=group(machine,'PressureStationControlPanel',[0,.716,.174])
  control.rotation.x=-.32
  box(control,[.360,.130,.029],black,[0,0,0],.010)
  box(control,[.261,.108,.014],side,[-.027,0,.019],.006)
  const {texture,draw}=createDisplay()
  const display=part(control,new T.PlaneGeometry(.241,.094),new T.MeshBasicMaterial({map:texture}),[-.027,0,.028])
  display.castShadow=display.receiveShadow=false
  for(const y of [-.035,0,.035])box(control,[.025,.019,.013],metal,[.130,y,.024],.004)

  const wheels:T.Group[]=[]
  for(const x of [-.173,.173])for(const z of [-.116,.116]){
    const bracket=group(machine,'WheelBracket',[x,0,z])
    box(bracket,[.054,.023,.058],metal,[0,.086,0],.004)
    for(const wall of [-.026,.026])box(bracket,[.045,.049,.008],side,[0,.060,wall],.004)
    const wheel=group(bracket,'StationWheel',[0,WHEEL_RADIUS,0])
    cylinder(wheel,WHEEL_RADIUS,.035,rubber,[0,0,0],22).rotation.x=Math.PI/2
    for(const face of [-.020,.020]){
      cylinder(wheel,.024,.006,side,[0,0,face],16).rotation.x=Math.PI/2
      box(wheel,[.031,.007,.004],metal,[0,0,face*1.2],.002)
    }
    wheels.push(wheel)
  }

  const ports=group(root,'DemonstrationHighLowServicePorts')
  const specs=[
    { name:'LP', at:[.628,.784,1.47], z:-.103, color:'#397fc4', window:[.035,.45] },
    { name:'HP', at:[.636,.744,1.966], z:.074, color:'#c7513e', window:[.47,.90] },
  ] satisfies {name:string; at:Point; z:number; color:string; window:[number,number]}[]
  const links=specs.map(({name,at,z,color,window})=>{
    const paint=finish(color,.25,.45)
    const fittingZ=z-.011
    cylinder(machine,.019,.038,metal,[-.247,.438,fittingZ],12).rotation.z=Math.PI/2
    cylinder(machine,.015,.026,paint,[-.271,.438,fittingZ],14).rotation.z=Math.PI/2
    box(machine,[.041,.043,.079],rubber,[-.240,.584,z],.009)
    for(const lip of [-.030,.030])box(machine,[.043,.021,.012],side,[-.259,.610,z+lip],.004)
    box(machine,[.036,.017,.047],black,[-.265,.294,z],.005)

    const foot=group(ports,name+'ServicePort',at)
    tube(foot,[[-.145,-.106,-.071],[-.079,-.081,-.014],[-.029,-.066,0],[0,-.028,0]],name==='LP'?.015:.011,metal)
    cylinder(foot,.026,.025,nickel,[0,-.036,0],6)
    cylinder(foot,.019,.048,metal,[0,-.020,0],18)
    cylinder(foot,.023,.009,paint,[0,-.012,0],18)
    cylinder(foot,.017,.011,nickel,[0,.006,0],18)
    for(const x of [-.034,.034])box(foot,[.023,.014,.030],side,[x,-.043,0],.004)

    const head=group(root,name+'QuickCoupler')
    cylinder(head,.025,.048,metal,[0,.025,0],20)
    cylinder(head,.020,.034,black,[0,.055,0],16)
    const sleeve=group(head,'SlidingLockingSleeve',[0,.018,0])
    cylinder(sleeve,.030,.026,paint,[0,0,0],22)
    for(let i=0;i<12;i++){
      const angle=i/12*Math.PI*2
      box(sleeve,[.004,.018,.005],paint,[.029*Math.cos(angle),0,.029*Math.sin(angle)],.001).rotation.y=-angle
    }
    cylinder(sleeve,.031,.004,nickel,[0,-.013,0],20)
    cylinder(head,.013,.025,metal,[0,.074,0],12)
    cylinder(head,.011,.019,rubber,[0,.091,0],16)
    return {at,z,fittingZ,window,head,sleeve,hose:serviceHose(root,paint)}
  })
  const start = new T.Vector3(), poised = new T.Vector3(), landed = new T.Vector3(), parkedPoint = new T.Vector3(), raisedPoint = new T.Vector3()
  let checking=false

  return (u:number,active:boolean,_returnFrom?:number,cam=1)=>{
    root.visible=active
    if(!active)return
    const rolling=phase(cam,[0,1])
    machine.position.set(PARK_X+TRAVEL*(1-rolling),0,PARK_Z)
    for(const wheel of wheels)wheel.rotation.z=TRAVEL*rolling/WHEEL_RADIUS
    const opening=phase(cam,[.03,1])
    openHood(opening)
    ports.visible=opening>.18

    for(const {at,z,fittingZ,window,head,sleeve,hose} of links){
      const progress=(u-window[0])/(window[1]-window[0])
      const release=phase(progress,[0,.19])
      const transfer=phase(progress,[.15,.71])
      const seating=phase(progress,[.71,.90])
      const locked=phase(progress,[.90,1])
      start.set(machine.position.x-.254-.102*release,.612+.073*release,PARK_Z+z)
      poised.set(at[0],at[1]+.129,at[2])
      landed.set(at[0],at[1]+.003,at[2])
      head.position.copy(start).lerp(poised,transfer).lerp(landed,seating)
      head.position.y+=.18*Math.sin(Math.PI*transfer)*(1-seating)
      sleeve.position.y=.017+.024*phase(progress,[.65,.78])*(1-locked)

      const slack=phase(progress,[.08,.73])
      const lift=phase(progress,[.10,.65])
      const x=machine.position.x
      const {points}=hose
      points[0].set(x-.284,.438,PARK_Z+fittingZ)
      points[1].set(x-.326,.431,PARK_Z+fittingZ)
      points[2].set(x-.330,.278,PARK_Z+z)
      points[3].set(x-.343,.242,PARK_Z+z+.022)
      for(let i=4;i<=6;i++){
        parkedPoint.set(x-.298,.27+(i-4)*.224,PARK_Z+z+.045*(6-i)/2)
        const along=(i-3)/4
        raisedPoint.set(T.MathUtils.lerp(x-.343,head.position.x,along),T.MathUtils.lerp(.48,head.position.y+.14,along),T.MathUtils.lerp(PARK_Z+z,head.position.z,along))
        // Lift the free length over the wing before it sweeps toward the port.
        raisedPoint.y=Math.max(raisedPoint.y,.78+along*.26)
        points[i].copy(parkedPoint).lerp(raisedPoint,slack)
        points[i].y=T.MathUtils.lerp(parkedPoint.y,raisedPoint.y,lift)
      }
      points[6].y=Math.max(points[6].y,head.position.y+.13)
      points[7].copy(head.position).addScaledVector(T.Object3D.DEFAULT_UP,.099)
      hose.update()
    }
    const ready=u>=.90
    if(ready!==checking){checking=ready;draw(ready)}
  }
}
