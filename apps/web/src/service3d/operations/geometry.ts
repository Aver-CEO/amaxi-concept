import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { actionAmount } from '../timeline'

export type Point = [number, number, number]
export type OperationContext = { vehicle: T.Group; source: T.Group; root: T.Group; openHood: (amount: number) => void }
export type Operation = (progress: number, active: boolean, returnFrom?: number, cameraProgress?: number) => void
export const phase = actionAmount

export function group(parent: T.Object3D, name: string, at: Point = [0,0,0]) {
  const result = new T.Group()
  result.name = name
  result.position.set(...at)
  parent.add(result)
  return result
}

export const finish = (color: string, metalness = .12, roughness = .48) =>
  new T.MeshStandardMaterial({color, metalness, roughness})

export function part(parent: T.Object3D, geometry: T.BufferGeometry, material: T.Material, at: Point = [0,0,0]) {
  const result = new T.Mesh(geometry, material)
  result.position.set(...at)
  result.castShadow = !material.transparent
  result.receiveShadow = !material.transparent
  parent.add(result)
  return result
}

export const box = (parent: T.Object3D, size: Point, mat: T.Material, at: Point = [0,0,0], bevel = .012) =>
  part(parent,new RoundedBoxGeometry(...size, 1, bevel),mat,at)

export const cylinder = (parent: T.Object3D, radius: number, height: number, mat: T.Material, at: Point = [0,0,0], sides = 18) =>
  part(parent,new T.CylinderGeometry(radius,radius,height,sides),mat,at)

export function travel(object: T.Object3D, a: Point, b: Point, t: number, lift = 0) {
  object.position.set(T.MathUtils.lerp(a[0],b[0],t),T.MathUtils.lerp(a[1],b[1],t)+Math.sin(t*Math.PI)*lift,T.MathUtils.lerp(a[2],b[2],t))
}

export function tube(parent: T.Object3D, points: Point[], radius: number, mat: T.Material) {
  const curve = new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  return part(parent,new T.TubeGeometry(curve,20,radius,7,false),mat)
}

export function hose(parent: T.Object3D, radius: number, mat: T.Material) {
  const sections=22, sides=7
  const geometry=new T.BufferGeometry()
  const positions=new T.BufferAttribute(new Float32Array((sections+1)*sides*3),3).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position',positions)
  const indices:number[]=[]
  for(let i=0;i<sections;i++) for(let j=0;j<sides;j++) {
    const a=i*sides+j,b=i*sides+(j+1)%sides
    indices.push(a,b,a+sides,b,b+sides,a+sides)
  }
  geometry.setIndex(indices)
  const mesh=part(parent,geometry,mat)
  mesh.frustumCulled=false
  const curve=new T.CubicBezierCurve3(new T.Vector3(),new T.Vector3(),new T.Vector3(),new T.Vector3())
  const p=new T.Vector3(), axis=new T.Vector3(), normal=new T.Vector3(), binormal=new T.Vector3(), up=new T.Vector3(0,1,0)
  return (start: Point, end: Point, sag: number) => {
    curve.v0.set(...start)
    curve.v3.set(...end)
    curve.v1.copy(curve.v0).lerp(curve.v3,.24); curve.v1.y-=sag
    curve.v2.copy(curve.v0).lerp(curve.v3,.72); curve.v2.y-=sag
    for(let i=0;i<=sections;i++) {
      curve.getPoint(i/sections,p)
      curve.getTangent(i/sections,axis)
      normal.crossVectors(axis,up).normalize()
      binormal.crossVectors(axis,normal)
      for(let j=0;j<sides;j++) {
        const angle=j/sides*2*Math.PI
        const x=radius*Math.cos(angle),y=radius*Math.sin(angle)
        positions.setXYZ(i*sides+j,p.x+x*normal.x+y*binormal.x,p.y+x*normal.y+y*binormal.y,p.z+x*normal.z+y*binormal.z)
      }
    }
    positions.needsUpdate=true
    geometry.computeVertexNormals()
  }
}

export function caster(parent: T.Object3D, at: Point, steel: T.Material, rubber: T.Material) {
  const g=group(parent,'Caster',at)
  box(g,[.058,.032,.054],steel,[0,.073,0])
  for(const x of [-.022,.022])box(g,[.009,.049,.039],steel,[x,.052,0],.003)
  cylinder(g,.04,.029,rubber,[0,.04,0]).rotation.z=Math.PI/2
  cylinder(g,.018,.046,steel,[0,.04,0],12).rotation.z=Math.PI/2
}

export function vehicleGeometry(mesh: T.Mesh, vehicle: T.Group, faces: number[]) {
  mesh.updateWorldMatrix(true,false)
  vehicle.updateWorldMatrix(true,false)
  const transform=new T.Matrix4().copy(vehicle.matrixWorld).invert().multiply(mesh.matrixWorld)
  const normalTransform=new T.Matrix3().getNormalMatrix(transform)
  const positions=mesh.geometry.getAttribute('position'), normals=mesh.geometry.getAttribute('normal')
  const index=mesh.geometry.index
  const p=new T.Vector3(), vertices:number[]=[], directions:number[]=[]
  for(const face of faces)for(let corner=0;corner<3;corner++) {
    const i=index?.getX(face*3+corner)??face*3+corner
    vertices.push(...p.fromBufferAttribute(positions,i).applyMatrix4(transform).toArray())
    directions.push(...p.fromBufferAttribute(normals,i).applyNormalMatrix(normalTransform).toArray())
  }
  return new T.BufferGeometry()
    .setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    .setAttribute('normal',new T.Float32BufferAttribute(directions,3))
}

export function surfaceX(geometry: T.BufferGeometry, path: (t: number) => [number,number], fallback: number) {
  const material=new T.MeshBasicMaterial({side:T.DoubleSide})
  const surface=new T.Mesh(geometry,material)
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(-1,0,0))
  const positions=Array.from({length:29},(_,i)=>{
    const [y,z]=path(i/28)
    ray.ray.origin.set(2,y,z)
    return ray.intersectObject(surface)[0]?.point.x ?? fallback
  })
  material.dispose()
  return (u: number) => {
    const t=Math.min(27.9999,Math.max(0,u*28))
    const slot=Math.floor(t)
    return T.MathUtils.lerp(positions[slot],positions[slot+1],t-slot)
  }
}
