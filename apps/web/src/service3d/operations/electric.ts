import * as T from 'three'
import { createMeterLead } from './meterLead'
import { box, caster, cylinder, finish, group, hose, part, phase, tube, type OperationContext, type Point } from './geometry'

function meterDisplay() {
  const canvas=document.createElement('canvas')
  canvas.width=256
  canvas.height=112
  const ctx=canvas.getContext('2d')!
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  const paint=(recorded:boolean)=>{
    ctx.fillStyle='#aad8b3'
    ctx.fillRect(0,0,256,112)
    ctx.fillStyle='#172f29'
    ctx.font='700 21px monospace'
    ctx.fillText('DC VOLTAGE',12,26)
    ctx.font='700 61px monospace'
    ctx.fillText(recorded?'12.4':'-.-',10,90)
    ctx.font='700 32px monospace'
    ctx.fillText('V',208,90)
    texture.needsUpdate=true
  }
  paint(false)
  return {texture,paint}
}

const point=(v:T.Vector3):Point=>[v.x,v.y,v.z]

export default function electric({root,openHood}:OperationContext) {
  const casePlastic=finish('#313a43',.18,.62)
  const rubber=finish('#20262b',0,.81)
  const alloy=finish('#b8c1c6',.74,.32)
  const brass=finish('#c6a772',.74,.37)
  const asphalt=finish('#3b4652',.16,.62)
  const red=finish('#c84b39',.20,.44)
  const black=finish('#424b56',.06,.65)
  const label=finish('#dedbd1',.14,.46)

  const housing=group(root,'HeadlampRearHousing',[.678,.705,1.928])
  box(housing,[.168,.111,.153],casePlastic,[0,0,-.055],.026)
  const lid=cylinder(housing,.059,.018,rubber,[0,.043,-.066],22)
  lid.rotation.x=-.24
  for(let i=0;i<5;i++)box(housing,[.131,.009,.014],asphalt,[.006,.050,-.116+i*.024],.003)
  for(const x of [-.061,.061]){
    box(housing,[.038,.023,.050],casePlastic,[x,.039,-.125],.004)
    cylinder(housing,.007,.012,alloy,[x,.055,-.126],6)
  }

  const station=group(root,'MeterStand')
  const deck=group(station,'MeterTray',[0,.894,0])
  box(station,[.34,.036,.30],asphalt,[0,.102,0],.013)
  for(const x of [-.12,.12])for(const z of [-.102,.102])caster(station,[x,0,z],alloy,rubber)
  box(station,[.065,.758,.082],casePlastic,[0,.48,0],.012)
  box(station,[.047,.310,.056],alloy,[0,.714,0],.006)
  box(deck,[.366,.027,.26],alloy,[0,0,0],.011)
  box(deck,[.338,.014,.232],finish('#53616b',.08,.77),[0,.018,0],.006)
  for(const x of [-.174,.174])box(deck,[.017,.028,.263],asphalt,[x,.023,0],.005)

  for(const z of [-.122,.122])box(deck,[.337,.025,.016],asphalt,[0,.024,z],.004)

  const meter=group(deck,'DigitalMultimeter',[.065,.158,-.027])
  meter.rotation.x=-.12
  box(meter,[.179,.265,.073],rubber,[0,0,0],.023)
  box(meter,[.157,.226,.022],red,[0,.006,.039],.012)
  box(meter,[.137,.080,.014],casePlastic,[0,.071,.053],.006)
  const {texture,paint}=meterDisplay()
  const display=part(meter,new T.PlaneGeometry(.123,.056),new T.MeshBasicMaterial({map:texture}),[0,.071,.061])
  display.castShadow=display.receiveShadow=false
  cylinder(meter,.029,.013,rubber,[0,-.016,.057]).rotation.x=Math.PI/2
  box(meter,[.009,.028,.010],label,[0,-.014,.067],.002).rotation.z=-.61
  for(const x of [-.045,.045])box(meter,[.017,.013,.012],casePlastic,[x,.014,.059],.002)

  const socket=group(root,'HeadlampSupplySocket',[.697,.787,1.864])
  const axis=new T.Vector3(.32,.32,-.892).normalize()
  socket.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),axis)
  box(socket,[.074,.048,.048],casePlastic,[0,0,-.012],.006)
  box(socket,[.061,.035,.013],rubber,[0,0,.018],.003)
  for(const x of [-.017,.017])box(socket,[.006,.009,.017],brass,[x,0,.025],.001)
  const plug=group(socket,'VehicleHarnessPlug')
  box(plug,[.067,.044,.055],asphalt,[0,0,.050],.006)
  box(plug,[.066,.046,.017],rubber,[0,0,.042],.004)
  cylinder(plug,.018,.025,rubber,[0,0,.085],12).rotation.x=Math.PI/2
  const latch=group(plug,'FlexibleConnectorLatch',[0,.020,.072])
  box(latch,[.034,.008,.047],finish('#d99749'),[0,0,-.019],.003)
  box(latch,[.030,.011,.012],asphalt,[0,-.007,-.035],.002)
  const plugCable=hose(root,.010,rubber)
  const strainRelief=group(root,'HarnessClip',[.624,.683,1.696])
  box(strainRelief,[.036,.023,.040],rubber,[0,0,0],.004)
  tube(root,[[.624,.679,1.707],[.581,.644,1.662],[.530,.617,1.605]],.011,rubber)

  // Two recessed test sockets in a temporary adapter on the supply-side plug.
  const adapter=group(plug,'SupplySideVoltageAdapter')
  box(adapter,[.077,.052,.036],casePlastic,[0,0,-.001],.007)
  box(adapter,[.061,.024,.046],label,[0,.024,-.009],.005)
  for(const [i,x] of [-.019,.019].entries()){
    const polar=i===0?black:red
    cylinder(adapter,.010,.013,polar,[x,.034,-.012],14)
    cylinder(adapter,.005,.010,rubber,[x,.041,-.012],12)
  }

  const probes=[black,red].map((color,i)=>{
    const jackX=i===0?-.047:.047
    const port=group(meter,'MeterInputJack',[jackX,-.092,.062])
    cylinder(port,.013,.013,color).rotation.x=Math.PI/2
    cylinder(port,.006,.012,rubber,[0,0,.006],12).rotation.x=Math.PI/2
    const probe=group(root,'VoltageProbe')
    cylinder(probe,.010,.103,color,[0,0,.066],14).rotation.x=Math.PI/2
    cylinder(probe,.014,.019,rubber,[0,0,.021],14).rotation.x=Math.PI/2
    cylinder(probe,.0034,.037,alloy,[0,0,-.014],12).rotation.x=Math.PI/2
    cylinder(probe,.007,.026,rubber,[0,0,.126],12).rotation.x=Math.PI/2
    const wire=createMeterLead(root,deck,color,i)
    return {probe,port,wire,slot:i===0?-.019:.019}
  })
  const lit=finish('#ddf2ff',.18,.24)
  lit.emissive.set('#b9e6ff')
  const light=cylinder(root,.023,.008,lit,[.723,.648,2.066],20)
  light.rotation.x=Math.PI/2
  light.castShadow=false
  const bodyPos=new T.Vector3(), cableEnd=new T.Vector3(), dock=new T.Vector3(), work=new T.Vector3()
  const local=new T.Vector3(), cableStart=new T.Vector3(), world=new T.Vector3()
  const jackDirection=new T.Vector3(), gripDirection=new T.Vector3()
  const orient=new T.Quaternion(), rootRotation=new T.Quaternion()
  const laid=new T.Quaternion().setFromEuler(new T.Euler(0,1.54,0))
  const intoAdapter=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2)
  let reading=false

  return (u:number,active:boolean,_returnFrom?:number,cam=1)=>{
    root.visible=active
    if(!active)return
    const opening=phase(cam,[.04,.98])
    openHood(opening)
    const roll=phase(cam,[0,1])
    station.position.set(1.44+.77*(1-roll),0,1.63+.13*(1-roll))
    station.rotation.y=.82
    const release=phase(u,[.035,.12])*(1-phase(u,[.80,.87]))
    latch.rotation.x=-.44*release
    const separated=phase(u,[.105,.28])*(1-phase(u,[.75,.86]))
    plug.position.z=.116*separated
    const installed=phase(u,[.25,.39])*(1-phase(u,[.65,.76]))
    adapter.visible=installed>.02
    adapter.position.z=-.105*(1-installed)
    const touch=phase(u,[.39,.51])*(1-phase(u,[.64,.72]))
    root.updateWorldMatrix(true,false)
    plug.localToWorld(cableEnd.set(0,0,.099))
    root.worldToLocal(cableEnd)
    plugCable([.624,.681,1.701],point(cableEnd),.035)
    socket.getWorldQuaternion(orient)
    root.getWorldQuaternion(rootRotation)
    orient.premultiply(rootRotation.invert()).multiply(intoAdapter)
    for(const {probe,port,wire,slot} of probes){
      deck.localToWorld(dock.set(-.117,.043,slot<0?-.088:-.023))
      root.worldToLocal(dock)
      adapter.localToWorld(work.set(slot,.074,-.012))
      root.worldToLocal(work)
      bodyPos.copy(dock).lerp(work,touch)
      bodyPos.y+=.15*Math.sin(Math.PI*touch)
      probe.position.copy(bodyPos)
      probe.quaternion.copy(laid).slerp(orient,touch)
      port.localToWorld(cableStart.set(0,0,.012))
      root.worldToLocal(cableStart)
      port.localToWorld(jackDirection.set(0,0,.041))
      root.worldToLocal(jackDirection).sub(cableStart).normalize()
      local.set(0,0,.139).applyQuaternion(probe.quaternion)
      world.copy(probe.position).add(local)
      gripDirection.set(0,0,1).applyQuaternion(probe.quaternion)
      wire(cableStart,jackDirection,world,gripDirection,touch)
    }
    const measured=u>=.51
    if(measured!==reading){reading=measured;paint(measured)}
    const pulse=phase(u,[.885,.914])*(1-phase(u,[.944,.997]))
    light.visible=u>.885
    lit.emissiveIntensity=.8+2.7*pulse
  }
}
