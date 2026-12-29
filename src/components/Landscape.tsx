'use client'
/* Four ridges, palest furthest away, with the sun or moon crossing behind them. */
export const SCENES: { id: string; name: string; need: number; c: [string, string, string, string] }[] = [
  { id: '', name: 'Blue hills', need: 0, c: ['#a4daf7', '#5fbaec', '#1f8ccb', '#075684'] },
  { id: 'coast', name: 'Coast', need: 1, c: ['#a3e3de', '#52c3c1', '#1e909b', '#0e5265'] },
  { id: 'canyon', name: 'Canyon', need: 3, c: ['#ffc39b', '#fb8f63', '#d2553f', '#7c2738'] },
  { id: 'heather', name: 'Heather moor', need: 5, c: ['#e3bdf2', '#c183de', '#8a48b5', '#4a2173'] },
  { id: 'alpine', name: 'Alpine', need: 10, c: ['#dbe4ea', '#a4b8c7', '#5f7d95', '#294358'] },
  { id: 'autumn', name: 'Autumn', need: 20, c: ['#ffdc82', '#f9ae3c', '#d9712a', '#7d3520'] }]

const RIDGE = ['M0 118C110 92 190 60 300 84s170 40 280 4 190-62 300-26 200 52 320 14v224H0z', 'M0 168c130-10 200-66 330-48s170 62 300 40 210-74 330-46 160 40 240 18v168H0z',
  'M0 206c160 8 250-44 400-34s230 58 380 34 260-54 420-20v114H0z', 'M0 262c200-40 340-28 520-10s420 4 680-34v82H0z']
const PINES = [96, 118, 146, 860, 884, 902, 1010, 1034]
export function Landscape({ t, scene = '', children }: { t: number; scene?: string; children?: React.ReactNode }) {
  const night = t < 330 || t > 1170, sky = night ? 'night' : t < 480 ? 'dawn' : t > 1020 ? 'dusk' : 'noon', c = (SCENES.find(s => s.id === scene) ?? SCENES[0]).c
  const p = night ? ((t + 1440 - 1170) % 1440) / 600 : (t - 330) / 840, tone = (x: string) => night ? `color-mix(in srgb, ${x} 42%, #0a2036)` : sky === 'dusk' ? `color-mix(in srgb, ${x} 80%, #6b3550)` : x
  return <div className={`land ${sky}`}>
    {night && <svg className="stars" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true" fill="#fff">{Array.from({ length: 46 }, (_, i) => <circle key={i} cx={(i * 397) % 1200} cy={(i * 151) % 190} r={i % 7 ? .9 : 1.700} opacity={.35 + (i % 5) * .13} />)}</svg>}
    <i className="orb" style={{ left: `${54 + p * 38}%`, top: `${72 - 56 * Math.sin(p * Math.PI)}%` }} />
    {!night && <svg className="clouds" viewBox="0 0 1200 260" preserveAspectRatio="xMidYMin slice" aria-hidden="true" fill="#fff">{[[330, 214, .8], [760, 196, .7], [1040, 90, .9]].map(([x, y, s], i) => <g key={x} style={{ animationDuration: `${70 + i * 26}s` }}><path transform={`translate(${x} ${y}) scale(${s})`} d="M-92 22a24 24 0 0 1 8-47 42 42 0 0 1 76-20 33 33 0 0 1 54 18 25 25 0 0 1 42 49z" /></g>)}</svg>}
    <svg className="ridges" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">{RIDGE.map((d, i) => <path key={i} d={d} fill={tone(c[i])} />)}
      <g fill={tone(c[3])}>{PINES.map((x, i) => { const h = 30 + (i * 13) % 20, y = 262; return <path key={x} d={`M${x} ${y - h}l${h * .2} ${h * .45}h-${h * .08}l${h * .16} ${h * .55}h-${h * .56}l${h * .16}-${h * .55}h-${h * .08}z`} /> })}</g></svg>
    {children}</div>
}
