import { Group, Mesh, MeshPhysicalMaterial, SphereGeometry, TorusGeometry } from 'three'

/** Small projector parts added only to the cloned preview scene, behind the GLB cover. */
export function addProjectorDetails(root: Group) {
  const bezel = new MeshPhysicalMaterial({
    name: 'BMW_projector_machined_bezel', color: '#737d85', metalness: 0.76,
    roughness: 0.3, clearcoat: 0.24, envMapIntensity: 0.38,
  })
  const inner = new MeshPhysicalMaterial({
    name: 'BMW_projector_inner_ring', color: '#29333b', metalness: 0.52,
    roughness: 0.28, envMapIntensity: 0.22,
  })
  const lens = new MeshPhysicalMaterial({
    name: 'BMW_projector_convex_lens', color: '#626d76', metalness: 0.08,
    roughness: 0.07, clearcoat: 1, clearcoatRoughness: 0.03,
    transparent: true, opacity: 0.46, depthWrite: false, envMapIntensity: 0.48,
  })
  const outerGeometry = new TorusGeometry(0.051, 0.0035, 8, 48)
  const innerGeometry = new TorusGeometry(0.037, 0.0024, 8, 48)
  const lensGeometry = new SphereGeometry(0.034, 32, 16)
  for (const side of [-1, 1]) {
    for (const [x, z] of [[0.53, 1.88], [0.705, 1.85]]) {
      const projector = new Group()
      projector.name = `BMW_projector_${side}_${x}`
      projector.position.set(side * x, 0.84, z + 0.045)
      projector.rotation.y = side * 0.17
      const outer = new Mesh(outerGeometry, bezel)
      const innerRing = new Mesh(innerGeometry, inner)
      innerRing.position.z = 0.002
      const glass = new Mesh(lensGeometry, lens)
      glass.scale.z = 0.35
      glass.position.z = 0.004
      projector.add(outer, innerRing, glass)
      root.add(projector)
    }
  }
  return { materials: [bezel, inner, lens], geometries: [outerGeometry, innerGeometry, lensGeometry] }
}
