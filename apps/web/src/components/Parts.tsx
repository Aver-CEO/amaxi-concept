/**
 * Технические иллюстрации деталей и работ (собственная отрисовка проекта, права не требуются).
 * Стиль - линейный чертёж как в электронных каталогах запчастей: контур, осевые линии, один жёлтый акцент.
 * Это схематичные иллюстрации типа товара, а не изображения конкретных артикулов.
 *
 * Цвет линий - currentColor, заливка поверхностей - var(--art-fill), акцент - var(--art-accent).
 */
import type { ReactNode } from 'react'

export type PartKey = 'oil' | 'battery' | 'filter' | 'brake' | 'chem' | 'wiper' | 'suspension' | 'acc'
export type ServiceArtKey = 'svcWrench' | 'svcMaint' | 'svcGlass' | 'svcElectric' | 'svcAc' | 'svcBody' | 'svcTuning'
type DrawingKey =
  | 'canister' | 'bottle' | 'battery' | 'charger' | 'spinFilter' | 'panelFilter' | 'fuelFilter' | 'pads' | 'disc' | 'hose'
  | 'aerosol' | 'blade' | 'bulb' | 'shock' | 'link' | 'belt' | 'plug' | 'triangle' | 'firstAid' | 'extinguisher' | 'compressor'
export type ArtKey = PartKey | ServiceArtKey | DrawingKey


const F = 'var(--art-fill, #fff)'
const A = 'var(--art-accent, #ffc400)'
const D = { strokeWidth: 1.25, opacity: 0.55 } // детали
const CL = { className: 'art-cl', strokeWidth: 1, strokeDasharray: '12 3 2 3' } // осевые линии

function Axis({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
  return <line x1={x1} y1={y1} x2={x2} y2={y2} {...CL} />
}

/* ---------- товары ---------- */
function Canister() {
  return (
    <>
      <Axis x1={120} y1={18} x2={120} y2={168} />
      <rect x="80" y="26" width="50" height="28" rx="7" fill={F} />
      <rect x="90" y="33" width="30" height="13" rx="4" />
      <rect x="68" y="50" width="104" height="110" rx="10" fill={F} />
      <rect x="140" y="38" width="20" height="14" rx="2" fill={F} />
      <rect x="135" y="28" width="30" height="11" rx="3" fill={A} />
      <rect x="82" y="78" width="76" height="56" rx="4" fill={F} />
      <rect x="82" y="78" width="76" height="11" rx="2" fill={A} />
      <path d="M92 102h52M92 112h34M92 122h44" {...D} />
      <path d="M75 62v88M165 62v88" {...D} />
    </>
  )
}

function Bottle() {
  return (
    <>
      <Axis x1={120} y1={14} x2={120} y2={170} />
      <rect x="106" y="22" width="28" height="13" rx="3" fill={A} />
      <rect x="110" y="35" width="20" height="16" fill={F} />
      <path d="M92 160V74q0-22 20-24h16q20 2 20 24v86a4 4 0 0 1-4 4H96a4 4 0 0 1-4-4z" fill={F} />
      <rect x="98" y="90" width="44" height="46" rx="3" fill={F} />
      <path d="M98 100h44" />
      <path d="M106 114h28M106 124h18" {...D} />
    </>
  )
}

function Battery() {
  return (
    <>
      <Axis x1={120} y1={30} x2={120} y2={170} />
      <rect x="58" y="42" width="20" height="16" rx="2" fill={A} />
      <rect x="162" y="42" width="20" height="16" rx="2" fill={F} />
      <rect x="34" y="56" width="172" height="18" rx="4" fill={F} />
      <rect x="38" y="74" width="164" height="86" rx="5" fill={F} />
      <path d="M62 66h12M68 61v10M160 66h12" />
      <rect x="62" y="94" width="116" height="44" rx="3" fill={F} />
      <rect x="62" y="94" width="116" height="9" rx="2" fill={A} />
      <path d="M76 116h60M76 126h36" {...D} />
      <path d="M44 84v68M196 84v68" {...D} />
    </>
  )
}

function Charger() {
  return (
    <>
      <path d="M100 138c0 18-28 14-40 24M140 138c0 18 28 14 40 24" />
      <path d="M46 160l16-6 6 10-16 6zM194 160l-16-6-6 10 16 6z" fill={A} />
      <rect x="56" y="40" width="128" height="100" rx="10" fill={F} />
      <rect x="70" y="56" width="62" height="32" rx="3" fill={F} />
      <path d="M78 72h20M78 80h34" {...D} />
      <circle cx="158" cy="72" r="15" fill={F} />
      <path d="M158 72l8-8" />
      <circle cx="158" cy="72" r="3" fill={A} />
      <path d="M70 106h100M70 118h100" {...D} />
      <rect x="56" y="126" width="128" height="14" rx="4" fill={A} />
    </>
  )
}

function SpinFilter() {
  const knurl = Array.from({ length: 10 }, (_, i) => 90 + i * 6.6)
  return (
    <>
      <Axis x1={120} y1={22} x2={120} y2={170} />
      <rect x="84" y="46" width="72" height="96" rx="5" fill={F} />
      <rect x="80" y="38" width="80" height="16" rx="5" fill={F} />
      {knurl.map((x) => <path key={x} d={`M${x} 40v12`} {...D} />)}
      <rect x="84" y="76" width="72" height="36" fill={A} />
      <path d="M96 88h40M96 98h24" strokeWidth="1.25" />
      <rect x="78" y="140" width="84" height="10" rx="3" fill={F} />
      <rect x="108" y="150" width="24" height="12" rx="2" fill={F} />
      <path d="M112 152v8M118 152v8M124 152v8M130 152v8" {...D} />
    </>
  )
}

function PanelFilter() {
  const P1 = [36, 84], P2 = [150, 50], P3 = [204, 86], P4 = [90, 120]
  const lerp = (a: number[], b: number[], t: number) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
  const pleats = Array.from({ length: 13 }, (_, i) => (i + 1) / 14)
  return (
    <>
      <path d={`M${P4} L${P3} L${P3[0]} ${P3[1] + 18} L${P4[0]} ${P4[1] + 18} Z`} fill={A} />
      <path d={`M${P1} L${P4} L${P4[0]} ${P4[1] + 18} L${P1[0]} ${P1[1] + 18} Z`} fill={F} />
      <path d={`M${P1} L${P2} L${P3} L${P4} Z`} fill={F} />
      {pleats.map((t) => {
        const a = lerp(P1, P2, t), b = lerp(P4, P3, t)
        return <path key={t} d={`M${a[0]} ${a[1]} L${b[0]} ${b[1]}`} {...D} />
      })}
      <path d={`M${lerp(P1, P4, 0.08)} L${lerp(P2, P3, 0.08)}`} {...D} />
      <path d={`M${lerp(P1, P4, 0.92)} L${lerp(P2, P3, 0.92)}`} {...D} />
    </>
  )
}

function FuelFilter() {
  return (
    <>
      <Axis x1={20} y1={94} x2={220} y2={94} />
      <rect x="34" y="86" width="30" height="16" rx="3" fill={F} />
      <rect x="176" y="86" width="30" height="16" rx="3" fill={F} />
      <rect x="60" y="66" width="120" height="56" rx="16" fill={F} />
      <rect x="76" y="64" width="10" height="60" rx="2" fill={A} />
      <path d="M100 74v40M112 74v40M124 74v40M136 74v40M148 74v40M160 74v40" {...D} />
      <path d="M106 138h40m-8-6l8 6-8 6" />
    </>
  )
}

function Pads() {
  const pad = (dy: number) => (
    <g transform={`translate(0 ${dy})`}>
      <path d="M44 86q76-54 152 0l-10 16q-66-40-132 0z" fill={F} />
      <path d="M62 98q58-36 116 0l-6 14q-52-28-104 0z" fill={A} />
      <circle cx="58" cy="86" r="3" fill={F} /><circle cx="182" cy="86" r="3" fill={F} />
    </g>
  )
  return <>{pad(-14)}{pad(36)}</>
}


function Disc({ withCaliper = true }: { withCaliper?: boolean }) {
  const holes = Array.from({ length: 12 }, (_, i) => i * 30)
  const bolts = [0, 72, 144, 216, 288]
  return (
    <>
      <Axis x1={36} y1={92} x2={204} y2={92} />
      <Axis x1={120} y1={8} x2={120} y2={176} />
      <g>
        <circle cx="120" cy="92" r="72" fill={F} />
        <circle cx="120" cy="92" r="66" {...D} />
        <circle cx="120" cy="92" r="34" fill={F} />
        {holes.map((a) => <circle key={a} cx="120" cy="42" r="3" transform={`rotate(${a + 15} 120 92)`} {...D} />)}
        {bolts.map((a) => <circle key={a} cx="120" cy="72" r="4.5" fill={F} transform={`rotate(${a} 120 92)`} />)}
        <circle cx="120" cy="92" r="10" fill={F} />
      </g>
      {withCaliper && <path d="M170 36q38 56 0 112l16 8q46-64 0-128z" fill={A} />}
      {withCaliper && <path d="M190 64v56" {...D} />}
    </>
  )
}

function Hose() {
  return (
    <>
      <path d="M50 132c40 0 46-72 86-72s44 30 64 0" strokeWidth="13" />
      <path d="M50 132c40 0 46-72 86-72s44 30 64 0" stroke={F} strokeWidth="9" />
      <path d="M50 132c40 0 46-72 86-72s44 30 64 0" strokeDasharray="2 6" {...D} />
      <circle cx="32" cy="132" r="13" fill={F} /><circle cx="32" cy="132" r="5" />
      <rect x="44" y="124" width="16" height="16" rx="2" fill={A} />
      <path d="M200 60l14-14" strokeWidth="9" />
      <rect x="198" y="47" width="18" height="14" rx="2" fill={A} transform="rotate(-45 207 54)" />
      <rect x="210" y="34" width="18" height="16" rx="2" fill={F} transform="rotate(-45 219 42)" />
      <path d="M215 38l8 8" {...D} />
    </>
  )
}

function Aerosol() {
  return (
    <>
      <Axis x1={120} y1={16} x2={120} y2={170} />
      <rect x="106" y="26" width="28" height="18" rx="4" fill={A} />
      <rect x="132" y="31" width="10" height="6" rx="1" fill={F} />
      <path d="M94 160V66q0-20 26-22 26 2 26 22v94a4 4 0 0 1-4 4H98a4 4 0 0 1-4-4z" fill={F} />
      <path d="M94 76h52M94 152h52" {...D} />
      <rect x="100" y="92" width="40" height="44" rx="3" fill={F} />
      <path d="M106 106h28M106 116h18" {...D} />
      <path d="M152 30h0M160 26h0M160 36h0M168 30h0M176 24h0M176 38h0" strokeWidth="3.5" opacity=".5" />
    </>
  )
}

function Blade() {
  return (
    <g transform="rotate(-16 120 92)">
      <Axis x1={14} y1={92} x2={226} y2={92} />
      <path d="M26 98q94-24 188 0z" fill={F} />
      <rect x="24" y="96" width="192" height="10" rx="5" fill={F} />
      <path d="M28 110h184" strokeWidth="2.5" />
      <rect x="104" y="80" width="32" height="22" rx="3" fill={A} />
      <path d="M112 86h16" {...D} />
      <rect x="20" y="94" width="10" height="14" rx="3" fill={F} />
      <rect x="210" y="94" width="10" height="14" rx="3" fill={F} />
    </g>
  )
}

function Bulb() {
  return (
    <>
      <Axis x1={120} y1={14} x2={120} y2={172} />
      <path d="M106 96V42q0-16 14-16t14 16v54z" fill={F} />
      <path d="M114 36h12" strokeWidth="3" />
      <path d="M114 50l12 5-12 5 12 5-12 5 12 5" {...D} />
      <path d="M115 96V78M125 96V78" {...D} />
      <rect x="92" y="96" width="56" height="10" rx="2" fill={A} />
      <rect x="102" y="106" width="36" height="30" rx="3" fill={F} />
      <path d="M112 136v22M128 136v22" strokeWidth="3" />
    </>
  )
}

function Shock() {
  const coil = Array.from({ length: 8 }, (_, i) => `${i % 2 ? 150 : 90},${54 + i * 9.5}`).join(' ')
  return (
    <>
      <Axis x1={120} y1={6} x2={120} y2={178} />
      <circle cx="120" cy="20" r="11" fill={F} /><circle cx="120" cy="20" r="4" />
      <rect x="115" y="30" width="10" height="66" fill={F} />
      <rect x="104" y="94" width="32" height="64" rx="4" fill={F} />
      <path d="M110 104v44" {...D} />
      <circle cx="120" cy="166" r="10" fill={F} /><circle cx="120" cy="166" r="4" />
      <rect x="86" y="46" width="68" height="7" rx="2" fill={F} />
      <rect x="86" y="122" width="68" height="7" rx="2" fill={F} />
      <polyline points={coil} strokeWidth="8" strokeLinejoin="round" />
      <polyline points={coil} stroke={A} strokeWidth="5" strokeLinejoin="round" />
    </>
  )
}

function Link() {
  return (
    <>
      <path d="M62 128L178 60" strokeWidth="12" />
      <path d="M62 128L178 60" stroke={F} strokeWidth="8" />
      {[[56, 132, 1], [184, 56, -1]].map(([x, y, s]) => (
        <g key={x}>
          <circle cx={x} cy={y} r="15" fill={F} />
          <circle cx={x} cy={y} r="6" {...D} />
          <rect x={x - 5} y={s > 0 ? y + 12 : y - 38} width="10" height="26" fill={F} />
          <path d={`M${x - 5} ${s > 0 ? y + 20 : y - 30}h10M${x - 5} ${s > 0 ? y + 26 : y - 24}h10`} {...D} />
          <rect x={x - 9} y={s > 0 ? y + 14 : y - 20} width="18" height="7" rx="1.5" fill={A} />
        </g>
      ))}
    </>
  )
}

function Belt() {
  return (
    <>
      <ellipse cx="120" cy="96" rx="92" ry="44" fill={F} />
      <ellipse cx="120" cy="94" rx="80" ry="34" fill="var(--art-bg, #e9ecef)" />
      <ellipse cx="120" cy="95" rx="86" ry="39" strokeDasharray="3 5" {...D} />
      <rect x="150" y="124" width="40" height="18" rx="3" fill={A} transform="rotate(-14 170 133)" />
      <path d="M160 132h20" {...D} transform="rotate(-14 170 133)" />
    </>
  )
}

function Plug() {
  return (
    <>
      <Axis x1={120} y1={8} x2={120} y2={176} />
      <rect x="113" y="16" width="14" height="14" rx="2" fill={F} />
      <rect x="106" y="30" width="28" height="52" rx="9" fill={F} />
      <path d="M106 42h28M106 52h28M106 62h28" {...D} />
      <rect x="96" y="82" width="48" height="20" rx="2" fill={A} />
      <path d="M108 82v20M132 82v20" strokeWidth="1.25" />
      <rect x="106" y="104" width="28" height="42" fill={F} />
      {[110, 118, 126, 134, 142].map((y) => <path key={y} d={`M106 ${y}l28-5`} {...D} />)}
      <path d="M120 146v8M132 146v14h-12" strokeWidth="2.5" />
    </>
  )
}

function Triangle() {
  return (
    <>
      <path d="M120 26L198 156H42z" fill={A} />
      <path d="M120 60L168 140H72z" fill={F} />
      <path d="M72 156l-14 14M168 156l14 14" />
      <path d="M120 82v32M120 124v4" strokeWidth="5" />
    </>
  )
}

function FirstAid() {
  return (
    <>
      <path d="M98 62V50q0-6 6-6h32q6 0 6 6v12" strokeWidth="4" />
      <rect x="52" y="62" width="136" height="94" rx="10" fill={F} />
      <path d="M52 80h136" {...D} />
      <path d="M112 92h16v14h14v16h-14v14h-16v-14H98v-16h14z" fill={A} />
    </>
  )
}

function Extinguisher() {
  return (
    <>
      <Axis x1={116} y1={14} x2={116} y2={172} />
      <path d="M100 40c-18 0-30 14-34 32" strokeWidth="3" />
      <path d="M62 70l-6 14 10 2z" fill={F} />
      <path d="M104 36h34l18-10" strokeWidth="3" />
      <rect x="104" y="26" width="24" height="18" rx="3" fill={F} />
      <circle cx="140" cy="44" r="7" fill={F} />
      <rect x="96" y="44" width="40" height="120" rx="16" fill={F} />
      <rect x="96" y="84" width="40" height="44" fill={A} />
      <path d="M104 100h24M104 110h16" strokeWidth="1.25" />
    </>
  )
}

function Compressor() {
  return (
    <>
      <path d="M180 112c22 0 26 30 8 36s-18 22 4 24" />
      <path d="M92 58V48q0-6 6-6h44q6 0 6 6v10" strokeWidth="5" />
      <rect x="50" y="58" width="140" height="92" rx="12" fill={F} />
      <circle cx="92" cy="104" r="24" fill={F} />
      <circle cx="92" cy="104" r="18" {...D} />
      <path d="M92 104l11-10" strokeWidth="2.5" />
      <circle cx="92" cy="104" r="3" fill={A} />
      <path d="M134 82h40M134 92h40M134 102h40M134 112h40" {...D} />
      <rect x="134" y="124" width="40" height="12" rx="3" fill={A} />
    </>
  )
}

/* ---------- автосервис ---------- */
function Tools() {
  return (
    <>
      <g transform="rotate(-32 120 92)">
        <rect x="56" y="86" width="132" height="12" rx="6" fill={F} />
        <circle cx="48" cy="92" r="20" fill={F} />
        <path d="M48 81l9.5 5.5v11L48 103l-9.5-5.5v-11z" />
        <circle cx="194" cy="92" r="17" fill={F} />
        <path d="M194 83l8 4.5v9L194 101l-8-4.5v-9z" />
      </g>
      <g transform="rotate(34 120 92)">
        <rect x="114" y="18" width="12" height="96" fill={F} />
        <path d="M114 18l6-8 6 8" fill={F} />
        <rect x="106" y="114" width="28" height="56" rx="8" fill={A} />
        <path d="M114 126v32M126 126v32" strokeWidth="1.25" />
      </g>
    </>
  )
}

function Maint() {
  return (
    <>
      <g transform="translate(-34 8) scale(.82)"><SpinFilter /></g>
      <g transform="translate(66 14) scale(.8)"><Canister /></g>
    </>
  )
}

function Glass() {
  return (
    <>
      <defs><clipPath id="art-glass"><path d="M38 146q4-88 30-102h104q26 14 30 102z" /></clipPath></defs>
      <path d="M38 146q4-88 30-102h104q26 14 30 102z" fill={F} />
      <g clipPath="url(#art-glass)">
        <path d="M120 30h100v130H120z" fill="currentColor" opacity=".12" stroke="none" />
        <path d="M70 54l-24 80M96 50l-34 96" {...D} />
      </g>
      <path d="M48 138q2-74 26-86h92q24 12 26 86" {...D} />
      <rect x="110" y="48" width="20" height="10" rx="2" fill={A} />
      <path d="M120 44v104" {...CL} />
    </>
  )
}

function Electric() {
  return (
    <>
      <path d="M104 156c0 14-20 10-28 20M136 156c0 14 20 10 28 20" />
      <rect x="70" y="20" width="100" height="140" rx="14" fill={A} />
      <rect x="80" y="30" width="80" height="120" rx="8" fill={F} />
      <rect x="90" y="40" width="60" height="28" rx="3" fill={F} />
      <path d="M98 54h16M120 54h20" strokeWidth="3" opacity=".6" />
      <circle cx="120" cy="104" r="22" fill={F} />
      <path d="M120 104l12-14" strokeWidth="2.5" />
      <path d="M120 82v4M98 104h4M138 104h4" {...D} />
      <circle cx="104" cy="140" r="4" fill={F} /><circle cx="136" cy="140" r="4" fill={F} />
    </>
  )
}

function Ac() {
  const blades = [0, 72, 144, 216, 288]
  return (
    <>
      <Axis x1={40} y1={92} x2={200} y2={92} />
      <Axis x1={120} y1={12} x2={120} y2={172} />
      <circle cx="120" cy="92" r="70" fill={F} />
      <circle cx="120" cy="92" r="62" {...D} />
      {blades.map((a) => <path key={a} d="M120 92q-6-30 6-52 18 10 10 40z" fill={F} transform={`rotate(${a} 120 92)`} />)}
      <circle cx="120" cy="92" r="13" fill={A} />
      <circle cx="120" cy="92" r="4" />
    </>
  )
}

function Body() {
  return (
    <>
      <Axis x1={14} y1={150} x2={226} y2={150} />
      <path d="M22 124q0-18 18-22l32-8q20-26 46-28h30q22 2 38 24l26 6q14 4 14 16v12h-20a24 24 0 0 0-46 0H90a24 24 0 0 0-46 0z" fill={F} />
      <path d="M80 94q16-20 38-20h12v20zM138 74h10q14 2 26 20h-36z" fill={F} />
      <path d="M134 98h40l-6 26h-34z" fill={A} />
      <path d="M128 74v50" {...D} />
      {[67, 157].map((x) => (
        <g key={x} className="art-wheel" style={{ transformOrigin: `${x}px 126px` }}>
          <circle cx={x} cy="126" r="20" fill={F} /><circle cx={x} cy="126" r="8" />
          {[0, 90, 180, 270].map((a) => <circle key={a} cx={x} cy="114" r="1.6" fill="currentColor" stroke="none" transform={`rotate(${a} ${x} 126)`} />)}
        </g>
      ))}
    </>
  )
}

function Wheel() {
  const spokes = [0, 72, 144, 216, 288]
  return (
    <>
      <Axis x1={36} y1={92} x2={204} y2={92} />
      <Axis x1={120} y1={8} x2={120} y2={176} />
      <circle cx="120" cy="92" r="74" fill={F} strokeWidth="2" />
      <circle cx="120" cy="92" r="66" {...D} />
      <circle cx="120" cy="92" r="54" fill={F} />
      {spokes.map((a) => <path key={a} d="M114 80l-6-34h24l-6 34" fill={F} transform={`rotate(${a} 120 92)`} />)}
      <circle cx="120" cy="92" r="16" fill={A} />
      {spokes.map((a) => <circle key={`n${a}`} cx="120" cy="82" r="2" transform={`rotate(${a + 36} 120 92)`} />)}
    </>
  )
}

const ART: Record<ArtKey, () => ReactNode> = {
  canister: Canister, bottle: Bottle, battery: Battery, charger: Charger, spinFilter: SpinFilter, panelFilter: PanelFilter,
  fuelFilter: FuelFilter, pads: Pads, disc: () => <Disc />, hose: Hose, aerosol: Aerosol, blade: Blade, bulb: Bulb, shock: Shock,
  link: Link, belt: Belt, plug: Plug, triangle: Triangle, firstAid: FirstAid, extinguisher: Extinguisher, compressor: Compressor,
  // категории
  oil: Canister, filter: SpinFilter, brake: () => <Disc />, chem: Aerosol, wiper: Blade, suspension: Shock, acc: Triangle,
  // автосервис
  svcWrench: Tools, svcMaint: Maint, svcGlass: Glass, svcElectric: Electric, svcAc: Ac, svcBody: Body, svcTuning: Wheel,
}

/** Иллюстрация по подкатегории товара: лампа рисуется лампой, а не щёткой своей категории. */
const BY_SUB: Record<string, DrawingKey> = {
  'engine-oil': 'canister', 'gear-oil': 'bottle', coolant: 'canister', 'brake-fluid': 'bottle',
  starter: 'battery', chargers: 'charger',
  'oil-filter': 'spinFilter', 'air-filter': 'panelFilter', 'cabin-filter': 'panelFilter', 'fuel-filter': 'fuelFilter',
  pads: 'pads', discs: 'disc', hoses: 'hose',
  additives: 'bottle', cleaners: 'aerosol', washer: 'canister',
  blades: 'blade', bulbs: 'bulb',
  shocks: 'shock', links: 'link', belts: 'belt', plugs: 'plug',
  signs: 'triangle', firstaid: 'firstAid', extinguishers: 'extinguisher', compressors: 'compressor',
}

export const artFor = (p: { sub: string; art: PartKey }): ArtKey => BY_SUB[p.sub] ?? p.art

/** Подпись для экранных дикторов: «Схема: <тип детали>». */
const ART_LABEL: Record<ArtKey, string> = {
  canister: 'канистра с жидкостью', bottle: 'флакон с жидкостью', battery: 'аккумулятор', charger: 'зарядное устройство',
  spinFilter: 'масляный фильтр', panelFilter: 'панельный фильтр', fuelFilter: 'топливный фильтр', pads: 'тормозные колодки',
  disc: 'тормозной диск', hose: 'тормозной шланг', aerosol: 'аэрозольный баллон', blade: 'щётка стеклоочистителя',
  bulb: 'автолампа', shock: 'амортизатор', link: 'стойка стабилизатора', belt: 'приводной ремень', plug: 'свеча зажигания',
  triangle: 'знак аварийной остановки', firstAid: 'аптечка', extinguisher: 'огнетушитель', compressor: 'компрессор',
  oil: 'канистра с маслом', filter: 'фильтр', brake: 'тормозной диск', chem: 'автохимия', wiper: 'щётка стеклоочистителя',
  suspension: 'амортизатор', acc: 'знак аварийной остановки',
  svcWrench: 'слесарные работы', svcMaint: 'техническое обслуживание', svcGlass: 'стёкла и тонировка',
  svcElectric: 'автоэлектрика', svcAc: 'кондиционер', svcBody: 'кузовные работы', svcTuning: 'колесо, тюнинг',
}

export function PartArt({ name, className = '' }: { name: ArtKey; className?: string }) {
  const Art = ART[name]
  return (
    <svg viewBox="0 0 240 184" className={`art ${className}`} role="img" aria-label={`Схема: ${ART_LABEL[name]}`} focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <Art />
      </g>
    </svg>
  )
}
