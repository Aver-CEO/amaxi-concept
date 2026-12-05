import { useEffect, useMemo } from 'react'
import { BoxGeometry, CanvasTexture, CylinderGeometry, ExtrudeGeometry, LatheGeometry, MeshBasicMaterial, MeshStandardMaterial, Path, Shape, SRGBColorSpace, TorusGeometry, Vector2 } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

type XYZ = [number, number, number]

const polygon = (points: number[][]) => {
  const shape = new Shape(points.map(([x,y]) => new Vector2(x,y)))
  shape.closePath()
  return shape
}
const letterA = () => {
  const shape = polygon([[0,0],[.105,.305],[.195,.305],[.30,0],[.226,0],[.203,.068],[.097,.068],[.074,0]])
  const aperture = new Path([new Vector2(.117,.126),new Vector2(.181,.126),new Vector2(.149,.235)])
  aperture.closePath()
  shape.holes.push(aperture)
  return shape
}
const spokes = Array.from({length:5}, (_,i)=>i*Math.PI*2/5)
const vents = Array.from({length:15}, (_,i)=>i*Math.PI*2/15)

function makeHalo() {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 64
  const ctx = canvas.getContext('2d')!
  ctx.translate(64,32)
  ctx.scale(1,.5)
  const glow = ctx.createRadialGradient(0,0,6,0,0,63)
  glow.addColorStop(0,'rgba(255,207,128,.41)')
  glow.addColorStop(.6,'rgba(255,184,78,.22)')
  glow.addColorStop(1,'rgba(255,185,83,0)')
  ctx.fillStyle = glow
  ctx.fillRect(-64,-64,128,128)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

export function HandoverEquipment() {
  const r = useMemo(() => {
    const letters = [
      letterA(), polygon([[0,0],[0,.305],[.075,.305],[.166,.154],[.258,.305],[.332,.305],[.332,0],[.263,0],[.263,.199],[.167,.063],[.069,.199],[.069,0]]),
      letterA(), polygon([[0,0],[.11,.158],[.005,.305],[.084,.305],[.153,.209],[.221,.305],[.300,.305],[.193,.158],[.306,0],[.226,0],[.153,.102],[.080,0]]),
      polygon([[0,0],[0,.305],[.071,.305],[.071,0]]),
    ].map(shape=>new ExtrudeGeometry(shape,{depth:.035,bevelThickness:.007,bevelSize:.006,bevelSegments:1}))
    const tyre = new LatheGeometry([
      [.41,-.19],[.52,-.189],[.592,-.153],[.632,-.103],[.639,.095],
      [.621,.135],[.584,.176],[.507,.185],[.41,.172],[.404,.15],[.405,-.17],[.41,-.19],
    ].map(([x,y])=>new Vector2(x,y)),48)
    const rim = new LatheGeometry([
      [.382,-.19],[.453,-.19],[.453,.139],[.473,.153],[.473,.176],
      [.448,.181],[.421,.158],[.397,.117],[.39,-.178],[.382,-.19],
    ].map(([x,y])=>new Vector2(x,y)),48)
    const ring = new TorusGeometry(.331,.004,5,48)
    const halo = makeHalo()
    return {
      letters, tyre, rim, ring, halo,
      unit: new BoxGeometry(), round: new RoundedBoxGeometry(1,1,1,1,.055), axle: new CylinderGeometry(.5,.5,1,24),
      graphite: new MeshStandardMaterial({color:'#30383c',metalness:.42,roughness:.55}),
      door: new MeshStandardMaterial({color:'#41494b',metalness:.38,roughness:.56}),
      dark: new MeshStandardMaterial({color:'#202729',metalness:.24,roughness:.72}),
      steel: new MeshStandardMaterial({color:'#9fa7a7',metalness:.73,roughness:.39}),
      rotor: new MeshStandardMaterial({color:'#81878b',metalness:.82,roughness:.45}),
      rubber: new MeshStandardMaterial({color:'#25272a',roughness:.91}),
      caliper: new MeshStandardMaterial({color:'#79603b',metalness:.54,roughness:.48}),
      face: new MeshStandardMaterial({color:'#e5e0d6',emissive:'#d5b48f',emissiveIntensity:.34,metalness:.22,roughness:.37}),
      badge: new MeshBasicMaterial({color:'#d8ad34',toneMapped:false}),
      light: new MeshBasicMaterial({map:halo,transparent:true,depthWrite:false,toneMapped:false}),
    }
  }, [])
  useEffect(()=>()=>{ r.letters.forEach(g=>g.dispose()); Object.values(r).forEach(item=>{ if(!Array.isArray(item))item.dispose() }) },[r])
  const box = (position:XYZ, scale:XYZ, material:MeshStandardMaterial|MeshBasicMaterial, smooth = true) =>
    <mesh position={position} scale={scale} geometry={smooth?r.round:r.unit} material={material} castShadow={smooth} receiveShadow />
  const disc = (z:number, width:number, diameter:number, material:MeshStandardMaterial) =>
    <mesh position={[0,0,z]} rotation={[Math.PI/2,0,0]} scale={[diameter,width,diameter]} geometry={r.axle} material={material} />
  return <group name="BMW_handover_equipment" dispose={null}>
    <group name="Graphite_handover_cabinet" position={[4.06,-.056,-13.12]}>
      {box([0,1.725,0],[1.70,3.26,.66],r.graphite)}
      {box([0,.115,-.01],[1.61,.22,.58],r.dark)}
      {[-.415,.415].map(x=><group key={x}>
        {box([x,1.709,.344],[.80,3.10,.055],r.door)}
        {box([x*.42,2.28,.397],[.055,.41,.051],r.steel)}
        {[-.14,.14].map(y=><mesh key={y} geometry={r.unit} material={r.dark} position={[x*.42,2.28+y,.371]} scale={[.055,.052,.062]} />)}
        {[.46,.52,2.94,3.00].map(y=><mesh key={y} geometry={r.unit} material={r.dark} position={[x,y,.374]} scale={[.48,.015,.013]} />)}
      </group>)}
    </group>
    <group name="Wheel_and_brake_display" position={[7.13,-.056,-5.8]} rotation={[0,-.37,0]}>
      {box([0,.065,0],[1.42,.13,.63],r.dark)}
      {box([0,.62,-.15],[.23,1.09,.26],r.graphite)}
      {box([0,1.05,-.11],[.52,.13,.29],r.graphite)}
      {box([0,.20,.295],[.62,.055,.026],r.steel)}
      <group position={[0,1.12,.12]}>
        <mesh rotation={[Math.PI/2,0,0]} geometry={r.tyre} material={r.rubber} castShadow />
        <mesh rotation={[Math.PI/2,0,0]} geometry={r.rim} material={r.steel} />
        {disc(.023,.06,.682,r.rotor)}
        {[-.009,.051].map(z=><mesh key={z} position={[0,0,z]} geometry={r.ring} material={r.dark} />)}
        {vents.map(angle=><mesh key={angle} position={[.288*Math.sin(angle),.288*Math.cos(angle),.054]} rotation={[0,0,-angle]} scale={[.030,.009,.003]} geometry={r.unit} material={r.dark} />)}
        <group rotation={[0,0,-.97]}>{box([0,.319,.079],[.232,.126,.075],r.caliper)}</group>
        {disc(.127,.112,.238,r.dark)}
        {disc(.192,.04,.165,r.steel)}
        {spokes.map(angle=><group key={angle} rotation={[0,0,angle]}>
          <mesh position={[.025,.252,.146]} rotation={[0,0,-.18]} geometry={r.round} scale={[.065,.338,.043]} material={r.steel} />
          <mesh position={[-.04,.254,.132]} rotation={[0,0,.235]} geometry={r.round} scale={[.040,.312,.033]} material={r.steel} />
          <mesh position={[0,.086,.215]} rotation={[Math.PI/2,0,0]} geometry={r.axle} scale={[.019,.017,.019]} material={r.dark} />
        </group>)}
      </group>
    </group>
    <group name="AMAXI_dimensional_sign" position={[.45,5.125,-13.03]}>
      {box([0,0,0],[2.48,.75,.09],r.dark)}
      <mesh position={[0,0,.047]} geometry={r.unit} scale={[2.41,.73,.001]} material={r.light} />
      {box([-.91,0,.072],[.38,.38,.06],r.badge)}
      {r.letters.map((geometry,i)=><mesh key={i} position={[[-.61,-.27,.107,.455,.805][i],-.152,.085]} geometry={geometry} material={r.face} castShadow />)}
      <mesh position={[-1.01,-.105,.115]} scale={[.67,.67,.6]} geometry={r.letters[0]} material={r.dark} />
    </group>
  </group>
}
