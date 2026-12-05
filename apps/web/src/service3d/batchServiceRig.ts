import { doorPartNames } from './doorParts'
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

type Batch = Map<string, T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[]>

function addMesh(batches: Batch, node: T.Object3D, named = false) {
  if (!(node instanceof T.Mesh) || (!named && node.name) || node.children.length) return
  const material: unknown = node.material
  if (!(material instanceof T.MeshStandardMaterial) || material.transparent || material.alphaTest > 0 || material.vertexColors) return
  if (Object.values(material).some(value => value instanceof T.Texture)) return
  if (!node.geometry.hasAttribute('normal') || node.geometry.groups.length > 1) return
  const key = [material.uuid, node.castShadow, node.receiveShadow].join(':')
  const meshes = batches.get(key) ?? []
  meshes.push(node)
  batches.set(key, meshes)
}

function localGeometry(mesh: T.Mesh, inverse: T.Matrix4) {
  const source = mesh.geometry
  const geometry = new T.BufferGeometry()
  // GLTF can provide interleaved, normalized integers. Expand before applying transforms.
  for (const name of ['position', 'normal']) {
    const attribute = source.getAttribute(name)
    const values = new Float32Array(attribute.count * 3)
    for (let i = 0; i < attribute.count; i++) {
      values[i * 3] = attribute.getX(i)
      values[i * 3 + 1] = attribute.getY(i)
      values[i * 3 + 2] = attribute.getZ(i)
    }
    geometry.setAttribute(name, new T.BufferAttribute(values, 3))
  }
  geometry.setIndex(source.index ?? new T.BufferAttribute(Uint32Array.from({ length: source.getAttribute('position').count }, (_, i) => i), 1))
  const matrix = new T.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld)
  geometry.applyMatrix4(matrix)
  if (matrix.determinant() < 0) {
    const reversed = geometry.index!.clone()
    for (let i = 0; i < reversed.count; i += 3) {
      const second = reversed.getX(i + 1)
      reversed.setX(i + 1, reversed.getX(i + 2))
      reversed.setX(i + 2, second)
    }
    geometry.setIndex(reversed)
  }
  return geometry
}

function combine(parent: T.Object3D, batches: Batch, replaced: Set<T.BufferGeometry>) {
  const inverse = parent.matrixWorld.clone().invert()
  for (const meshes of batches.values()) {
    if (meshes.length < 2) continue
    const geometry = mergeGeometries(meshes.map(mesh => localGeometry(mesh, inverse)))
    if (!geometry) continue
    const first = meshes[0]
    const batch = new T.Mesh(geometry, first.material)
    batch.name = 'StaticMaterialBatch'
    batch.castShadow = first.castShadow
    batch.receiveShadow = first.receiveShadow
    parent.add(batch)
    for (const mesh of meshes) {
      replaced.add(mesh.geometry)
      mesh.removeFromParent()
    }
  }
}

/** Fold static GLB parts into material batches. Named anchors and animation groups keep their own transforms. */
export function batchServiceRig(root: T.Group, source: T.Group) {
  root.updateMatrixWorld(true)
  const replaced = new Set<T.BufferGeometry>()
  const body: Batch = new Map()
  function visitSource(parent: T.Object3D) {
    for (const node of parent.children) {
      if (node.name.startsWith('W212_') || doorPartNames.has(node.name)) continue
      if (node instanceof T.Mesh) {
        // Generic GLB labels identify export primitives; semantic W212 anchors were excluded above.
        addMesh(body, node, true)
      } else visitSource(node)
    }
  }
  visitSource(source)
  combine(source, body, replaced)

  function visitRig(parent: T.Object3D) {
    if (parent === source) return
    const local: Batch = new Map()
    for (const node of parent.children) {
      if (node instanceof T.Mesh) addMesh(local, node)
      else visitRig(node)
    }
    combine(parent, local, replaced)
  }
  visitRig(root)
  root.traverse(node => { if (node instanceof T.Mesh) replaced.delete(node.geometry) })
  replaced.forEach(geometry => geometry.dispose())
}
