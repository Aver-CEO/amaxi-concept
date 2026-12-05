import { Box3, BufferGeometry, Group, Matrix4, Mesh, Vector3 } from 'three'

type WheelKey = '-+' | '--' | '++' | '+-'
const KEYS: WheelKey[] = ['-+', '--', '++', '+-']
const keyFor = (point: Vector3): WheelKey => `${point.x < 0 ? '-' : '+'}${point.z < 0 ? '-' : '+'}` as WheelKey

/** The GLB merges all four tires into Object_34 and all four spoke faces into Object_37. */
export function separateRollingWheels(root: Group): { groups: Group[]; radius: number; groundY: number; centers: Vector3[]; geometries: BufferGeometry[] } {
  root.updateMatrixWorld(true)
  const sources: Mesh[] = []
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return
    if (object.name === 'Object_34' || object.name === 'Object_37') sources.push(object)
  })
  const tire = sources.find((mesh) => mesh.name === 'Object_34')
  const rim = sources.find((mesh) => mesh.name === 'Object_37')
  if (!tire || !rim) throw new Error('BMW wheel geometry was not found')

  const bounds = new Map<WheelKey, Box3>(KEYS.map((key) => [key, new Box3()]))
  const position = tire.geometry.getAttribute('position')
  for (let i = 0; i < position.count; i++) {
    const point = tire.localToWorld(new Vector3().fromBufferAttribute(position, i))
    bounds.get(keyFor(point))!.expandByPoint(point)
  }
  const centers = new Map(KEYS.map((key) => [key, bounds.get(key)!.getCenter(new Vector3())]))
  const radius = KEYS.reduce((sum, key) => sum + bounds.get(key)!.getSize(new Vector3()).y / 2, 0) / KEYS.length
  if (!Number.isFinite(radius) || radius < 0.2) throw new Error('BMW wheel radius is invalid')

  const groups = KEYS.map((key) => {
    const group = new Group()
    group.name = `rolling-wheel-${key}`
    group.position.copy(centers.get(key)!)
    root.add(group)
    return group
  })
  const geometries: BufferGeometry[] = []
  for (const source of sources) {
    const geometry = source.geometry
    const vertices = geometry.getAttribute('position')
    const sourceIndex = geometry.getIndex()
    const count = sourceIndex?.count ?? vertices.count
    const partitions = new Map<WheelKey, number[]>(KEYS.map((key) => [key, []]))
    for (let i = 0; i < count; i += 3) {
      const a = sourceIndex ? sourceIndex.getX(i) : i
      const b = sourceIndex ? sourceIndex.getX(i + 1) : i + 1
      const c = sourceIndex ? sourceIndex.getX(i + 2) : i + 2
      const centroid = new Vector3()
        .add(source.localToWorld(new Vector3().fromBufferAttribute(vertices, a)))
        .add(source.localToWorld(new Vector3().fromBufferAttribute(vertices, b)))
        .add(source.localToWorld(new Vector3().fromBufferAttribute(vertices, c)))
        .multiplyScalar(1 / 3)
      partitions.get(keyFor(centroid))!.push(a, b, c)
    }
    KEYS.forEach((key, i) => {
      const indices = partitions.get(key)!
      if (!indices.length) throw new Error(`BMW wheel ${key} has no triangles`)
      const part = geometry.clone()
      part.setIndex(indices)
      part.computeBoundingSphere()
      geometries.push(part)
      const wheelMesh = new Mesh(part, source.material)
      wheelMesh.castShadow = true
      wheelMesh.receiveShadow = true
      const center = centers.get(key)!
      new Matrix4().makeTranslation(-center.x, -center.y, -center.z)
        .multiply(source.matrixWorld)
        .decompose(wheelMesh.position, wheelMesh.quaternion, wheelMesh.scale)
      groups[i].add(wheelMesh)
    })
    source.parent?.remove(source)
  }
  return { groups, radius, groundY: Math.min(...KEYS.map((key) => bounds.get(key)!.min.y)), centers: KEYS.map((key) => centers.get(key)!.clone()), geometries }
}
