import { emoji } from '@/lib/emoji'

export { emoji }
export const Icon = ({ t, size = 24 }: { t: string; size?: number }) => <span className="ic" style={{ fontSize: `${size / 16}rem` }} aria-hidden="true">{emoji(t)}</span>
