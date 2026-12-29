import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return { name: 'My day planner', short_name: 'My day', description: 'Your day, your habits and your money in one place.', id: '/', start_url: '/', display: 'standalone', background_color: '#8accf3', theme_color: '#8accf3',
    icons: [{ src: '/app-192.png', sizes: '192x192', type: 'image/png' }, { src: '/app-512.png', sizes: '512x512', type: 'image/png' }, { src: '/app-mask.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] }
}
