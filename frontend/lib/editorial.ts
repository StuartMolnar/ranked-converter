export interface Editorial {
  introduction: string
  methodology: string
}

const defaultCopy: Editorial = {
  introduction: 'See where your rank lands on the other ladder by comparing the share of players at or above you in each game.',
  methodology: 'A rank describes a slice of a game’s ranked population. Two ranks can occupy a similar position even when the games reward different skills.',
}

function validText(value: unknown, min: number, max: number): value is string {
  return typeof value === 'string' && value.trim().length >= min && value.length <= max
}

/** Call from the Next.js server on each page request. The public dataset needs no read token. */
export async function getEditorial(): Promise<Editorial> {
  const project = process.env.SANITY_PROJECT_ID
  const dataset = process.env.SANITY_DATASET
  if (!project && !dataset) return defaultCopy

  if (!project || !dataset || !/^[a-z0-9]+$/.test(project) || !/^[a-z0-9_-]+$/.test(dataset)) {
    console.warn('Sanity editorial settings are incomplete or invalid. Serving bundled copy.')
    return defaultCopy
  }

  const url = new URL(`https://${project}.api.sanity.io/v2025-02-19/data/query/${dataset}`)
  url.searchParams.set('query', '*[_type == "converterPage" && _id == "converterPage"][0]{introduction,methodology}')
  url.searchParams.set('perspective', 'published')
  try {
    const response = await fetch(url, {cache: 'no-store', signal: AbortSignal.timeout(2500)})
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const {result} = await response.json()
    if (!validText(result?.introduction, 15, 180) || !validText(result?.methodology, 30, 420)) {
      throw new Error('Missing or invalid published converterPage')
    }
    return {introduction: result.introduction.trim(), methodology: result.methodology.trim()}
  } catch (error) {
    console.warn('Serving bundled converter copy.', error instanceof Error ? error.message : 'Query failed')
    return defaultCopy
  }
}
