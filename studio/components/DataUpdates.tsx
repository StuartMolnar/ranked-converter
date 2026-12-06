import {useRef, useState, type FormEvent} from 'react'
import {useClient} from 'sanity'
import {IntentLink} from 'sanity/router'
import {type GameId, type RegionId} from '../../frontend/lib/rank-content'
import {enqueueImportJobs, makeImportJobs, type GameSelection} from '../lib/import-request'
import {regionOptions, snapshotScope} from '../schema/fields'
import {apiVersion, useStudioQuery} from './useStudioQuery'
import './rank-workflow.css'

const games = {league: 'League of Legends', valorant: 'Valorant'}
const jobQuery = `*[_type in ["rankImportJob", "rankRegionalImportJob"] && !(_id in path("drafts.**")) && !(_id in path("versions.**"))]
  | order(_createdAt desc)[0...25]{_id, game, region, sourceMode, status, requestedAt, requestedPeriod, message, snapshotId}`

interface Job {
  _id: string
  game: GameId
  region?: RegionId
  sourceMode?: 'archive' | 'regional'
  status: 'queued' | 'running' | 'completed' | 'failed'
  requestedAt: string
  requestedPeriod?: string
  message?: string
  snapshotId?: string
}

export function DataUpdates() {
  const client = useClient({apiVersion})
  const {data: jobs, error, refresh} = useStudioQuery<Job[]>(jobQuery, true)
  const [game, setGame] = useState<GameSelection>('both')
  const [region, setRegion] = useState<RegionId>('all')
  const [allSource, setAllSource] = useState<'regional' | 'archive'>('regional')
  const sourceMode = region === 'all' ? allSource : 'regional'
  const [period, setPeriod] = useState('')
  const [sending, setSending] = useState(false)
  const [feedback, setFeedback] = useState('')
  const busy = useRef(false)
  const pending = useRef<{key: string; jobs: ReturnType<typeof makeImportJobs>} | null>(null)

  async function enqueue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy.current) return
    if (period && !/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) {
      setFeedback('Enter a month in YYYY-MM format, or leave the field empty.')
      return
    }
    busy.current = true
    setSending(true)
    setFeedback('')
    try {
      const key = JSON.stringify([game, region, sourceMode, period])
      // A lost response can follow a successful commit. Reuse the same jobs on retry.
      if (pending.current?.key !== key) {
        pending.current = {key, jobs: makeImportJobs(game, region, sourceMode, period)}
      }
      await enqueueImportJobs(client, pending.current.jobs)
      pending.current = null
      setFeedback(`${game === 'both' ? 'League of Legends and Valorant imports' : games[game] + ' import'} queued for ${snapshotScope(region, sourceMode)}. Follow each result in Recent runs.`)
      refresh()
    } catch {
      setFeedback('Could not confirm the request. Check your connection and retry the same selection, or check Recent runs.')
    } finally {
      busy.current = false
      setSending(false)
    }
  }

  return (
    <section className="rank-studio-panel" aria-label="Data updates">
      <h2>Data updates</h2>
      <form onSubmit={enqueue} className="rank-studio-form">
        <label>Games to import
          <select value={game} onChange={(e) => setGame(e.target.value as GameSelection)}>
            <option value="both">Both games</option>
            <option value="league">League of Legends</option>
            <option value="valorant">Valorant</option>
          </select>
        </label>
        <label>Region
          <select value={region} onChange={(e) => setRegion(e.target.value as RegionId)}>
            {regionOptions.map(({value, title}) => <option key={value} value={value}>{title}</option>)}
          </select>
        </label>
        {region === 'all' && <label>Source
          <select value={allSource} onChange={(e) => setAllSource(e.target.value as 'regional' | 'archive')}>
            <option value="regional">Current tracked regions</option>
            <option value="archive">Esports Tales monthly archive</option>
          </select>
        </label>}
        {sourceMode === 'regional' && <p>
          {game !== 'valorant' && <>League of Legends uses OP.GG Solo/Duo counts{region === 'eu' ? ' from EU West and EU Nordic & East combined' : ''}. </>}
          {game !== 'league' && <>Valorant uses <a href={`https://www.vstats.gg/ranks?platform=pc${region === 'all' ? '' : '&region=' + region}`} target="_blank" rel="noreferrer">VStats ranked PC counts</a>{region === 'eu' ? ' for its Europe region' : ''}.</>}
        </p>}
        <label>Measurement month (optional)
          <input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} />
        </label>
        <p>{sourceMode === 'archive'
          ? 'Choose a month to compare the games in the archive. An empty month uses each game’s latest table.'
          : 'Leave the month empty for the latest observation. A selected month must match the source’s measurement date.'} Imports create drafts for review.</p>
        <button type="submit" disabled={sending}>{sending ? 'Queuing…' : game === 'both' ? 'Run both scrapers' : 'Run scraper'}</button>
      </form>
      <p role="status">{feedback}</p>
      <div className="rank-studio-heading"><h3>Recent runs</h3><button type="button" onClick={refresh}>Refresh</button></div>
      {error && <p role="alert">{error}</p>}
      {!jobs && !error && <p>Loading runs…</p>}
      {jobs?.length === 0 && <p>No imports yet.</p>}
      {jobs?.some((job) => job.status === 'queued') && <p>Queued runs start when the worker is online. To run it locally, open a separate terminal in the Studio folder and run <code>npm run worker</code>.</p>}
      <ul className="rank-studio-jobs">
        {jobs?.map((job) => (
          <li key={job._id}>
            <strong>{games[job.game] || job.game}</strong> · {snapshotScope(job.region ?? 'all', job.sourceMode)} · {job.requestedPeriod || 'Latest available'} · <span className="rank-job-status">{job.status}</span>
            <div><time dateTime={job.requestedAt}>{new Date(job.requestedAt).toLocaleString()}</time></div>
            {job.message && <p>{job.message}</p>}
            {job.snapshotId && <IntentLink intent="edit" params={{id: job.snapshotId, type: 'rankSnapshot'}}>Open snapshot</IntentLink>}
          </li>
        ))}
      </ul>
    </section>
  )
}
