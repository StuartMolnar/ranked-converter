/** Server-only reader for published documents in the configured public dataset. */
export async function publishedQuery<T>(query: string): Promise<T | null> {
  const project = process.env.SANITY_PROJECT_ID
  const dataset = process.env.SANITY_DATASET
  if (!project && !dataset) return null
  if (!project || !dataset || !/^[a-z0-9]+$/.test(project) || !/^[a-z0-9_-]+$/.test(dataset)) {
    throw new Error('Incomplete or invalid Sanity settings')
  }

  const url = new URL(`https://${project}.api.sanity.io/v2025-02-19/data/query/${dataset}`)
  url.searchParams.set('query', query)
  url.searchParams.set('perspective', 'published')
  const response = await fetch(url, {cache: 'no-store', signal: AbortSignal.timeout(2500)})
  if (!response.ok) throw new Error(`Sanity HTTP ${response.status}`)
  const {result} = await response.json()
  return result ?? null
}
