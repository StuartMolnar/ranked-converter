import assert from 'node:assert/strict'
import test from 'node:test'
import {enqueueImportJobs, makeImportJobs, selectedGames} from '../lib/import-request.ts'

test('a retry submits the same two game IDs in one transaction without resetting a claimed job', async () => {
  const jobs = makeImportJobs('both', 'na', 'regional')
  const commits = []
  const saved = new Map()
  const client = {transaction() {
    const creates = []
    return {
      createIfNotExists(job) { creates.push(job) },
      async commit() {
        for (const job of creates) if (!saved.has(job._id)) saved.set(job._id, {...job})
        commits.push(creates.map(job => job._id))
        if (commits.length === 1) throw new Error('Response lost after commit')
      },
    }
  }}
  await assert.rejects(enqueueImportJobs(client, jobs), /Response lost/)
  saved.get(jobs[0]._id).status = 'running'
  await enqueueImportJobs(client, jobs)
  assert.deepEqual(commits, [jobs.map(job => job._id), jobs.map(job => job._id)])
  assert.deepEqual([...saved.values()].map(job => [job.game, job.status]), [['league', 'running'], ['valorant', 'queued']])
})

test('one comparison request produces independent League and Valorant jobs with the same scope', () => {
  const requestedAt = '2026-12-02T12:00:00.000Z'
  const jobs = makeImportJobs('both', 'eu', 'regional', '2026-12', 'example-request', requestedAt)
  assert.deepEqual(jobs.map(job => job.game), ['league', 'valorant'])
  for (const job of jobs) {
    assert.equal(job._id, 'rankRegionalImportJob.example-request.' + job.game)
    assert.equal(job._type, 'rankRegionalImportJob')
    assert.equal(job.region, 'eu')
    assert.equal(job.sourceMode, 'regional')
    assert.equal(job.requestedPeriod, '2026-12')
    assert.equal(job.requestedAt, requestedAt)
    assert.equal(job.status, 'queued')
  }
  assert.deepEqual(makeImportJobs('both', 'eu', 'regional', '2026-12', 'example-request', requestedAt), jobs)
  assert.notEqual(makeImportJobs('both', 'eu', 'regional')[0]._id, makeImportJobs('both', 'eu', 'regional')[0]._id)
})

test('single-game and archived requests retain the worker format and leave the latest month open', () => {
  const jobs = makeImportJobs('valorant', 'all', 'archive')
  assert.equal(jobs.length, 1)
  assert.equal(jobs[0].game, 'valorant')
  assert.equal(jobs[0]._type, 'rankImportJob')
  assert.equal('requestedPeriod' in jobs[0], false)
  assert.deepEqual(selectedGames('league'), ['league'])
  assert.throws(() => selectedGames('unknown'), /Choose both games/)
})
