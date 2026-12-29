import type { NextConfig } from 'next'

/* These values end up in the browser, so a secret key there would open every account. Better to stop the build. */
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? ''
const role = () => { try { return JSON.parse(Buffer.from(key.split('.')[1] ?? '', 'base64url').toString()).role } catch { return '' } }
if (key.startsWith('sb_secret_') || role() === 'service_role') throw new Error('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY holds a secret key. Use the publishable key (sb_publishable_…) and replace the secret one in Supabase.')

for (const k of ['VAPID_PRIVATE_KEY', 'REMIND_SECRET']) if (process.env['NEXT_PUBLIC_' + k]) throw new Error(`NEXT_PUBLIC_${k} would show a secret to everyone. Name it ${k}.`)

const config: NextConfig = {
  devIndicators: false, turbopack: { root: __dirname },
  headers: async () => [
    { source: '/(.*)', headers: [{ key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'X-Frame-Options', value: 'DENY' }, { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }] },
    { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' }] },
  ],
}
export default config
