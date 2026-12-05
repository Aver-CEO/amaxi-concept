import * as T from 'three'
import { part, phase, type Point } from './geometry'

const RADIUS = .0041
const SECTIONS = 52
const SIDES = 7

// Deck-space lanes leave the probe tips and the meter footprint clear.
const LOOPS: Point[][] = [
  [[-.005,.032,.068],[-.078,.032,.065],[-.145,.032,.041],[-.149,.032,-.023],[-.104,.032,-.038],[-.024,.032,-.034],[.053,.041,-.062]],
  [[.105,.032,.063],[.137,.032,.088],[.105,.032,.110],[.041,.032,.109],[-.025,.032,.101],[-.048,.032,.080],[.054,.041,.075]],
]

export function createMeterLead(root: T.Group, deck: T.Group, material: T.Material, lane: number) {
  const positions = new T.BufferAttribute(new Float32Array((SECTIONS+1)*SIDES*3),3).setUsage(T.DynamicDrawUsage)
  const geometry = new T.BufferGeometry().setAttribute('position',positions)
  const indices: number[] = []
  for(let i=0;i<SECTIONS;i++) for(let j=0;j<SIDES;j++){
    const a=i*SIDES+j, b=i*SIDES+(j+1)%SIDES
    indices.push(a,b,a+SIDES,b,b+SIDES,a+SIDES)
  }
  geometry.setIndex(indices)
  const mesh=part(root,geometry,material)
  mesh.name=lane===0?'BlackMeterLead':'RedMeterLead'
  mesh.frustumCulled=false

  const points=Array.from({length:11},()=>new T.Vector3())
  const curve=new T.CatmullRomCurve3(points,false,'centripetal')
  const previous=new T.Vector3(), posed=new T.Vector3(), current=new T.Vector3()
  const sample=new T.Vector3(), tangent=new T.Vector3(), horizontal=new T.Vector3(), vertical=new T.Vector3()
  const reference=new T.Vector3(0,1,0), fallback=new T.Vector3(1,0,0)
  const leadOut=new T.Vector3(), handleOut=new T.Vector3(), departure=new T.Vector3(), floor=new T.Vector3()
  const toRoot=(out:T.Vector3, point:Point)=>root.worldToLocal(deck.localToWorld(out.set(...point)))

  return (jack:T.Vector3, jackDirection:T.Vector3, grip:T.Vector3, gripDirection:T.Vector3, lifted:number) => {
    points[0].copy(jack)
    leadOut.copy(jackDirection).multiplyScalar(.023).add(jack)
    points[1].copy(leadOut)
    handleOut.copy(gripDirection).multiplyScalar(.023).add(grip)
    points[9].copy(handleOut)
    points[10].copy(grip)

    toRoot(departure,[-.149,.131,lane===0?-.049:.052])
    toRoot(floor,[0,.025+RADIUS,0])
    const sweep=phase(lifted,[.06,.86])
    const elevation=phase(lifted,[0,.63])
    for(let i=0;i<LOOPS[lane].length;i++){
      toRoot(previous,LOOPS[lane][i])
      if(i<3) {
        const across=i/2
        posed.copy(leadOut).lerp(departure,across)
        // Peel from the deck before crossing the rim.
        posed.y=Math.max(posed.y,departure.y-.035*(1-across))
      }else{
        const across=(i-2)/5
        posed.copy(departure).lerp(handleOut,across)
        // The long span stays over the painted wing, with a gentle catenary-like sag.
        const clearance=departure.y+.006
        posed.y=Math.max(clearance,posed.y-.042*Math.sin(Math.PI*across))
      }
      current.copy(previous).lerp(posed,sweep)
      current.y=previous.y+(posed.y-previous.y)*elevation
      points[i+2].copy(current)
    }

    for(let i=0;i<=SECTIONS;i++){
      curve.getPoint(i/SECTIONS,sample)
      sample.y=Math.max(floor.y,sample.y)
      curve.getTangent(i/SECTIONS,tangent)
      horizontal.crossVectors(tangent,Math.abs(tangent.y)>.97?fallback:reference).normalize()
      vertical.crossVectors(tangent,horizontal).normalize()
      for(let j=0;j<SIDES;j++){
        const angle=j*2*Math.PI/SIDES
        const a=RADIUS*Math.cos(angle), b=RADIUS*Math.sin(angle)
        positions.setXYZ(i*SIDES+j,sample.x+a*horizontal.x+b*vertical.x,sample.y+a*horizontal.y+b*vertical.y,sample.z+a*horizontal.z+b*vertical.z)
      }
    }
    positions.needsUpdate=true
    geometry.computeVertexNormals()
  }
}
