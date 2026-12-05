import * as T from 'three'
import { DOOR_PARTS } from '../doorParts'
import { box, caster, cylinder, finish, group, part, phase, surfaceX, vehicleGeometry, type OperationContext } from './geometry'

const HINGE = new T.Vector3(.797,.647,.862)
const WINDOW_CENTER = new T.Vector3(.710,1.125,.201)
const TRAY_CENTER = new T.Vector3(2.09,.811,-.25)
const REAR_PASS = [ .01, 1.252, .994 ] as const
const FRONT_PASS = [ .235, 1.209, .989 ] as const

function traceEdge(geometry: T.BufferGeometry) {
  const pos = geometry.getAttribute('position')
  const points = new Map<string,T.Vector3>()
  const edges = new Map<string,[string,string]>()
  const key=(i:number)=>{
    const v=new T.Vector3().fromBufferAttribute(pos,i)
    const id=v.toArray().map(x=>Math.round(x*100000)).join(',')
    points.set(id,v)
    return id
  }
  for(let i=0;i<pos.count;i+=3){
    const ids=[key(i),key(i+1),key(i+2)]
    for(let j=0;j<3;j++){
      const a=ids[j], b=ids[(j+1)%3]
      const k=[a,b].sort().join('/')
      if(edges.has(k))edges.delete(k)
      else if(a!==b)edges.set(k,[a,b])
    }
  }
  const start=edges.values().next().value?.[0]
  if(!start)throw Error('W212 window perimeter missing')
  const ordered=[points.get(start)!]
  let end=start
  for(let i=0;i<points.size;i++){
    const next=[...edges.entries()].find(([,edge])=>edge.includes(end))
    if(!next)break
    const [id,[a,b]]=next
    edges.delete(id)
    end=a===end?b:a
    if(end===start)break
    ordered.push(points.get(end)!)
  }
  return ordered
}

export default function tint({vehicle,source,root}:OperationContext) {
  const glazing=source.getObjectByName('W212_FrontGlazing')
  if(!(glazing instanceof T.Mesh))throw Error('W212 side glazing missing')
  const windowShape=vehicleGeometry(glazing,vehicle,Array.from({length:46},(_,i)=>i))
  const edge=traceEdge(windowShape)
  const originalIndex=glazing.geometry.index
  const count=originalIndex?.count??glazing.geometry.getAttribute('position').count
  const alternateIndex=new T.Uint16BufferAttribute(
    Array.from({length:count-138},(_,i)=>originalIndex?.getX(i+138)??i+138),1,
  )
  const door=group(root,'FrontLeftDoorHinge',HINGE.toArray())
  const panel=group(door,'FrontLeftDoor')
  panel.position.copy(HINGE).negate()
  const originals: T.Mesh[]=[]
  for(const name of DOOR_PARTS){
    const object=source.getObjectByName(name)
    if(!(object instanceof T.Mesh)||Array.isArray(object.material))continue
    const faces=(object.geometry.index?.count??object.geometry.getAttribute('position').count)/3
    const geo=vehicleGeometry(object,vehicle,Array.from({length:faces},(_,i)=>i))
    const partOfDoor=part(panel,geo,object.material.clone())
    partOfDoor.name=object.name
    originals.push(object)
  }
  if(!originals.some(object=>object.name==='W212_FrontDoorSkinLeft'))throw Error('W212 door skin missing')
  const rubber=finish('#222931',.04,.73), steel=finish('#788490',.63,.39)
  const glass=(glazing.material as T.MeshStandardMaterial).clone()
  glass.side=T.DoubleSide
  glass.forceSinglePass=true
  glass.depthWrite=false
  const pane=part(panel,windowShape,glass,[-.001,0,0])
  pane.name='FrontLeftDoorGlass'
  pane.renderOrder=2
  const wall: number[]=[]
  for(let i=0;i<edge.length;i++){
    const a=edge[i],b=edge[(i+1)%edge.length]
    const aInner=[a.x-.002,a.y,a.z],bInner=[b.x-.002,b.y,b.z]
    const aOuter=[a.x+.003,a.y,a.z],bOuter=[b.x+.003,b.y,b.z]
    wall.push(...aInner,...bInner,...aOuter,...bInner,...bOuter,...aOuter)
  }
  const edgeGeo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(wall,3))
  edgeGeo.computeVertexNormals()
  part(panel,edgeGeo,glass).name='LaminatedGlassEdge'
  const glassRim=new T.CatmullRomCurve3(edge,true,'centripetal')
  const gasket=part(panel,new T.TubeGeometry(glassRim,72,.009,7,true),rubber)
  gasket.name='FrontLeftGlassSeal'
  for(const y of [.426,.765]) {
    box(panel,[.068,.070,.094],steel,[.791,y,.833],.011)
    cylinder(panel,.017,.071,rubber,[.802,y,.861],12)
  }

  const tintMat=new T.MeshStandardMaterial({
    color:'#79978f',transparent:true,opacity:1,side:T.DoubleSide,depthWrite:false,
    roughness:.42,metalness:.12,vertexColors:true,forceSinglePass:true,
  })
  const filmGeo=windowShape.clone().translate(-WINDOW_CENTER.x,-WINDOW_CENTER.y,-WINDOW_CENTER.z)
  const rest=filmGeo.getAttribute('position').clone()
  const flex=(filmGeo.getAttribute('position') as T.BufferAttribute).setUsage(T.DynamicDrawUsage)
  const colors=new T.BufferAttribute(new Float32Array(rest.count*4),4).setUsage(T.DynamicDrawUsage)
  for(let i=0;i<rest.count;i++)colors.setXYZW(i,1,1,1,.47)
  filmGeo.setAttribute('color',colors)
  filmGeo.computeBoundingSphere()
  const film=part(root,filmGeo,tintMat)
  film.name='CutSideWindowFilm'
  film.renderOrder=3
  film.frustumCulled=false

  const tray=group(root,'WindowFilmWorkTray',[TRAY_CENTER.x,0,TRAY_CENTER.z])
  box(tray,[.44,.037,.88],steel,[0,.792,0],.012)
  const mat=finish('#44585b',.11,.65)
  box(tray,[.411,.012,.851],mat,[0,.813,0],.008)
  for(const x of [-.214,.214])box(tray,[.024,.047,.881],rubber,[x,.809,0],.007)
  for(const z of [-.431,.431])box(tray,[.438,.046,.021],rubber,[0,.809,z],.006)
  for(const x of [-.172,.172])for(const z of [-.338,.338]){
    box(tray,[.043,.704,.043],steel,[x,.405,z],.008)
    caster(tray,[x,0,z],steel,rubber)
  }
  box(tray,[.40,.031,.79],steel,[0,.221,0],.010)
  const spray=group(tray,'WetApplicationBottle',[.146,.827,-.308])
  cylinder(spray,.037,.111,finish('#749588'),[0,.058,0],16)
  cylinder(spray,.018,.032,rubber,[0,.120,0],14)
  box(spray,[.064,.024,.036],rubber,[.013,.140,0],.007)
  box(tray,[.094,.019,.105],finish('#b7a27c'),[-.148,.830,-.308],.008)

  const blade=group(root,'TintSqueegee')
  box(blade,[.032,.052,.133],finish('#2d6a71'),[-.019,.031,0],.010)
  box(blade,[.017,.012,.159],finish('#d6c398'),[.003,0,0],.003)
  box(blade,[.052,.031,.085],rubber,[-.043,.046,0],.008)
  const rearX=surfaceX(windowShape,t=>[T.MathUtils.lerp(REAR_PASS[1],REAR_PASS[2],t),REAR_PASS[0]],.73)
  const frontX=surfaceX(windowShape,t=>[T.MathUtils.lerp(FRONT_PASS[1],FRONT_PASS[2],t),FRONT_PASS[0]],.72)
  const installed=new T.Vector3(), local=new T.Vector3(), contact=new T.Vector3()
  const pose=new T.Quaternion(), flat=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-Math.PI/2)
  const squeegeeRest=TRAY_CENTER.clone().add(new T.Vector3(.135,.028,.297))
  const sheetRest=TRAY_CENTER.clone().add(new T.Vector3(-.015,.016,.015))
  let separated=false

  return (u:number,active:boolean)=>{
    root.visible=active
    const opening=active?phase(u,[0,.18]):0
    const split=opening>.002
    if(split!==separated){
      separated=split
      for(const original of originals)original.visible=!split
      glazing.geometry.setIndex(split?alternateIndex:originalIndex)
    }
    door.visible=split
    if(!active)return
    door.rotation.y=-1.04*opening
    const hingeToVehicle=(out:T.Vector3,point:T.Vector3)=>out.copy(point).sub(HINGE).applyQuaternion(door.quaternion).add(HINGE)
    const picked=phase(u,[.16,.46])
    const rear=phase(u,[.51,.65])
    const front=phase(u,[.71,.85])
    const attach=phase(u,[.39,.49])
    hingeToVehicle(installed,WINDOW_CENTER)
    film.position.copy(sheetRest).lerp(installed,picked)
    film.position.y+=.18*Math.sin(picked*Math.PI)
    film.quaternion.copy(flat).slerp(door.quaternion,phase(u,[.24,.46]))
    const rearY=T.MathUtils.lerp(REAR_PASS[1],REAR_PASS[2],rear)
    const frontY=T.MathUtils.lerp(FRONT_PASS[1],FRONT_PASS[2],front)
    const sealAt=(y:number,z:number)=>{
      const rearBand=1-phase(z,[.09,.18])
      const rearSeal=rearBand*phase(y-rearY,[-.022,.036])*phase(u,[.51,.535])
      const frontSeal=(1-rearBand)*phase(y-frontY,[-.012,.067])*phase(u,[.71,.735])
      return Math.max(rearSeal+frontSeal,phase(u,[.85,.91]))
    }
    const bendAt=(y:number,z:number)=>.004+.045*attach*(1-sealAt(y,z))*Math.sin(Math.min(1,Math.max(0,(1.31-y)/.38))*Math.PI/2)
    for(let i=0;i<rest.count;i++){
      const y=rest.getY(i)+WINDOW_CENTER.y
      const z=rest.getZ(i)+WINDOW_CENTER.z
      const x=rest.getX(i)*(.07+.93*phase(u,[.17,.35]))
      flex.setXYZ(i,x-bendAt(y,z),rest.getY(i),rest.getZ(i))
      const sealed=sealAt(y,z)
      colors.setXYZW(i,.72-.60*sealed,.84-.60*sealed,.79-.58*sealed,.25+.36*sealed)
    }
    flex.needsUpdate=true
    colors.needsUpdate=true
    const lane=phase(u,[.65,.71])
    const y=T.MathUtils.lerp(rearY,frontY,lane)
    const z=T.MathUtils.lerp(REAR_PASS[0],FRONT_PASS[0],lane)
    local.set(T.MathUtils.lerp(rearX(rear),frontX(front),lane)-bendAt(y,z)-.008-.041*Math.sin(Math.PI*lane),y,z)
    hingeToVehicle(contact,local)
    const work=phase(u,[.46,.51])*(1-phase(u,[.85,.97]))
    blade.position.copy(squeegeeRest).lerp(contact,work)
    blade.position.y+=.13*Math.sin(Math.PI*work)
    pose.copy(flat).slerp(door.quaternion,work)
    blade.quaternion.copy(pose)
  }
}
