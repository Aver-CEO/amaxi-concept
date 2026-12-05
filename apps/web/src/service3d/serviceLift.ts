import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { actionAmount } from './timeline'

const PAD_TOP = .159
const LIFT_BOTTOM = .036

export function createServiceLift(scene: T.Group, vehicle: T.Group) {
  const floor = new T.MeshStandardMaterial({ color: '#333c43', roughness: .63, metalness: .44 })
  const paint = new T.MeshStandardMaterial({ color: '#ce9829', roughness: .47, metalness: .36 })
  const steel = new T.MeshStandardMaterial({ color: '#7a8892', roughness: .34, metalness: .68 })
  const rubber = new T.MeshStandardMaterial({ color: '#22272b', roughness: .84 })
  const make = (parent: T.Object3D, geometry: T.BufferGeometry, material: T.Material, x: number, y: number, z: number) => {
    const mesh = new T.Mesh(geometry, material)
    mesh.castShadow = mesh.receiveShadow = true
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  const railShape = new RoundedBoxGeometry(.19, .030, 2.05, 1, .008)
  const deckShape = new RoundedBoxGeometry(.187, .033, 1.98, 1, .008)
  const blockShape = new RoundedBoxGeometry(.125, .034, .153, 1, .009)
  const receiverShape = new RoundedBoxGeometry(.125, .046, .153, 1, .009)
  const linkShape = new RoundedBoxGeometry(.025, 1, .037, 1, .006)
  const anchorShape = new T.CylinderGeometry(.022, .022, .028, 12)
  const from = new T.Vector3()
  const to = new T.Vector3()
  const delta = new T.Vector3()
  const up = new T.Vector3(0, 1, 0)

  const units = [-1, 1].map(side => {
    const x = side * .70
    const frame = new T.Group()
    frame.name = 'LowRiseFloorFrame'
    scene.add(frame)
    make(frame, railShape, floor, 0, .015, .125)
    const platform = new T.Group()
    platform.name = 'CarryingPlatform'
    frame.add(platform)
    make(platform, deckShape, paint, 0, -.017, .125)
    for (const z of [-.72, .97]) {
      make(platform, blockShape, rubber, 0, .017, z)
      make(vehicle, receiverShape, floor, x, PAD_TOP + .023, z)
    }
    const links = [-.062,.062].flatMap(offset => [-1,1].map(direction => {
      const bar = make(frame, linkShape, direction < 0 ? floor : paint, offset, 0, 0)
      bar.name = 'LiftScissorLink'
      const pin = make(frame, anchorShape, steel, offset, LIFT_BOTTOM, .125 + direction * .68)
      pin.rotation.z = Math.PI / 2
      return { bar, offset, direction }
    }))
    return { side, frame, platform, links }
  })

  return (progress: number, lift: number) => {
    const deploy = actionAmount(progress, [.012, .105])
    for (const { side, frame, platform, links } of units) {
      frame.visible = deploy > 0
      frame.position.x = side * (.70 + .50 * (1 - deploy))
      const height = PAD_TOP + lift - .034 - .014 * (1 - deploy)
      platform.position.y = height
      for (const { bar, offset, direction } of links) {
        from.set(offset, LIFT_BOTTOM, .125 + direction * .68)
        to.set(offset, height - .025, .125 - direction * (.68 - lift * .52))
        delta.subVectors(to, from)
        bar.position.lerpVectors(from, to, .5)
        bar.scale.y = delta.length()
        bar.quaternion.setFromUnitVectors(up, delta.normalize())
      }
    }
  }
}
