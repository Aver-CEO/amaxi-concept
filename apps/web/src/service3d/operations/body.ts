import * as T from 'three'
import { FENDER_FACES } from './fenderData'
import { box, caster, cylinder, finish, group, part, phase, tube, vehicleGeometry, type OperationContext } from './geometry'

const STROKES = [
  [.756,1.553,.752,1.267],
  [.713,1.267,.718,1.553],
] as const

function repairMaterial(original: T.MeshStandardMaterial) {
  const material=original.clone()
  const progress={value:new T.Vector2()}
  material.customProgramCacheKey=()=> 'w212-local-abrasion'
  material.onBeforeCompile=shader=>{
    shader.uniforms.repairProgress=progress
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vRepairPosition;')
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>','vRepairPosition = (modelMatrix * vec4(transformed,1.0)).xyz;\n#include <project_vertex>')
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`
      #include <common>
      varying vec3 vRepairPosition;
      uniform vec2 repairProgress;
      float repairDistance(vec2 p,vec2 a,vec2 b){
        vec2 v=b-a;
        return length(p-a-v*clamp(dot(p-a,v)/max(dot(v,v),.000001),0.,1.));
      }
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      vec2 surface=vRepairPosition.yz;
      float first=(1.-smoothstep(.034,.052,repairDistance(surface,vec2(.756,1.553),mix(vec2(.756,1.553),vec2(.752,1.267),repairProgress.x))))*smoothstep(0.,.034,repairProgress.x);
      float second=(1.-smoothstep(.034,.052,repairDistance(surface,vec2(.713,1.267),mix(vec2(.713,1.267),vec2(.718,1.553),repairProgress.y))))*smoothstep(0.,.034,repairProgress.y);
      float sideMask=smoothstep(.72,.77,vRepairPosition.x);
      float matte=max(first,second)*sideMask;
      float scarA=1.-smoothstep(.0022,.0063,repairDistance(surface,vec2(.741,1.34),vec2(.737,1.488)));
      float scarB=1.-smoothstep(.0014,.0043,repairDistance(surface,vec2(.734,1.357),vec2(.732,1.451)));
      float scratch=max(scarA,.7*scarB)*sideMask*(1.-smoothstep(.15,.72,matte));
      roughnessFactor=mix(roughnessFactor,.83,matte);
      roughnessFactor=mix(roughnessFactor,.68,scratch*.52);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.71,.75,.78),matte*.61);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.205,.22),scratch*.86);
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_fragment>',`
      #include <lights_physical_fragment>
      #ifdef USE_CLEARCOAT
        material.clearcoat*=1.-.94*matte;
      #endif
    `)
  }
  return {material,progress}
}

export default function bodywork({vehicle,source,root}:OperationContext) {
  const shell=source.getObjectByName('W212_BodyShell')
  if(!(shell instanceof T.Mesh)||Array.isArray(shell.material))throw Error('W212 front shell missing')
  const original=shell.material as T.MeshStandardMaterial
  const {material,progress}=repairMaterial(original)
  // Let the lazy operation warm this paint variant without touching the assembled car.
  const warmup=part(root,new T.BoxGeometry(.01,.01,.01),material)
  warmup.visible=false

  const outer=vehicleGeometry(shell,vehicle,FENDER_FACES)
  const rayMaterial=new T.MeshBasicMaterial({side:T.DoubleSide})
  const surface=new T.Mesh(outer,rayMaterial)
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(-1,0,0))
  const samples=STROKES.map(([y0,z0,y1,z1])=>Array.from({length:33},(_,i)=>{
    ray.ray.origin.set(2,T.MathUtils.lerp(y0,y1,i/32),T.MathUtils.lerp(z0,z1,i/32))
    const hit=ray.intersectObject(surface)[0]
    if(!hit?.normal)throw Error('Sanding path leaves W212 fender')
    const normal=hit.normal.clone().normalize()
    if(normal.x<0)normal.negate()
    return {point:hit.point,normal}
  }))
  outer.dispose()
  rayMaterial.dispose()

  const steel=finish('#899fa6',.56,.42), frame=finish('#536673',.38,.55)
  const rubber=finish('#242e35',.06,.76), grip=finish('#337b74',.22,.43)
  const sand=finish('#bf9258',.03,.79), backing=finish('#826f5f',.19,.66)
  const cart=group(root,'SandingToolCart')
  box(cart,[.429,.038,.622],steel,[0,.717,0],.010)
  box(cart,[.401,.016,.594],frame,[0,.743,0],.007)
  for(const x of [-.207,.207])box(cart,[.019,.031,.622],rubber,[x,.743,0],.006)
  for(const z of [-.299,.299])box(cart,[.420,.031,.019],rubber,[0,.743,z],.006)
  box(cart,[.407,.043,.599],frame,[0,.163,0],.013)
  for(const x of [-.169,.169])for(const z of [-.243,.243]){
    box(cart,[.044,.574,.047],steel,[x,.407,z],.009)
    caster(cart,[x,0,z],steel,rubber)
  }
  tube(cart,[[-.15,.743,-.30],[-.14,.823,-.34],[.14,.823,-.34],[.15,.743,-.30]],.012,steel)
  for(let i=0;i<4;i++)cylinder(cart,.047,.005,sand,[.096,.754+i*.004,-.110],24)
  box(cart,[.12,.029,.088],rubber,[.075,.763,.127],.007)
  box(cart,[.14,.014,.108],finish('#a1aaa1'),[-.085,.763,-.139],.008)

  const tool=group(root,'CordlessRandomOrbitalSander')
  const rotor=group(tool,'AbrasiveDisc')
  cylinder(rotor,.050,.005,sand,[.0025,0,0],32).rotation.z=Math.PI/2
  cylinder(rotor,.049,.010,backing,[.009,0,0],32).rotation.z=Math.PI/2
  cylinder(rotor,.046,.015,rubber,[.018,0,0],28).rotation.z=Math.PI/2
  for(let i=0;i<6;i++){
    const angle=i/6*Math.PI*2
    cylinder(rotor,.0045,.003,backing,[.026,.032*Math.cos(angle),.032*Math.sin(angle)],8).rotation.z=Math.PI/2
  }
  cylinder(tool,.037,.046,grip,[.048,0,0],24).rotation.z=Math.PI/2
  box(tool,[.053,.069,.092],grip,[.086,0,.014],.020)
  box(tool,[.037,.052,.094],rubber,[.115,0,.012],.017)
  box(tool,[.019,.037,.027],rubber,[.097,.035,.019],.006)
  box(tool,[.049,.068,.046],rubber,[.060,0,.068],.008)
  box(tool,[.034,.047,.009],grip,[.064,0,.092],.004)
  for(const y of [-.019,0,.019])box(tool,[.015,.005,.017],frame,[.121,y,-.022],.002)

  const rest=new T.Vector3(), target=new T.Vector3(), normal=new T.Vector3()
  const xAxis=new T.Vector3(1,0,0)
  const rotation=new T.Quaternion(), onTray=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),Math.PI/2)
  return (u:number,active:boolean,_returnFrom?:number,cam=1)=>{
    root.visible=active
    if(shell.material!==(active?material:original))shell.material=active?material:original
    if(!active)return
    const approach=phase(cam,[0,1])
    cart.position.set(1.56+.95*(1-approach),0,1.73)
    const first=phase(u,[.27,.51])
    const second=phase(u,[.60,.84])
    progress.value.set(first,second)
    const changeLane=phase(u,[.51,.60])
    const pass=(index:number,t:number,out:T.Vector3,n:T.Vector3)=>{
      const i=Math.min(31,Math.floor(32*t)), blend=32*t-i
      const [a,b]=[samples[index][i],samples[index][i+1]]
      out.lerpVectors(a.point,b.point,blend)
      n.lerpVectors(a.normal,b.normal,blend).normalize()
    }
    const shifted=new T.Vector3(), shiftedNormal=new T.Vector3()
    pass(0,first,target,normal)
    pass(1,second,shifted,shiftedNormal)
    target.lerp(shifted,changeLane)
    normal.lerp(shiftedNormal,changeLane).normalize()
    // Small lift on the lane change. The abrasive side of the disc is at local X=0.
    target.addScaledVector(normal,.0015+.021*Math.sin(Math.PI*changeLane))
    rotation.setFromUnitVectors(xAxis,normal)
    rest.set(cart.position.x-.052,.754,cart.position.z+.025)
    const reach=phase(u,[.070,.27])*(1-phase(u,[.84,.99]))
    tool.position.copy(rest).lerp(target,reach)
    tool.position.y+=.13*Math.sin(Math.PI*reach)
    tool.quaternion.copy(onTray).slerp(rotation,reach)
    rotor.rotation.x=u*Math.PI*100
  }
}
