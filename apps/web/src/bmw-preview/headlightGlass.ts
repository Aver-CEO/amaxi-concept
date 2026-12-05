import { BufferGeometry, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three'

/** Object_40 combines the windows, lower lenses and both front headlamp covers. */
export function separateHeadlampGlass(root: Group) {
  root.updateMatrixWorld(true)
  const source = root.getObjectByName('Object_40')
  if (!(source instanceof Mesh) || Array.isArray(source.material)) throw new Error('BMW headlamp glass was not found')
  const geometry = source.geometry as BufferGeometry
  const vertices = geometry.getAttribute('position')
  const index = geometry.getIndex()
  const count = index?.count ?? vertices.count
  const lensIndices: number[] = []
  const otherIndices: number[] = []
  for (let i = 0; i < count; i += 3) {
    const indices = [0, 1, 2].map((offset) => index ? index.getX(i + offset) : i + offset)
    const centroid = new Vector3()
    indices.forEach((vertex) => centroid.add(source.localToWorld(new Vector3().fromBufferAttribute(vertices, vertex))))
    centroid.multiplyScalar(1 / 3)
    const headlamp = Math.abs(centroid.x) > 0.35 && Math.abs(centroid.x) < 1.15
      && centroid.y > 0.73 && centroid.y < 1.04 && centroid.z > 1.72
    const target = headlamp ? lensIndices : otherIndices
    target.push(...indices)
  }
  if (lensIndices.length < 30 || otherIndices.length < 30) throw new Error('BMW headlamp glass partition is invalid')
  const other = geometry.clone()
  other.setIndex(otherIndices)
  other.computeBoundingSphere()
  const lens = geometry.clone()
  lens.setIndex(lensIndices)
  lens.computeBoundingSphere()
  source.geometry = other
  const lensMaterial = (source.material as MeshStandardMaterial).clone()
  lensMaterial.name = 'BMW_front_headlamp_glass'
  lensMaterial.color.set('#a5afb9')
  lensMaterial.metalness = 0.02
  lensMaterial.roughness = 0.08
  lensMaterial.envMapIntensity = 0.14
  lensMaterial.transparent = true
  lensMaterial.opacity = 0.26
  lensMaterial.depthWrite = false
  lensMaterial.needsUpdate = true
  const lensMesh = source.clone() as Mesh
  lensMesh.name = 'BMW_front_headlamp_glass'
  lensMesh.geometry = lens
  lensMesh.material = lensMaterial
  lensMesh.castShadow = false
  source.parent?.add(lensMesh)
  return { geometries: [other, lens], material: lensMaterial, mesh: lensMesh, triangleCount: lensIndices.length / 3 }
}
