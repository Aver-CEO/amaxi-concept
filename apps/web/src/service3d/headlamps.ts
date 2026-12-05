import * as T from 'three'

export function refineHeadlamps(source: T.Group, vehicle: T.Group) {
  const gasket = new T.MeshStandardMaterial({ color: '#242b31', roughness: .61 })
  const reflector = new T.MeshStandardMaterial({ color: '#b9c2c9', metalness: .8, roughness: .28 })
  const glass = new T.MeshStandardMaterial({
    color: '#d4e7f6', roughness: .18, transparent: true, opacity: .18,
    depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
  })
  const projectorRim = new T.TorusGeometry(.032, .004, 6, 24)
  const projectorLiner = new T.RingGeometry(.025, .034, 24)
  const bulbLens = new T.SphereGeometry(.025, 16, 8)
  const outline = [
    [.595,.595,2.188],[.637,.562,2.188],[.745,.587,2.095],
    [.812,.654,1.959],[.797,.727,1.908],[.705,.742,2.009],[.632,.676,2.144],
  ]
  for (const side of [-1, 1]) {
    const unit = new T.Group()
    unit.name = side > 0 ? 'W212_HeadlampHousingLeft' : 'W212_HeadlampHousingRight'
    vehicle.add(unit)
    const modules = new T.Group()
    modules.name = 'FixedProjectorModule'
    modules.position.set(side * .714, .648, 2.018)
    modules.rotation.y = side * .36
    unit.add(modules)
    modules.add(new T.Mesh(projectorLiner, gasket))
    const ring = new T.Mesh(projectorRim, reflector)
    ring.position.z = .003
    modules.add(ring)
    const innerLens = new T.Mesh(bulbLens, glass)
    innerLens.position.z = .003
    innerLens.scale.z = .39
    modules.add(innerLens)

    const cover = new T.BufferGeometry()
    const center = [side * .704,.651,2.107]
    const points = [center,...outline.map(([x,y,z]) => [side*x,y,z])]
    cover.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3))
    cover.setIndex(outline.flatMap((_, i) => {
      const next = ((i + 1) % outline.length) + 1
      return side > 0 ? [0,i+1,next] : [0,next,i+1]
    }))
    cover.computeVertexNormals()
    const lens = new T.Mesh(cover, glass)
    lens.name = 'ClearOuterLens'
    unit.add(lens)
  }
  for (const name of ['Object_151_Translucent_Glass_Gray_0','Object_264_Translucent_Glass_Gray_0','Object_940_Translucent_Glass_Gray_0']) {
    const mesh = source.getObjectByName(name)
    if (mesh instanceof T.Mesh) mesh.material = glass
  }
}
