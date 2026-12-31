import { wearing } from '@/lib/levels'
import { sizeOf, srcOf, type Look, type Pose } from '@/lib/me'
import { Me } from './Me'

function Leg({ front = false, standing = false }: { front?: boolean; standing?: boolean }) {
  return <g className={standing ? undefined : front ? 'stride-near' : 'stride-far'} fill={front ? '#302c38' : '#1e1c29'}>
    <g className="stride-knee">
      <path fill="#fff9ec" d="M50 178h20l4 5q18-2 18 10l-1 3H49q-3-7 1-18Z" />
      <path fill="#81cafa" d="M49 183q7 1 7 8h-8m32-1q1-7 6-5l5 5Z" />
      <path d="M49 191h43M70 187l3-4m2 4 3-4" fill="none" />
      <path d="M46 144q10-9 27-1l-1 18 3 10-5 9-20 1-5-8 3-3Z" />
      <path d="M50 177l20-1 1 6-21 1Z" fill="#191726" />
      {front && <path stroke="#8ecaf1" strokeWidth="3" d="M57 144l2 16 5 14" />}
    </g>
    <path d="M47 104h25l2 27-2 4 2 11q-12 6-28 1l-1-12Z" />
    {front && <>
      <path stroke="#8ecaf1" strokeWidth="3" d="M56 110l1 36" />
      <path d="M48 124h18v14H48Zm0 5h18" />
      <path stroke="#ffefcd" d="M53 133h8" />
    </>}
  </g>
}

/** A planted stance for scenes with a floor. Retain the original expression,
 * accessories and hand-held props, including the room's selectable poses. */
export function Standing({ p, look = wearing(), stretch = false }: { p: Pose; look?: Look; stretch?: boolean }) {
  // These pictures already include a vehicle, bed, desk or kitchen counter.
  if (['ride', 'bed', 'work', 'study', 'cook', 'eat'].includes(p)) return <Me p={p} look={look} />

  const [w, h] = sizeOf(p, look)
  const width = 108 * w / h
  // Most right-hand props extend beyond the shoulder on the right.
  const offset = look === 'cape' ? 0 : ['hi', 'coffee', 'ok', 'party', 'gym', 'water', 'music', 'gardener', 'walk', 'wake'].includes(p)
    ? Math.max(0, (width - 83) / 2) : 0
  return <span className="standing" aria-hidden="true">
    <svg viewBox="0 0 140 200" preserveAspectRatio="xMidYMax meet" stroke="#13111e" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
      <ellipse cx="70" cy="194" rx="47" ry="5" fill="#281d42" opacity=".22" stroke="none" />
      <g transform="translate(118 -3) scale(-1 1)"><Leg standing /></g>
      <g transform="translate(23 0)"><Leg standing front /></g>
      <path fill="#272536" d="M43 99h54l-1 22-26-3-25 2Z" />
      <path fill="#74aed4" d="M36 100h68l-6 12q-29 6-56 0Z" />
      {stretch && [false, true].map(right => <g key={String(right)} transform={right ? 'translate(140 0) scale(-1 1)' : undefined}>
        <g className="stretch-arm">
          <path d="M44 89L22 76 12 39" fill="none" strokeWidth="16" />
          <path d="M44 89L22 76 12 39" fill="none" stroke="#f3c4a0" strokeWidth="12" />
          <path d="M44 89L27 79" stroke="#82c6ef" strokeWidth="19" />
          <path fill="#f3c4a0" d="M7 39q-7-12 1-15 10-5 11 5l-1 9Z" />
        </g>
      </g>)}
      <image href={srcOf(p, look)} x={70 - width / 2 + offset} y="1" width={width} height="108" />
    </svg>
  </span>
}

/** Keep the planner's face and headwear, with a separate articulated walking outfit. */
export function Walker({ look = wearing(), action = 'walk', month, previous }: {
  look?: Look
  action?: 'walk' | 'push' | 'sweep' | 'pull' | 'climb' | 'carry' | 'run'
  month?: string
  previous?: string
}) {
  const crown = look === 'crown', cape = look === 'cape'
  return <svg className="walker" data-action={action} viewBox="0 0 120 200" aria-hidden="true"
    stroke="#13111e" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
    {action === 'pull' && <g>
      <rect x="104" y="6" width="91" height="73" rx="7" fill="#fff9e9" />
      <path fill="#f65c42" d="M104 26V13q0-7 7-7h77q7 0 7 7v13Z" />
      <path d="M123 0v13M176 0v13" strokeWidth="6" />
      <text x="150" y="64" textAnchor="middle" fill="#25233a" stroke="none" fontSize="34" fontWeight="800">{month}</text>
    </g>}
    {action !== 'walk' && <g className="working-arm">
      <path d="M66 66L81 79 105 65" strokeWidth="17" fill="none" />
      <path d="M66 66L81 79 105 65" stroke="#ffefd5" strokeWidth="13" fill="none" />
      {action === 'sweep' && <g className="straw-broom">
        <path d="M99 35L126 168" strokeWidth="7" />
        <path d="M99 35L126 168" stroke="#cc8041" strokeWidth="4" />
        <path fill="#ffc650" d="M115 159l19-4 16 31-42 8Z" />
        <path d="M114 166l23-4m-18 29 2-16m9 14-2-15m12 13-6-14" fill="none" />
      </g>}
      {previous && <g className="old-sheet">
        <rect x="104" y="26" width="91" height="53" rx="4" fill="#fff9e9" />
        <text x="150" y="64" textAnchor="middle" fill="#25233a" stroke="none" fontSize="34" fontWeight="800">{previous}</text>
      </g>}
      <circle cx="105" cy="65" r="9" fill="#f6c5a2" />
    </g>}
    <Leg />
    <Leg front />
    <g className="stride-coat">
      {cape && <path fill="#d93416" d="M58 51Q23 60 6 111L50 101Z" />}
      <path fill="#f6c5a2" d="M53 42h16v22H53Z" />
      <path fill="#242339" d="M52 52q-18 3-19 29l-13 26 32 8 27-6q9-10 1-26L70 59Z" />
      <path fill="#90cdf3" d="M58 57l12 3q7 17 6 32l4 15q-8-5-22 0l5-26Z" />
      <path fill="#26243c" d="M50 51l13 12q4 35-9 54l-34-8 9-14 10-33Z" />
      <path fill="none" stroke="#fff0cf" strokeWidth="3" d="M24 105l30 7M49 54l11 9M49 98l8-11" />
      <path fill="#ffefd5" d="M41 61Q52 58 52 74l-7 6q10-1 9 7l-7 10q-18-3-20-14Z" />
      <path fill="#d2ae98" stroke="none" d="M30 82l14-5-6 6 11 2-8 7Z" />
      <path fill="#68bdf4" strokeWidth="1.3" d="M42 69c-6-6-11 2-3 9 12-3 10-11 3-9Z" />
      <path stroke="#fff0cf" strokeDasharray="1 10" strokeWidth="3" d="M60 69l-1 25-4 11" />
      {look === 'scarf' && <path fill="#ed502a" d="M49 49l23 6v7l-13-2-6 14-8-4 8-12-6-2Z" />}
      {look === 'medal' && <circle cx="69" cy="77" r="5" fill="#ffcc48" />}
      <svg x="0" y="0" width="120" height={crown ? 58 : 53} overflow="hidden">
        <image href={srcOf('happy', look)} x={cape ? 9 : 25} y="0"
          width={cape ? 102 : 70} height="92" />
      </svg>
    </g>
  </svg>
}
