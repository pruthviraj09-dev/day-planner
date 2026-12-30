import type { Metadata, Viewport } from 'next'
import { Bricolage_Grotesque, Host_Grotesk } from 'next/font/google'
import { Shell } from '@/components/Shell'
import './globals.css'
import './living.css'
import './ux.css'

const head = Bricolage_Grotesque({ subsets: ['latin'], variable: '--head' })
const body = Host_Grotesk({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--body' })
export const metadata: Metadata = { title: 'My day planner', description: 'Plan a work day around fixed hours and 8 hours of sleep.', appleWebApp: { capable: true, title: 'My day', statusBarStyle: 'default' } }
export const viewport: Viewport = { themeColor: [{ media: '(prefers-color-scheme: light)', color: '#fbf3e0' }, { media: '(prefers-color-scheme: dark)', color: '#17293a' }] }

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${head.variable} ${body.variable}`}><body><Shell>{children}</Shell></body></html>
}
