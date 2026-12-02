import type {GameId} from './ranks'

export const previewReady = 'rank-atlas/preview-ready'
export const previewUpdate = 'rank-atlas/preview-update'

export type PreviewDocument =
  | {kind: 'copy'; introduction: string; methodology: string; faqs: {question: string; answer: string}[]}
  | {kind: 'rank'; game: GameId; name: string; publishedName: string; iconUrl: string | null; explanation: string | null}

/** Both ends of the browser-only preview link send only fields the page can render. */
export function isPreviewDocument(value: unknown): value is PreviewDocument {
  if (!value || typeof value !== 'object') return false
  const doc = value as Record<string, unknown>
  const text = (v: unknown, limit: number) => typeof v === 'string' && v.length <= limit
  if (doc.kind === 'copy') {
    return text(doc.introduction, 4000) && text(doc.methodology, 8000) && Array.isArray(doc.faqs) &&
      doc.faqs.length <= 100 && doc.faqs.every((f) => f && text(f.question, 1000) && text(f.answer, 8000))
  }
  if (doc.kind === 'rank') {
    return (doc.game === 'league' || doc.game === 'valorant') && text(doc.name, 200) && text(doc.publishedName, 200) &&
      (doc.explanation === null || text(doc.explanation, 8000)) &&
      (doc.iconUrl === null || (typeof doc.iconUrl === 'string' && /^https:\/\/cdn\.sanity\.io\/images\/[a-z0-9]+\/[a-z0-9_-]+\/[a-f\d]+-\d+x\d+\.[a-z\d]+(?:\?[^#]*)?$/i.test(doc.iconUrl)))
  }
  return false
}
