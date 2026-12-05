import { useEffect, useMemo } from 'react'
import { BoxGeometry, CanvasTexture, CylinderGeometry, ExtrudeGeometry, LatheGeometry, MeshBasicMaterial, MeshStandardMaterial, Shape, Path, SRGBColorSpace, Vector2, TorusGeometry, CatmullRomCurve3, TubeGeometry, Vector3, RepeatWrapping } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

function makeWrench() {
  const shape = new Shape()
  shape.moveTo(-0.035, -0.12)
  shape.absarc(0, -0.17, 0.06, Math.PI * 0.75, Math.PI * 2.25, false)
  shape.lineTo(0.025, 0.12)
  shape.lineTo(0.075, 0.17); shape.lineTo(0.062, 0.23)
  shape.lineTo(0.035, 0.19); shape.lineTo(-0.015, 0.19)
  shape.lineTo(-0.04, 0.23); shape.lineTo(-0.074, 0.18)
  shape.lineTo(-0.025, 0.12); shape.closePath()
  const hole = new Path(); hole.absarc(0, -0.17, 0.035, 0, Math.PI * 2, true)
  shape.holes.push(hole)
  return new ExtrudeGeometry(shape, { depth: 0.018, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: 0.003, bevelThickness: 0.003 })
}

function makePliers() {
  const shape = new Shape()
  ;[[-0.012,-0.03],[-0.06,0.05],[-0.065,0.14],[-0.025,0.21],[-0.018,0.12],[0.014,0.05],[0.018,-0.025]].forEach(([x,y], i) => i ? shape.lineTo(x,y) : shape.moveTo(x,y))
  shape.closePath()
  return new ExtrudeGeometry(shape, {depth:0.022, bevelEnabled:true, bevelSize:0.003, bevelThickness:0.003, bevelSegments:2})
}

function perforation() {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#737b80'; ctx.fillRect(0,0,64,64)
  ctx.fillStyle = '#1b2024'; ctx.beginPath(); ctx.arc(32,32,8,0,Math.PI*2); ctx.fill()
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping
  t.repeat.set(70,25); t.anisotropy = 8
  return t
}

function makeBottle() {
  return new LatheGeometry([
    new Vector2(0, 0), new Vector2(0.14, 0), new Vector2(0.15, 0.06),
    new Vector2(0.15, 0.38), new Vector2(0.12, 0.44), new Vector2(0.075, 0.45),
    new Vector2(0.07, 0.52), new Vector2(0, 0.52),
  ], 20)
}

export function GarageEquipment() {
  const r = useMemo(() => {
    const box = new BoxGeometry(1, 1, 1)
    const bevel = new RoundedBoxGeometry(1, 1, 1, 2, 0.065)
    const wheel = new CylinderGeometry(0.5, 0.5, 1, 20)
    const bottleShape = makeBottle()
    const wrench = makeWrench()
    const pliers = makePliers()
    const perforated = perforation()
    const board = new MeshStandardMaterial({map:perforated, bumpMap:perforated, bumpScale:0.008, color:'#737b80', roughness:0.65, metalness:0.35})
    const ring = new TorusGeometry(0.05,0.012,8,24)
    const socket = new LatheGeometry([new Vector2(0,0),new Vector2(0.045,0),new Vector2(0.045,0.12),new Vector2(0.031,0.12),new Vector2(0.031,0.025),new Vector2(0,0.025)],24)
    const hose = new TubeGeometry(new CatmullRomCurve3([new Vector3(0,0.8,0),new Vector3(0.5,0.65,0.2),new Vector3(0.65,0.2,0.2),new Vector3(0.1,0.15,0.5),new Vector3(-0.35,0.3,0.4),new Vector3(-0.25,0.8,0.05)]),32,0.032,8,false)
    const cabinet = new MeshStandardMaterial({ color: '#44494b', metalness: 0.48, roughness: 0.56 })
    const drawer = new MeshStandardMaterial({ color: '#5c6163', metalness: 0.56, roughness: 0.48 })
    const dark = new MeshStandardMaterial({ color: '#202426', metalness: 0.3, roughness: 0.72 })
    const worktop = new MeshStandardMaterial({ color: '#373b3d', metalness: 0.21, roughness: 0.68 })
    const steel = new MeshStandardMaterial({ color: '#929796', metalness: 0.8, roughness: 0.34 })
    const rubber = new MeshStandardMaterial({ color: '#17191a', metalness: 0.02, roughness: 0.93 })
    const yellow = new MeshStandardMaterial({ color: '#b99d27', metalness: 0.18, roughness: 0.63 })
    const bottleMat = new MeshStandardMaterial({ color: '#7a8483', metalness: 0.04, roughness: 0.7 })
    return { socket, pliers, perforated, board, ring, hose, box, bevel, wheel, bottleShape, wrench, cabinet, drawer, dark, worktop, steel, rubber, yellow, bottleMat }
  }, [])
  useEffect(() => () => {
    for (const key of ['socket', 'pliers', 'perforated', 'board', 'ring', 'hose', 'box', 'bevel', 'wheel', 'bottleShape', 'wrench', 'cabinet', 'drawer', 'dark', 'worktop', 'steel', 'rubber', 'yellow', 'bottleMat'] as const) r[key].dispose()
  }, [r])
  const cube = (key: string, position: [number, number, number], size: [number, number, number], material: MeshStandardMaterial | MeshBasicMaterial, round = false, shadow = false) =>
    <mesh key={key} geometry={round ? r.bevel : r.box} material={material} position={position} scale={size} castShadow={shadow} receiveShadow />
  const cyl = (key: string, position: [number, number, number], size: [number, number, number], material: MeshStandardMaterial, rotation: [number, number, number] = [0, 0, 0]) =>
    <mesh key={key} geometry={r.wheel} material={material} position={position} scale={size} rotation={rotation} castShadow receiveShadow />

  return <group name="AMAXI_detailing_bay" dispose={null}>
    <group position={[-3.2, -0.055, 0.8]}>
    {/* Workbench: two support frames, a thick top and four independent drawer fronts. */}
    {cube('bench-left-leg', [1.17, 0.58, -12.93], [0.11, 1.15, 0.72], r.dark, true, true)}
    {cube('bench-right-leg', [6.12, 0.58, -12.93], [0.11, 1.15, 0.72], r.dark, true, true)}
    {cube('bench-lower-rail', [3.65, 0.13, -12.93], [4.9, 0.08, 0.62], r.dark)}
    {cube('cabinet-shell', [3.65, 0.64, -12.98], [4.78, 0.96, 0.64], r.cabinet, true, true)}
    {cube('worktop', [3.65, 1.19, -12.91], [5.38, 0.13, 0.94], r.worktop, true, true)}
    {cube('top-edge', [3.65, 1.19, -12.43], [5.3, 0.03, 0.025], r.steel)}
    {[1.87, 3.05, 4.23, 5.41].map((x, index) => <group key={x}>
      {cube(`drawer-gap-${index}`, [x, 0.82, -12.641], [1.12, 0.48, 0.021], r.dark)}
      {cube(`drawer-${index}`, [x, 0.82, -12.619], [1.05, 0.41, 0.028], r.drawer, true)}
      {cube(`drawer-handle-${index}`, [x, 0.89, -12.593], [0.34, 0.028, 0.038], r.steel, true)}
      {cube(`lower-door-${index}`, [x, 0.36, -12.619], [1.05, 0.39, 0.028], r.cabinet, true)}
      {cube(`lower-pull-${index}`, [x, 0.51, -12.59], [0.28, 0.023, 0.03], r.steel)}
    </group>)}

    <group position={[1.65,1.26,-12.65]}>
      {cyl('vice-base',[0,0.035,0],[0.35,0.07,0.35],r.dark)}
      {cube('vice-body',[0,0.16,0],[0.25,0.2,0.28],r.drawer,true,true)}
      {[-0.12,0.12].map(z => cube(`jaw-${z}`,[0,0.29,z],[0.3,0.075,0.065],r.steel,true,true))}
      {cyl('vice-screw',[0,0.15,0.24],[0.045,0.3,0.045],r.steel,[Math.PI/2,0,0])}
      {cyl('vice-lever',[0,0.15,0.4],[0.025,0.3,0.025],r.steel)}
    </group>
    {cube('work-tray',[3.3,1.28,-12.7],[0.8,0.025,0.4],r.rubber,true)}
    {[-0.19,0.19].map(z=>cube(`tray-long-${z}`,[3.3,1.31,-12.7+z],[0.8,0.055,0.018],r.rubber,true))}
    {[-0.39,0.39].map(x=>cube(`tray-short-${x}`,[3.3+x,1.31,-12.7],[0.018,0.055,0.4],r.rubber,true))}
    <group position={[0, 0, 0.22]}>
    {cube('board-frame', [3.65, 2.52, -13.77], [4.9, 1.91, 0.1], r.dark, true)}
    {cube('board-panel', [3.65, 2.52, -13.705], [4.66, 1.69, 0.035], r.board)}
    {/* Tools modelled in metres: 24-42 cm, spaced by use rather than enlarged symbols. */}
    {Array.from({length:8}, (_,i) => <group key={`wrench-${i}`} position={[1.65+i*0.22, 2.85-i*0.016, -13.61]}>
      <mesh geometry={r.wrench} material={r.steel} scale={[1-i*0.055,1-i*0.055,1]} castShadow />
      {cyl('hook', [0,-0.17,0.025], [0.022,0.065,0.022],r.steel,[Math.PI/2,0,0])}
    </group>)}
    {[3.7,4.0].map(x => <group key={`ratchet-${x}`} position={[x,2.6,-13.6]}>
      {cube('shaft',[0,0,0],[0.035,0.4,0.026],r.steel,true,true)}
      {cube('grip',[0,-0.22,0],[0.07,0.2,0.055],r.rubber,true,true)}
      {cyl('head',[0,0.23,0],[0.12,0.04,0.12],r.steel,[Math.PI/2,0,0])}
      {cyl('selector',[0,0.23,0.028],[0.045,0.018,0.045],r.dark,[Math.PI/2,0,0])}
    </group>)}
    {[4.45,4.68,4.91,5.14].map((x,i) => <group key={`driver-${x}`} position={[x,2.7,-13.6]}>
      {cube('handle',[0,-0.13,0],[0.075,0.17,0.075],i%2?r.rubber:r.yellow,true,true)}
      {cyl('blade',[0,0.06,0],[0.016,0.22,0.016],r.steel)}
      {cube('tip',[0,0.18,0],[0.027,0.035,0.008],r.steel)}
    </group>)}
    {[5.5,5.88].map(x => <group key={`pliers-${x}`} position={[x,2.72,-13.59]}>
      {[-1,1].map(side => <group key={side} scale={[side,1,1]}>
        <mesh geometry={r.pliers} material={r.steel} castShadow />
        <group rotation={[0,0,-0.18]}>{cube('grip',[-0.045,-0.13,0.012],[0.045,0.23,0.045],r.yellow,true,true)}</group>
      </group>)}
      {cyl('pivot',[0,0,0.035],[0.045,0.016,0.045],r.dark,[Math.PI/2,0,0])}
    </group>)}
    {cube('socket-rack',[2.42,2.05,-13.57],[1.9,0.055,0.17],r.dark)}
    {Array.from({length:10},(_,i) => <group key={`socket-${i}`} position={[1.62+i*0.18,2.078,-13.53]}>
      <mesh geometry={r.socket} material={r.steel} scale={[0.65+i*0.07,0.8+i*0.06,0.65+i*0.07]} castShadow />
    </group>)}
    {[[1.4,1.8],[5.9,1.8],[1.4,3.25],[5.9,3.25]].map(([x,y]) => cyl(`bolt-${x}-${y}`,[x,y,-13.66],[0.035,0.02,0.035],r.steel,[Math.PI/2,0,0]))}

    {/* One shelf with three identifiable unlabeled detailing containers. */}
    {cube('shelf-bracket-left', [4.56, 1.58, -13.15], [0.045, 0.22, 0.37], r.steel)}
    {cube('shelf-bracket-right', [5.93, 1.58, -13.15], [0.045, 0.22, 0.37], r.steel)}
    {cube('shelf', [5.25, 1.68, -13.12], [1.6, 0.065, 0.42], r.worktop, true)}
    <mesh geometry={r.bottleShape} material={r.bottleMat} position={[4.76, 1.715, -13.08]} castShadow />
    {cyl('bottle-cap', [4.76, 2.25, -13.08], [0.16, 0.08, 0.16], r.dark)}
    {cube('jerrycan', [5.24, 1.94, -13.08], [0.3, 0.39, 0.27], r.bottleMat, true)}
    {cube('jerrycan-grip', [5.24, 2.18, -13.08], [0.16, 0.07, 0.11], r.dark, true)}
    <mesh geometry={r.bottleShape} material={r.cabinet} position={[5.69, 1.715, -13.08]} scale={[0.83, 0.8, 0.83]} castShadow />
    {cube('sprayer-neck', [5.69, 2.13, -13.08], [0.075, 0.12, 0.07], r.dark)}
    {cube('sprayer-nozzle', [5.76, 2.19, -13.08], [0.17, 0.045, 0.07], r.dark)}

    {/* A compact four-caster tool trolley outside the car's swept path. */}
    <group position={[-7.8, 0, -7.7]}>
    {cube('trolley-shell', [7.9, 0.76, -3.3], [1.15, 0.94, 0.75], r.cabinet, true, true)}
    {cube('trolley-top', [7.9, 1.28, -3.3], [1.21, 0.11, 0.84], r.worktop, true)}
    {cube('trolley-tray', [7.9, 1.33, -3.3], [1.03, 0.025, 0.65], r.rubber)}
    {[0.49, 0.78, 1.07].map((y, index) => <group key={y}>
      {cube(`trolley-gap-${index}`, [7.9, y, -2.899], [0.99, 0.25, 0.018], r.dark)}
      {cube(`trolley-drawer-${index}`, [7.9, y, -2.878], [0.92, 0.2, 0.028], r.drawer, true)}
      {cube(`trolley-handle-${index}`, [7.9, y + 0.03, -2.848], [0.28, 0.025, 0.035], r.steel)}
    </group>)}
    {cube('trolley-side-handle', [8.58, 1.18, -3.3], [0.27, 0.065, 0.38], r.steel, true)}
    {[7.48, 8.32].flatMap((x) => [-3.56, -3.04].map((z) => <group key={`${x}-${z}`}>
      {cube(`caster-fork-${x}-${z}`, [x, 0.18, z], [0.15, 0.22, 0.06], r.steel)}
      {cyl(`caster-wheel-${x}-${z}`, [x, 0.11, z], [0.24, 0.1, 0.24], r.rubber, [0, 0, Math.PI / 2])}
    </group>))}
    </group>

    </group>
    </group>
    {/* Consumables and diagnostics beside the empty service bay. */}
    <group position={[-9.25,-0.055,-12.4]}>
      {cube('supply-shell',[0,1.15,0],[1.65,2.2,0.65],r.dark,true,true)}
      {[-0.4,0.4].map(x => <group key={x}>
        {cube('supply-door',[x,1.17,0.34],[0.77,2.08,0.04],r.cabinet,true,true)}
        {cube('supply-handle',[x+(x<0?0.25:-0.25),1.18,0.39],[0.035,0.3,0.06],r.steel,true)}
        {[0.45,0.53,0.61].map(y=>cube(`vent-${y}`,[x,y,0.365],[0.48,0.018,0.01],r.rubber))}
      </group>)}
    </group>
    <group position={[-8.6,-0.055,-9.4]}>
      {cube('diagnostic-base',[0,0.13,0],[0.65,0.12,0.6],r.dark,true,true)}
      {cube('diagnostic-post',[0,0.8,0],[0.09,1.3,0.09],r.steel)}
      {cube('diagnostic-shelf',[0,1.3,0.12],[0.7,0.05,0.48],r.cabinet,true,true)}
      {cube('screen-case',[0,1.64,-0.06],[0.64,0.4,0.07],r.dark,true)}
      {cube('screen',[0,1.64,-0.019],[0.55,0.31,0.01],r.bottleMat)}
      {[-0.25,0.25].map(x=>cyl(`diag-wheel-${x}`,[x,0.075,0],[0.15,0.08,0.15],r.rubber,[0,0,Math.PI/2]))}
    </group>
    <group position={[-10.7,2.25,-13.4]}>
      {cube('reel-bracket',[0,0,-0.1],[0.45,0.55,0.16],r.dark,true)}
      {cyl('air-reel',[0,0,0.12],[0.55,0.28,0.55],r.yellow,[Math.PI/2,0,0])}
      {cyl('air-reel-hub',[0,0,0.28],[0.25,0.06,0.25],r.dark,[Math.PI/2,0,0])}
      <mesh geometry={r.hose} material={r.rubber} position={[0,-1,0.1]} />
    </group>
    {/* Detailing extractor, hose and bottle station stay behind the arrival corridor. */}
    <group position={[6.8,-0.055,-11.65]}>
      {cyl('extractor-drum',[0,0.48,0],[0.58,0.65,0.58],r.steel)}
      {cyl('extractor-lid',[0,0.84,0],[0.64,0.12,0.64],r.dark)}
      {cube('extractor-handle',[0,0.98,0],[0.32,0.14,0.08],r.yellow,true)}
      {[-0.23,0.23].flatMap(x=>[-0.2,0.2].map(z=>cyl(`vac-wheel-${x}-${z}`,[x,0.08,z],[0.16,0.07,0.16],r.rubber,[0,0,Math.PI/2])))}
      <mesh geometry={r.hose} material={r.rubber} position={[0,0,0.28]} castShadow />
      {cube('wand',[0.55,0.65,0.12],[0.04,1.25,0.04],r.steel)}
    </group>
    {cube('bay-left', [0.1, -0.041, -5.0], [0.043, 0.012, 13.2], r.yellow)}
    {cube('bay-right', [7.4, -0.041, -5.0], [0.043, 0.012, 13.2], r.yellow)}
    {cube('bay-end', [3.75, -0.041, -11.6], [7.3, 0.012, 0.043], r.yellow)}
  </group>
}
