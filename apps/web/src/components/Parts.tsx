/**
 * Оригинальные векторные иллюстрации автозапчастей (нарисованы для проекта, права не требуются).
 * Градиенты объявлены один раз в <PartDefs /> и используются всеми иллюстрациями.
 */
import type { ReactNode } from 'react'

export type PartKey = 'oil' | 'battery' | 'filter' | 'brake' | 'chem' | 'wiper' | 'suspension' | 'acc'
export type ServiceArtKey = 'svcWrench' | 'svcMaint' | 'svcGlass' | 'svcElectric' | 'svcAc' | 'svcBody' | 'svcTuning'
export type ArtKey = PartKey | ServiceArtKey

export function PartDefs() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden focusable="false">
      <defs>
        <linearGradient id="pg-metal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f2f4f7" /><stop offset=".5" stopColor="#b4bcc7" /><stop offset="1" stopColor="#7d8693" />
        </linearGradient>
        <linearGradient id="pg-dark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3b424d" /><stop offset="1" stopColor="#14171c" />
        </linearGradient>
        <linearGradient id="pg-yel" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffd84a" /><stop offset="1" stopColor="#f0a800" />
        </linearGradient>
        <linearGradient id="pg-glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4a5666" stopOpacity=".55" /><stop offset="1" stopColor="#1d232b" stopOpacity=".7" />
        </linearGradient>
        <radialGradient id="pg-shadow"><stop offset="0" stopColor="#000" stopOpacity=".5" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
      </defs>
    </svg>
  )
}

const Shadow = ({ y = 166, rx = 70 }: { y?: number; rx?: number }) => <ellipse cx="120" cy={y} rx={rx} ry="8" fill="url(#pg-shadow)" />

function Oil() {
  return (
    <>
      <Shadow />
      <rect x="62" y="52" width="116" height="110" rx="18" fill="url(#pg-dark)" stroke="#4a525e" />
      <rect x="72" y="24" width="62" height="32" rx="12" fill="none" stroke="#2b313a" strokeWidth="9" />
      <rect x="142" y="36" width="24" height="18" rx="4" fill="url(#pg-yel)" />
      <rect x="76" y="84" width="88" height="58" rx="8" fill="#f6f5f1" />
      <rect x="76" y="84" width="88" height="15" rx="8" fill="url(#pg-yel)" />
      <path d="M120 106c-8 10-12 15-12 20a12 12 0 0 0 24 0c0-5-4-10-12-20z" fill="#14171c" />
      <rect x="68" y="62" width="6" height="92" rx="3" fill="#fff" opacity=".14" />
    </>
  )
}

function Battery() {
  return (
    <>
      <Shadow />
      <rect x="56" y="46" width="28" height="20" rx="3" fill="url(#pg-metal)" />
      <rect x="156" y="46" width="28" height="20" rx="3" fill="url(#pg-metal)" />
      <path d="M64 56h12M70 50v12" stroke="#14171c" strokeWidth="3" strokeLinecap="round" />
      <path d="M164 56h12" stroke="#14171c" strokeWidth="3" strokeLinecap="round" />
      <rect x="34" y="64" width="172" height="96" rx="12" fill="url(#pg-dark)" stroke="#4a525e" />
      <rect x="34" y="64" width="172" height="20" rx="10" fill="#2b313a" />
      <rect x="62" y="98" width="116" height="42" rx="7" fill="url(#pg-yel)" />
      <path d="M126 102l-15 21h11l-4 14 17-23h-11z" fill="#14171c" />
      <rect x="40" y="90" width="5" height="62" rx="2.5" fill="#fff" opacity=".12" />
    </>
  )
}

function FilterArt() {
  return (
    <>
      <Shadow />
      <rect x="74" y="128" width="92" height="16" rx="5" fill="url(#pg-metal)" />
      {[88, 104, 120, 136, 152].map((x) => <circle key={x} cx={x} cy="136" r="2.6" fill="#4a525e" />)}
      <rect x="112" y="144" width="16" height="12" rx="2" fill="url(#pg-dark)" />
      <path d="M84 126V58c0-16 16-24 36-24s36 8 36 24v68z" fill="url(#pg-yel)" />
      {[96, 106, 134, 144].map((x) => <rect key={x} x={x} y="46" width="2.5" height="76" fill="#b57e00" opacity=".35" />)}
      <rect x="84" y="70" width="72" height="38" fill="#14171c" />
      <rect x="94" y="80" width="38" height="5" rx="2.5" fill="#f6f5f1" />
      <rect x="94" y="91" width="24" height="4" rx="2" fill="#8b93a0" />
      <rect x="88" y="44" width="6" height="76" rx="3" fill="#fff" opacity=".3" />
    </>
  )
}

function Brake() {
  const slots = Array.from({ length: 20 }, (_, i) => i * 18)
  return (
    <>
      <Shadow y={170} rx={76} />
      <g className="spin-slow">
        <circle cx="120" cy="92" r="72" fill="url(#pg-metal)" stroke="#6b7480" />
        <circle cx="120" cy="92" r="46" fill="#cfd5dc" stroke="#8d96a2" />
        {slots.map((a) => (
          <rect key={a} x="117.5" y="28" width="5" height="22" rx="2.5" fill="#2b313a" opacity=".85" transform={`rotate(${a} 120 92)`} />
        ))}
        <circle cx="120" cy="92" r="32" fill="url(#pg-dark)" />
        {[0, 72, 144, 216, 288].map((a) => (
          <circle key={a} cx="120" cy="74" r="4.5" fill="#8b93a0" transform={`rotate(${a} 120 92)`} />
        ))}
        <circle cx="120" cy="92" r="9" fill="url(#pg-metal)" />
      </g>
      <path d="M178 46A74 74 0 0 1 178 138" fill="none" stroke="url(#pg-yel)" strokeWidth="26" strokeLinecap="round" />
      <path d="M172 52A66 66 0 0 1 172 132" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".35" />
      <rect x="182" y="76" width="14" height="32" rx="4" fill="#14171c" />
    </>
  )
}

function Chem() {
  return (
    <>
      <Shadow />
      <path d="M86 70c0-18 12-26 34-26s34 8 34 26v86a8 8 0 0 1-8 8H94a8 8 0 0 1-8-8z" fill="url(#pg-dark)" stroke="#4a525e" />
      <rect x="102" y="24" width="36" height="12" rx="3" fill="url(#pg-yel)" />
      <rect x="110" y="34" width="20" height="14" rx="2" fill="url(#pg-metal)" />
      <rect x="86" y="92" width="68" height="46" fill="url(#pg-yel)" />
      <path d="M120 100c-6 8-9 12-9 16a9 9 0 0 0 18 0c0-4-3-8-9-16z" fill="#14171c" />
      <rect x="92" y="60" width="5" height="96" rx="2.5" fill="#fff" opacity=".13" />
      {[[150, 30, 3.5], [162, 22, 2.5], [170, 36, 3], [158, 42, 2], [182, 28, 2]].map(([x, y, r]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r={r} fill="#ffd84a" opacity=".8" />
      ))}
    </>
  )
}

function Wiper() {
  return (
    <>
      <path d="M22 148L56 34h128l34 114z" fill="url(#pg-glass)" stroke="#4a525e" />
      <path d="M62 44h38L52 142H30z" fill="#fff" opacity=".07" />
      <path d="M154 140A88 88 0 0 0 66 70" fill="none" stroke="#fff" strokeWidth="1.5" strokeDasharray="3 5" opacity=".35" />
      <line x1="156" y1="142" x2="96" y2="74" stroke="url(#pg-metal)" strokeWidth="5" strokeLinecap="round" />
      <line x1="64" y1="94" x2="134" y2="52" stroke="#0b0d10" strokeWidth="8" strokeLinecap="round" />
      <line x1="66" y1="89" x2="132" y2="49" stroke="url(#pg-yel)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="156" cy="142" r="7" fill="url(#pg-metal)" />
      {[[176, 76], [190, 100], [166, 112], [38, 120]].map(([x, y]) => (
        <path key={`${x}${y}`} d={`M${x} ${y - 6}c-4 5-6 8-6 11a6 6 0 0 0 12 0c0-3-2-6-6-11z`} fill="#9fb4cc" opacity=".6" />
      ))}
      <Shadow y={168} rx={90} />
    </>
  )
}

function Suspension() {
  const pts = Array.from({ length: 9 }, (_, i) => `${i % 2 ? 150 : 90},${48 + i * 11}`).join(' ')
  return (
    <>
      <Shadow />
      <rect x="114" y="22" width="12" height="62" rx="4" fill="url(#pg-metal)" />
      <rect x="98" y="14" width="44" height="14" rx="5" fill="url(#pg-dark)" stroke="#4a525e" />
      <rect x="102" y="84" width="36" height="66" rx="8" fill="url(#pg-dark)" stroke="#4a525e" />
      <polyline points={pts} fill="none" stroke="url(#pg-yel)" strokeWidth="7" strokeLinejoin="round" strokeLinecap="round" />
      <rect x="86" y="46" width="68" height="6" rx="3" fill="url(#pg-metal)" />
      <rect x="86" y="136" width="68" height="6" rx="3" fill="url(#pg-metal)" />
      <circle cx="120" cy="158" r="11" fill="url(#pg-dark)" stroke="#8b93a0" strokeWidth="3" />
      <circle cx="120" cy="158" r="4" fill="#8b93a0" />
      <rect x="106" y="92" width="4" height="48" rx="2" fill="#fff" opacity=".14" />
    </>
  )
}

function Acc() {
  return (
    <>
      <Shadow rx={90} />
      <path d="M92 26l74 126H18z" fill="#e5392b" stroke="#b02a1f" strokeWidth="2" strokeLinejoin="round" />
      <path d="M92 56l48 80H44z" fill="#fff" />
      <rect x="89" y="80" width="6" height="30" rx="3" fill="#14171c" />
      <circle cx="92" cy="123" r="4" fill="#14171c" />
      <path d="M170 106v-8a6 6 0 0 1 6-6h20a6 6 0 0 1 6 6v8" fill="none" stroke="#2b313a" strokeWidth="5" />
      <rect x="150" y="106" width="76" height="52" rx="8" fill="#f6f5f1" stroke="#c9ccd1" />
      <rect x="180" y="116" width="14" height="32" rx="2" fill="#e5392b" />
      <rect x="171" y="125" width="32" height="14" rx="2" fill="#e5392b" />
    </>
  )
}

/* ---------- Автосервис ---------- */
function Wrench() {
  const head = (
    <>
      <circle cx="120" cy="38" r="26" fill="url(#pg-metal)" />
      <rect x="111" y="10" width="18" height="28" rx="3" fill="#191d23" />
    </>
  )
  return (
    <>
      <Shadow />
      <g transform="rotate(-38 120 92)">
        <rect x="108" y="40" width="24" height="124" rx="12" fill="url(#pg-metal)" />
        {head}
      </g>
      <g transform="rotate(38 120 92)">
        <rect x="108" y="40" width="24" height="124" rx="12" fill="url(#pg-yel)" />
        <circle cx="120" cy="38" r="26" fill="url(#pg-yel)" />
        <rect x="111" y="10" width="18" height="28" rx="3" fill="#191d23" />
      </g>
    </>
  )
}

function Maint() {
  const teeth = Array.from({ length: 10 }, (_, i) => i * 36)
  return (
    <>
      <Shadow />
      <g transform="translate(-14 -6)">
        {teeth.map((a) => <rect key={a} x="110" y="22" width="20" height="26" rx="4" fill="url(#pg-metal)" transform={`rotate(${a} 120 92)`} />)}
        <circle cx="120" cy="92" r="52" fill="url(#pg-metal)" stroke="#6b7480" />
        <circle cx="120" cy="92" r="30" fill="#191d23" />
        <circle cx="120" cy="92" r="12" fill="url(#pg-yel)" />
      </g>
      <path d="M176 84c-12 18-18 26-18 34a18 18 0 0 0 36 0c0-8-6-16-18-34z" fill="url(#pg-yel)" stroke="#b57e00" />
      <path d="M170 118a8 8 0 0 0 7 8" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".6" />
    </>
  )
}

function Glass() {
  return (
    <>
      <defs><clipPath id="pg-clip-glass"><path d="M24 148L58 32h124l34 116z" /></clipPath></defs>
      <path d="M24 148L58 32h124l34 116z" fill="#9fb4cc" opacity=".35" stroke="#5a6572" />
      <g clipPath="url(#pg-clip-glass)">
        <rect x="120" y="20" width="120" height="140" fill="#0b0d10" opacity=".78" />
        <rect x="100" y="20" width="10" height="140" fill="#fff" opacity=".08" transform="skewX(-18)" />
        <rect x="70" y="20" width="22" height="140" fill="#fff" opacity=".14" transform="skewX(-18)" />
      </g>
      <line x1="120" y1="32" x2="120" y2="148" stroke="url(#pg-yel)" strokeWidth="2.5" strokeDasharray="5 5" />
      <rect x="44" y="154" width="152" height="9" rx="4.5" fill="url(#pg-dark)" stroke="#4a525e" />
    </>
  )
}

function Electric() {
  return (
    <>
      <Shadow />
      <rect x="107" y="16" width="26" height="62" rx="7" fill="#f6f5f1" />
      {[28, 40, 52].map((y) => <rect key={y} x="105" y={y} width="30" height="4" rx="2" fill="#d4d7dc" />)}
      <rect x="100" y="76" width="40" height="30" rx="4" fill="url(#pg-metal)" />
      <path d="M100 91h40" stroke="#6b7480" />
      <rect x="110" y="106" width="20" height="30" fill="url(#pg-metal)" />
      {[112, 118, 124, 130].map((y) => <line key={y} x1="110" x2="130" y1={y} y2={y} stroke="#6b7480" />)}
      <rect x="118" y="136" width="4" height="8" fill="#8b93a0" />
      <polyline points="86,150 108,138 100,126 126,118 118,106 150,98" fill="none" stroke="url(#pg-yel)" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" transform="translate(0 28) scale(1 .9)" />
      <circle cx="120" cy="152" r="22" fill="#ffc400" opacity=".16" />
    </>
  )
}

function Ac() {
  const arms = [0, 60, 120]
  return (
    <>
      <rect x="28" y="40" width="184" height="104" rx="16" fill="url(#pg-dark)" stroke="#4a525e" />
      {[58, 78, 98, 118].map((y) => <rect key={y} x="44" y={y} width="152" height="8" rx="4" fill="#0b0d10" stroke="#3b424d" />)}
      <g transform="translate(120 92)" stroke="#bfe6ff" strokeWidth="5" strokeLinecap="round">
        {arms.map((a) => <line key={a} x1="0" y1="-34" x2="0" y2="34" transform={`rotate(${a})`} />)}
        {arms.map((a) => (
          <g key={`b${a}`} transform={`rotate(${a})`} strokeWidth="3.5">
            <polyline points="-8,-27 0,-20 8,-27" fill="none" />
            <polyline points="-8,27 0,20 8,27" fill="none" />
          </g>
        ))}
      </g>
      <circle cx="120" cy="92" r="46" fill="none" stroke="#ffc400" strokeWidth="2" strokeDasharray="4 6" opacity=".7" />
    </>
  )
}

function Body() {
  return (
    <>
      <Shadow rx={92} y={164} />
      <path d="M14 128v-22c0-8 6-12 12-14l32-8c10-20 26-30 46-30h36c18 0 32 8 44 24l28 8c8 2 14 8 14 18v24z" fill="url(#pg-yel)" stroke="#b57e00" />
      <path d="M70 84c8-14 18-20 34-20h30c12 0 22 6 30 20z" fill="#191d23" />
      <line x1="122" y1="64" x2="122" y2="84" stroke="#ffc400" strokeWidth="2.5" />
      <rect x="14" y="124" width="212" height="12" rx="6" fill="url(#pg-dark)" />
      {[62, 182].map((x) => (
        <g key={x}>
          <circle cx={x} cy="136" r="22" fill="#0b0d10" />
          <circle cx={x} cy="136" r="12" fill="url(#pg-metal)" />
          <circle cx={x} cy="136" r="4" fill="#191d23" />
        </g>
      ))}
      <path d="M92 104c14-6 30-6 44 0" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".5" />
    </>
  )
}

function Tuning() {
  const spokes = [0, 72, 144, 216, 288]
  return (
    <>
      <Shadow y={170} rx={76} />
      <circle cx="120" cy="92" r="76" fill="#0b0d10" stroke="#2b313a" strokeWidth="3" />
      <circle cx="120" cy="92" r="62" fill="url(#pg-metal)" stroke="#6b7480" />
      <circle cx="120" cy="92" r="52" fill="#191d23" />
      {spokes.map((a) => (
        <path key={a} d="M114 92L110 44h20l-4 48z" fill="url(#pg-metal)" stroke="#6b7480" transform={`rotate(${a} 120 92)`} />
      ))}
      <circle cx="120" cy="92" r="15" fill="url(#pg-yel)" stroke="#b57e00" />
      {spokes.map((a) => <circle key={`l${a}`} cx="120" cy="77" r="2" fill="#191d23" transform={`rotate(${a} 120 92)`} />)}
      <path d="M62 52A66 66 0 0 1 112 28" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".3" />
    </>
  )
}

const ART: Record<ArtKey, () => ReactNode> = {
  oil: Oil, battery: Battery, filter: FilterArt, brake: Brake, chem: Chem, wiper: Wiper, suspension: Suspension, acc: Acc,
  svcWrench: Wrench, svcMaint: Maint, svcGlass: Glass, svcElectric: Electric, svcAc: Ac, svcBody: Body, svcTuning: Tuning,
}

export function PartArt({ name, className = '' }: { name: ArtKey; className?: string }) {
  const Art = ART[name]
  return (
    <svg viewBox="0 0 240 180" className={className} role="img" aria-hidden focusable="false">
      <Art />
    </svg>
  )
}
