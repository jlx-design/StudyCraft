import { createFileRoute } from '@tanstack/react-router'
import { lazy, Suspense, useEffect, useState } from 'react'
import { canonicalUrl } from '../lib/canonical-url'
import siteMetadata from '../metadata.json'

const MedMindApp = lazy(() => import('../medmind/MedMindApp'))
const homepageMeta = siteMetadata['/']

export const Route = createFileRoute('/')({
  head: () => {
    const canonical = canonicalUrl('/')

    return {
      meta: [
        { title: homepageMeta.title },
        { name: 'description', content: homepageMeta.description },
      ],
      links: canonical ? [{ rel: 'canonical', href: canonical }] : [],
    }
  },
  component: Home,
})

// The app depends on browser-only state (auth session, localStorage), so it renders after mount.
function Home() {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  if (!mounted) return <div style={{ minHeight: '100vh', background: '#0A0F6B' }} aria-hidden="true" />
  return (
    <Suspense fallback={<div style={{ minHeight: '100vh', background: '#0A0F6B' }} aria-hidden="true" />}>
      <MedMindApp />
    </Suspense>
  )
}
