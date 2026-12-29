// Composite the dressed PFP into a seated pose. Coordinates are shared by the
// frame, rider and contact points so every outfit fits the same motorcycle.
import sharp from 'sharp'

const ink = '#22202b'
const paint = '#883d38'
const steel = '#b6c6cb'
const leather = '#684335'
const skin = '#efc19d'
const svg = content => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="960" height="660" viewBox="0 0 320 220"><g stroke="${ink}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${content}</g></svg>`)
const path = (d, fill) => `<path d="${d}" fill="${fill}"/>`
const tube = (d, color, width) => `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${width + 3}"/><path d="${d}" fill="none" stroke="${color}" stroke-width="${width}"/>`
function wheel(x) {
  const spokes = Array.from({length: 10}, (_, i) => `<path transform="rotate(${i * 36})" d="M0 -5L5 -24" stroke="#778897" stroke-width="2"/>`).join('')
  return `<g transform="translate(${x} 177)"><circle r="38" fill="#34343a"/><circle r="27" fill="#e1ddc9"/><circle r="22" fill="#536170"/>${spokes}<circle r="9" fill="${steel}"/></g>`
}
const chassis = [
  wheel(58), wheel(258),
  tube('M58 177L114 139 139 180 191 180 216 113 120 137Z', '#54535a', 6),
  path('M18 166Q20 141 45 134Q76 124 98 148L92 155Q62 128 29 161Z', paint),
  path('M218 157Q234 126 266 135Q285 139 293 153Q259 135 229 163Z', paint),
  tube('M214 101L258 177', steel, 7),
  path('M140 144L129 129 142 122 157 143 171 120 185 128 169 153Z', '#56616b'),
  tube('M135 133L147 127M139 139L151 133M168 128L182 135M165 134L178 141', steel, 2),
  '<ellipse cx="158" cy="157" rx="18" ry="15" fill="#a5b2bc"/>',
  tube('M170 147Q194 177 165 179L74 185M145 148Q162 163 141 167L70 175', steel, 5),
  path('M143 131Q147 109 171 104Q187 101 209 111Q206 126 179 135Q161 141 143 131Z', paint),
  '<path d="M156 117Q175 105 196 111" fill="none" stroke="#edb371" stroke-width="3"/>',
  path('M73 119Q86 120 94 124Q110 132 139 122L148 125Q131 140 108 138Q89 135 74 128Z', leather),
  tube('M214 103L201 84 190 83', steel, 5),
  '<circle cx="221" cy="104" r="9" fill="#ffd995"/>',
  tube('M164 171L181 171', '#45474c', 4),
].join('')
const rider = [
  path('M92 116Q109 119 121 115L154 124Q163 127 165 136L174 158 160 164 144 141 111 136Q92 138 89 129Z', '#38536b'),
  '<path d="M110 131L146 135 160 154" fill="none" stroke="#7697aa" stroke-width="2"/>',
  path('M156 158L171 153 177 160Q191 158 192 166L187 170 162 170Z', '#483732'),
  tube('M94 95L113 104Q121 108 132 102L183 82', skin, 10),
  path('M89 76Q97 76 105 85L111 94 98 103 86 92Z', '#89cceb'),
  path('M179 81Q181 74 187 75L194 77Q200 78 198 84L193 88 182 88Z', skin),
].join('')

export async function cruiser(portrait) {
  // Fit by height, then center the ordinary torso over the saddle. Capes
  // widen the original portrait but share the same centerline.
  const torso = await sharp(portrait).resize({height: 351}).png().toBuffer({resolveWithObject:true})
  const left = Math.round(114 * 3 - torso.info.width / 2)
  const mask = svg('<path stroke="none" fill="white" d="M30 0H190V95L139 111 125 126Q106 132 90 123L78 104 30 101Z"/>')
  const person = await sharp({create:{width:960,height:660,channels:4,background:'#0000'}})
    .composite([{input:torso.data,left,top:27},{input:mask,blend:'dest-in'}]).png().toBuffer()
  return sharp(svg(chassis)).composite([{input:person},{input:svg(rider)}]).png().toBuffer()
}
