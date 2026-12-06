import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { getEditorial } from '../lib/editorial.ts'

const originalFetch = globalThis.fetch
const originalProject = process.env.SANITY_PROJECT_ID
const originalDataset = process.env.SANITY_DATASET

beforeEach(() => {
  process.env.SANITY_PROJECT_ID = 'exampleid'
  process.env.SANITY_DATASET = 'production'
})

afterEach(() => {
  globalThis.fetch = originalFetch
  if (originalProject === undefined) delete process.env.SANITY_PROJECT_ID
  else process.env.SANITY_PROJECT_ID = originalProject
  if (originalDataset === undefined) delete process.env.SANITY_DATASET
  else process.env.SANITY_DATASET = originalDataset
})

test('reads only the published singleton and picks up a revised document on the next read', async () => {
  let introduction = 'The first published introduction.'
  const methodology = 'These ranks compare shares of two player populations.'
  globalThis.fetch = async (url, options) => {
    assert.equal(url.host, 'exampleid.api.sanity.io')
    assert.equal(url.pathname, '/v2025-02-19/data/query/production')
    assert.equal(url.searchParams.get('perspective'), 'published')
    assert.match(url.searchParams.get('query'), /_id == "converterPage"/)
    assert.equal(options.cache, 'no-store')
    return Response.json({result: {introduction, methodology}})
  }
  assert.deepEqual(await getEditorial(), {introduction, methodology})
  introduction = 'A revised published introduction.'
  assert.equal((await getEditorial()).introduction, introduction)
})

test('serves bundled copy when unconfigured, unpublished, malformed, or unavailable', async () => {
  delete process.env.SANITY_PROJECT_ID
  delete process.env.SANITY_DATASET
  globalThis.fetch = () => assert.fail('Unconfigured pages must load without Sanity')
  const bundled = await getEditorial()
  assert.ok(bundled.introduction && bundled.methodology)

  process.env.SANITY_PROJECT_ID = 'exampleid'
  process.env.SANITY_DATASET = 'production'
  for (const reply of [
    () => Response.json({result: null}),
    () => Response.json({result: {introduction: 12, methodology: 'Too short'}}),
    () => new Response(null, {status: 503}),
    () => Promise.reject(new TypeError('Fetch failed')),
  ]) {
    globalThis.fetch = reply
    assert.deepEqual(await getEditorial(), bundled)
  }
})
