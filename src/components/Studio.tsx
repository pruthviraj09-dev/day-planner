import { level } from '@/lib/levels'
import { prefs, setPrefs } from '@/lib/store'
import { Landscape } from './Landscape'
import { WeatherLayer } from './Town'

const studios = [
  ['Hills', '', 1100, 1],
  ['Rainy apartment', 'rain', 1050, 1],
  ['Japanese countryside', 'fields', 540, 1],
  ['Midnight coding desk', 'code', 1320, 2],
  ['Beachside café', 'beach', 880, 2],
  ['Mountain cabin', 'cabin', 1090, 3],
  ['Space station', 'space', 1300, 4],
  ['Cozy library', 'library', 1110, 5],
] as const

function selected() {
  const id = prefs().studio
  return studios.find(s => s[1] === id && s[3] <= level().n) ?? studios[0]
}

export function studioPose() {
  const poses = {
    '': 'smirk', rain: 'coffee', fields: 'calm', code: 'work', beach: 'holiday',
    cabin: 'sleepy', space: 'shocked', library: 'read'
  } as const
  return poses[selected()[1]]
}

export function StudioChoice() {
  const rank = level().n
  return <label className="studio-choice">Scene
    <select value={selected()[1]} onChange={e => setPrefs({ studio: e.target.value })}>
      {studios.map(([name, id,, need]) => <option key={id} value={id} disabled={rank < need}>
        {name}{rank < need && ' · Level ' + need}
      </option>)}
    </select>
  </label>
}

export function Studio({ progress }: { progress: number }) {
  const [, id, time] = selected()
  const scene = id === 'beach' ? 'coast' : id === 'cabin' ? 'alpine' : id === 'fields' ? 'heather' : prefs().scene
  return <div className="studio" data-place={id} aria-hidden="true">
    <Landscape t={time} scene={scene} />
    <div className="dim" style={{ opacity: Math.min(1, progress / 100) }}><Landscape t={1300} scene={scene} /></div>
    {id === 'rain' && <WeatherLayer code={63} />}
    {(id === 'rain' || id === 'code') && <div className="skyline">
      {Array.from({length: 18}, (_, i) => <i key={i} style={{height: 25 + i * 37 % 75 + '%'}} />)}
    </div>}
    {id === 'code' && <div className="terminal"><i /><i /><i /><i /><i /></div>}
    {id === 'fields' && <><div className="peak" /><div className="train" /></>}
    {id === 'beach' && <div className="surf" />}
    {id === 'space' && <div className="planet" />}
    {id === 'library' && <div className="bookcases" />}
    {(id === 'rain' || id === 'cabin') && <div className="panes" />}
    {id && <div className="tabletop"><i /></div>}
  </div>
}
