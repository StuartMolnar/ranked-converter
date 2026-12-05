import {useEffect, useState} from 'react'
import type {GetServerSideProps} from 'next'
import Home from './index'
import {getEditorial, type Editorial} from '../lib/editorial'
import {getRankPageContent, type RankPageContent} from '../lib/rank-reader'
import {previewReady, previewUpdate, isPreviewDocument, type PreviewDocument} from '../lib/preview-message'
import {RankBadge} from '../components/Marks'

interface PreviewProps {
  editorial: Editorial
  content: RankPageContent
  allowedOrigins: string[]
}

export const getServerSideProps: GetServerSideProps<PreviewProps> = async ({res}) => {
  const allowedOrigins = ['http://localhost:3333', 'http://127.0.0.1:3333']
  const configured = process.env.SANITY_STUDIO_ORIGIN
  if (configured) {
    const url = new URL(configured)
    if (url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))) {
      allowedOrigins.push(url.origin)
    }
  }
  res.setHeader('Cache-Control', 'private, no-store')
  res.setHeader('Content-Security-Policy', 'frame-ancestors ' + allowedOrigins.join(' '))
  res.setHeader('X-Robots-Tag', 'noindex, nofollow')
  const [editorial, content] = await Promise.all([getEditorial(), getRankPageContent()])
  return {props: {editorial, content, allowedOrigins}}
}

export default function StudioPreview({editorial, content, allowedOrigins}: PreviewProps) {
  const [draft, setDraft] = useState<PreviewDocument | null>(null)
  useEffect(() => {
    if (window.parent === window) return
    const origin = document.referrer && new URL(document.referrer).origin
    if (!origin || !allowedOrigins.includes(origin)) return
    function receive(event: MessageEvent) {
      if (event.source !== window.parent || event.origin !== origin || event.data?.type !== previewUpdate) return
      if (isPreviewDocument(event.data.document)) setDraft(event.data.document)
    }
    window.addEventListener('message', receive)
    window.parent.postMessage(previewReady, origin)
    return () => window.removeEventListener('message', receive)
  }, [allowedOrigins])

  if (!draft) return <main className="shell"><p>Open Site preview in Sanity Studio to see the draft.</p></main>
  if (draft.kind === 'copy') {
    return <Home studioPreview editorial={{introduction: draft.introduction, methodology: draft.methodology}} content={{...content, faqs: draft.faqs}}/>
  }
  const source = content.editions[0]?.datasets[draft.game]
  const name = source?.ranks.some((r) => r.name === draft.name) ? draft.name : draft.publishedName
  if (!source?.ranks.some((r) => r.name === name)) {
    return <main className="shell"><h1>{draft.name}</h1><div style={{maxWidth: 96}}><RankBadge rank={draft.name} iconUrl={draft.iconUrl}/></div>
      {draft.explanation && <p>{draft.explanation}</p>}
      <p>This rank has no division in the latest published comparison.</p></main>
  }
  const ranks = [...content.ranks.filter((r) => r.game !== draft.game || r.name !== name),
    {game: draft.game, name, explanation: draft.explanation, iconUrl: draft.iconUrl}]
  return <Home studioPreview key={draft.game + name} editorial={editorial} content={{...content, ranks}} previewRank={{game: draft.game, name}}/>
}
