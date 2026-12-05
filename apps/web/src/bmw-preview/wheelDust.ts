import { gsap } from 'gsap'
import { CanvasTexture, Color, DoubleSide, InstancedBufferAttribute, InstancedMesh, MeshBasicMaterial, Object3D, PlaneGeometry, Vector3 } from 'three'

type Particle = { born: number; x: number; z: number; side: number; size: number; life: number }

/** World-space puffs sampled along the same eased path as the car. No per-frame allocations. */
export class WheelDust {
  readonly mesh: InstancedMesh
  private readonly particles: Particle[] = []
  private readonly fade: InstancedBufferAttribute
  private readonly dummy = new Object3D()
  private readonly texture: CanvasTexture

  constructor(wheels: Vector3[], finishX: number, yaw: number, distance: number, mobile: boolean, driveStart: number, driveDuration: number, driveEase: string) {
    const ease = gsap.parseEase(driveEase)
    const step = mobile ? 0.45 : 0.3
    const selected = wheels.filter((wheel) => wheel.z > 0)
    const startX = finishX - Math.sin(yaw) * distance
    const startZ = -Math.cos(yaw) * distance
    for (let born = driveStart + 0.2; born < driveStart + driveDuration - 0.15; born += step) {
      const progress = ease(Math.min(1, (born - driveStart) / driveDuration))
      const carX = startX + Math.sin(yaw) * distance * progress
      const carZ = startZ + Math.cos(yaw) * distance * progress
      selected.forEach((wheel, index) => {
        const seed = this.particles.length
        this.particles.push({
          born,
          x: carX + Math.cos(yaw) * wheel.x + Math.sin(yaw) * wheel.z,
          z: carZ - Math.sin(yaw) * wheel.x + Math.cos(yaw) * wheel.z,
          side: (index % 2 ? 1 : -1) * (0.10 + (seed % 3) * 0.055),
          size: 0.055 + (seed % 4) * 0.012,
          life: 0.50 + (seed % 3) * 0.075,
        })
      })
    }
    const geometry = new PlaneGeometry(1, 1)
    this.fade = new InstancedBufferAttribute(new Float32Array(this.particles.length), 1)
    geometry.setAttribute('instanceFade', this.fade)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 64
    const context = canvas.getContext('2d')!
    const gradient = context.createRadialGradient(32, 32, 2, 32, 32, 32)
    gradient.addColorStop(0, 'rgba(255,255,255,0.34)')
    gradient.addColorStop(0.45, 'rgba(255,255,255,0.13)')
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, 64, 64)
    this.texture = new CanvasTexture(canvas)
    const material = new MeshBasicMaterial({
      color: new Color('#858380'), map: this.texture, transparent: true, opacity: 0.12,
      depthWrite: false, toneMapped: false, side: DoubleSide,
    })
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float instanceFade;\nvarying float vDustFade;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDustFade = instanceFade;')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vDustFade;')
        .replace('#include <output_fragment>', '#include <output_fragment>\ngl_FragColor.a *= vDustFade;')
    }
    material.customProgramCacheKey = () => 'bmw-world-dust-v1'
    this.mesh = new InstancedMesh(geometry, material, this.particles.length)
    this.mesh.name = 'BMW_world_space_wheel_dust'
    this.mesh.frustumCulled = false
    this.update(0)
  }

  update(time: number) {
    this.particles.forEach((particle, index) => {
      const age = time - particle.born
      const active = age > 0 && age < particle.life
      const phase = active ? age / particle.life : 0
      const spread = particle.size * (1 + phase * 1.8)
      this.dummy.position.set(
        particle.x + particle.side * phase,
        0.075 + phase * 0.055,
        particle.z - phase * 0.23,
      )
      this.dummy.scale.set(active ? spread * 2.2 : 0, active ? spread * 1.15 : 0, 1)
      this.dummy.updateMatrix()
      this.mesh.setMatrixAt(index, this.dummy.matrix)
      this.fade.setX(index, active ? Math.sin(Math.PI * phase) : 0)
    })
    this.mesh.instanceMatrix.needsUpdate = true
    this.fade.needsUpdate = true
  }

  dispose() {
    this.mesh.geometry.dispose()
    ;(this.mesh.material as MeshBasicMaterial).dispose()
    this.texture.dispose()
  }
}
