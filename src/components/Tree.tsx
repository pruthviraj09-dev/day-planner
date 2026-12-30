import { tree } from '@/lib/invest'

const K = '#0b0b10', LEAF = ['#4fb477', '#5fc98a', '#3f9d66']
/** Where the leaves sit at each size: x, y, size, and which green. */
const LEAVES: [number, number, number, number][][] = [[], [[52, 88, 9, 0], [70, 84, 10, 1]], [[46, 78, 12, 0], [76, 74, 13, 1], [60, 62, 14, 2]], [[38, 66, 17, 0], [84, 62, 18, 2], [60, 48, 21, 1]], [[30, 60, 20, 0], [92, 58, 20, 2], [44, 38, 21, 2], [78, 36, 21, 0], [60, 50, 23, 1]], [[26, 60, 22, 0], [96, 58, 22, 2], [38, 34, 23, 2], [84, 32, 23, 0], [60, 20, 20, 1], [60, 48, 26, 1]]]
const FRUIT = [[60, 48], [38, 60], [84, 56], [48, 32], [76, 32], [28, 48], [94, 46], [60, 66]]
/** A tree in a pot. One gold coin for each investment once it is big enough, and droopy when a monthly amount is late. */
export function TreePic() {
  const t = tree(), o = { stroke: K, strokeWidth: 3.5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }, top = [0, 90, 72, 58, 50, 46][t.stage], w = [0, 4, 5, 8, 11, 13][t.stage]
  return <svg className={`tree${t.dry ? ' dry' : ''}`} viewBox="0 0 122 150" role="img" aria-label={`${t.name}${t.dry ? ', thirsty' : ''}`}>
    <g className="crown">{t.stage > 0 && <><path d={`M60 116Q${t.dry ? 66 : 57} 100 60 ${top}`} fill="none" stroke={K} strokeWidth={w + 6} strokeLinecap="round" /><path d={`M60 116Q${t.dry ? 66 : 57} 100 60 ${top}`} fill="none" stroke={t.stage < 3 ? '#4fb477' : '#9a6238'} strokeWidth={w} strokeLinecap="round" /></>}
      {LEAVES[t.stage].map(([x, y, r, c], i) => t.stage < 3 ? <ellipse key={i} cx={x} cy={y} rx={r} ry={r * .62} transform={`rotate(${(x < 60 ? 28 : -28) * (t.dry ? -1.4 : 1)} ${x} ${y})`} fill={LEAF[c]} {...o} /> : <circle key={i} cx={x} cy={y} r={r} fill={LEAF[c]} {...o} />)}
      {t.stage > 2 && FRUIT.slice(0, Math.min(t.fruit, 8)).map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r="7" fill="#ffc22e" {...o} strokeWidth={3} /><path d={`M${x} ${y - 3}v6`} stroke="#a86c00" strokeWidth="2.4" strokeLinecap="round" /></g>)}</g>
    <path d="M32 112H88L82 146H38z" fill="#e0714a" {...o} /><path d="M27 104H93V116H27z" fill="#ee8a62" {...o} /><path d="M53 129q3-5 7 0 4-5 7 0-1 5-7 8-6-3-7-8z" fill="#ffd9c4" />
    {t.dry && <path d="M101 74c-8 12-6 19 0 19s8-7 0-19z" fill="#5cbcf0" {...o} strokeWidth={3} />}</svg>
}
