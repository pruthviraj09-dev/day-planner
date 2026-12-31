/* Background sounds made in the browser from filtered noise, so there is nothing to download. */
export type Sound = '' | 'rain' | 'waves' | 'hum'
let ctx: AudioContext | null = null, out: GainNode | null = null, live: AudioScheduledSourceNode[] = []
const audio = () => { ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume().catch(() => {}); return ctx }
function noise(c: AudioContext, brown: boolean) {
  const n = c.sampleRate * 6, fade = Math.floor(c.sampleRate * .5), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0), raw = new Float32Array(n + fade); let last = 0
  for (let i = 0; i < n + fade; i++) { const w = Math.random() * 2 - 1; last = (last + .02 * w) / 1.02; raw[i] = brown ? last * 3.5 : w }
  for (let i = 0; i < n; i++) d[i] = i < fade ? raw[i] * (i / fade) + raw[n + i] * (1 - i / fade) : raw[i] // the end runs into the start without a click
  const s = c.createBufferSource(); s.buffer = buf; s.loop = true; return s
}
export function hush() { const o = out, s = live; if (ctx && o) { o.gain.setTargetAtTime(0, ctx.currentTime, .15); setTimeout(() => { s.forEach(x => x.stop()); o.disconnect() }, 900) } out = null; live = [] }
export function play(kind: Sound, vol: number) {
  hush(); if (!kind) return
  const c = audio(), g = c.createGain(), f = c.createBiquadFilter(), s = noise(c, kind !== 'rain'); f.type = 'lowpass'; f.frequency.value = kind === 'rain' ? 5200 : kind === 'waves' ? 900 : 260
  g.gain.value = 0; g.gain.setTargetAtTime(vol * (kind === 'rain' ? .12 : .6), c.currentTime, .6); s.connect(f); out = g; live = [s]
  if (kind === 'rain') { const h = c.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = 500; f.connect(h).connect(g) }
  else if (kind === 'waves') { const swell = c.createGain(), l = c.createOscillator(), a = c.createGain(); swell.gain.value = .55; l.frequency.value = .09; a.gain.value = .42; l.connect(a).connect(swell.gain); l.start(); live.push(l); f.connect(swell).connect(g) }
  else f.connect(g)
  g.connect(c.destination); s.start()
}
export function volume(kind: Sound, vol: number) { if (ctx && out) out.gain.setTargetAtTime(vol * (kind === 'rain' ? .12 : .6), ctx.currentTime, .1) }
/** Unlock the reminder audio during the user's Start nap gesture, without playing sound. */
export function prepareChime() { try { const c = audio(); if (c.state === 'suspended') void c.resume().catch(() => {}) } catch { /* audio is optional */ } }
export function chime() {
  const c = audio(); [523, 659, 784].forEach((hz, i) => { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + i * .22; o.frequency.value = hz; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.12, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + 1.4); o.connect(g).connect(c.destination); o.start(t); o.stop(t + 1.5) })
}
