import {useEffect, useMemo, useRef, useState} from 'react'
import type {SanityDocument} from 'sanity'
import {api} from '../environment'
import {previewReady, previewUpdate, type PreviewDocument} from '../../frontend/lib/preview-message'
import './rank-workflow.css'

const previewOrigin = new URL(process.env.SANITY_STUDIO_PREVIEW_ORIGIN || 'https://lol2val-converter-stuartmolnars-projects.vercel.app').origin

function makeDocument(draft: Partial<SanityDocument>, published: SanityDocument | null): PreviewDocument | null {
  if (draft._type === 'converterPage') {
    return {
      kind: 'copy', introduction: String(draft.introduction ?? ''), methodology: String(draft.methodology ?? ''),
      faqs: (Array.isArray(draft.faqs) ? draft.faqs : []).filter((f) => f && typeof f.question === 'string' && typeof f.answer === 'string')
        .map(({question, answer}) => ({question, answer})),
    }
  }
  if (draft._type === 'rankDefinition' && (draft.game === 'league' || draft.game === 'valorant') && typeof draft.name === 'string') {
    const ref = (draft.icon as {asset?: {_ref?: string}} | undefined)?.asset?._ref
    const parts = typeof ref === 'string' && /^image-([a-f\d]+)-(\d+x\d+)-([a-z\d]+)$/i.exec(ref)
    return {
      kind: 'rank', game: draft.game, name: draft.name, publishedName: String(published?.name || draft.name),
      explanation: typeof draft.explanation === 'string' ? draft.explanation : null,
      iconUrl: parts ? `https://cdn.sanity.io/images/${api.projectId}/${api.dataset}/${parts[1]}-${parts[2]}.${parts[3]}?w=192&h=192&fit=max&auto=format` : null,
    }
  }
  return null
}

export function SitePreview({document}: {document: {displayed: Partial<SanityDocument>; published: SanityDocument | null}}) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [ready, setReady] = useState(false)
  const [timedOut, setTimedOut] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const preview = useMemo(() => makeDocument(document.displayed, document.published), [document.displayed, document.published])
  useEffect(() => {
    function receive(event: MessageEvent) {
      if (event.origin === previewOrigin && event.source === frame.current?.contentWindow && event.data === previewReady) setReady(true)
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [])
  useEffect(() => {
    if (ready && preview) frame.current?.contentWindow?.postMessage({type: previewUpdate, document: preview}, previewOrigin)
  }, [ready, preview])
  useEffect(() => {
    if (ready) return
    const timer = window.setTimeout(() => setTimedOut(true), 10000)
    return () => window.clearTimeout(timer)
  }, [ready, attempt])
  if (!preview) return <p className="rank-studio-panel">Enter the game and rank name to preview this rank.</p>
  return <section className="rank-studio-panel rank-site-preview">
    {!ready && <p role="status">{timedOut ? 'Preview unavailable. Check the staging site and the allowed Studio origin.' : 'Connecting to the site preview…'}
      {timedOut && <button type="button" onClick={() => {setTimedOut(false); setAttempt((n) => n + 1)}}>Retry</button>}</p>}
    <iframe key={attempt} ref={frame} title="Rank Atlas draft preview" src={previewOrigin + '/studio-preview'} referrerPolicy="origin"/>
  </section>
}
