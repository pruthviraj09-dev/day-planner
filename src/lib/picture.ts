import { say } from './store'

/** Whether this device can hand a picture to other apps. */
export const canShare = () => typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File([''], 'a.png', { type: 'image/png' })] })
/** Shares a drawn picture, or saves it. False when it could not be made. */
export async function hand(make: () => Promise<Blob>, name: string, share: boolean): Promise<boolean> {
  try {
    const file = new File([await make()], name, { type: 'image/png' })
    if (share) { await navigator.share({ files: [file] }); return true }
    const a = document.createElement('a'), u = URL.createObjectURL(file); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1e4); return true
  } catch (e) { if ((e as Error).name === 'AbortError') return true; say('I could not make the picture. Please try again.'); return false }
}
export const toBlob = (c: HTMLCanvasElement) => new Promise<Blob>((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('no picture')), 'image/png'))
