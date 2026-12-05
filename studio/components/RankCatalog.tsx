import {useEffect, useState, type FormEvent} from 'react'
import {Button, Card, Heading, Stack, Text, TextInput} from '@sanity/ui'
import {useClient} from 'sanity'
import {useRouter} from 'sanity/router'
import type {StructureBuilder} from 'sanity/structure'
import {baselineCatalog, mergeCatalog, rankId, ranksForGame, type GameId, type Rank} from '../../frontend/lib/rank-content'
import {apiVersion, games} from '../schema/fields'
import {SitePreview} from './SitePreview'

const catalogQuery = '*[_type == "rankDefinition" && game == $game && !(_id in path("versions.**"))]{_id, _type, game, name, order, aliases, fromPeriod, toPeriod, "iconUrl": icon.asset->url}'

export async function catalogList(S: StructureBuilder, game: GameId) {
  const client = S.context.getClient({apiVersion}).withConfig({perspective: 'raw'})
  const versions = await client.fetch<Rank[]>(catalogQuery, {game})
  const entries = new Map(baselineCatalog.filter(rank => rank.game === game).map(rank => [rank._id, rank]))
  for (const rank of versions.sort((a,b) => Number(a._id.startsWith('drafts.')) - Number(b._id.startsWith('drafts.')))) {
    const id = rank._id.replace(/^drafts\./, '')
    entries.set(id, {...entries.get(id), ...rank, _id: id})
  }
  const items = ranksForGame([...entries.values()], game).map(rank => {
    const item = S.listItem().id(rank._id).title(rank.name).schemaType('rankDefinition')
      .child(S.document().documentId(rank._id).schemaType('rankDefinition').initialValueTemplate('catalog-rank', {
        game, name: rank.name, order: rank.order,
      }).views([S.view.form(), S.view.component(SitePreview).id('site').title('Site preview')]))
    if (rank.iconUrl) {
      const icon = rank.iconUrl
      return item.icon(() => <img alt="" src={`${icon}?w=56&fit=max`} width="24" height="24" style={{objectFit: 'contain'}} />)
    }
    return item
  })
  return S.list().title(games.find(option => option.value === game)!.title).items([
    S.listItem().id('new-rank').title('Add a division').child(S.component().component(() => <CreateRank game={game} />).id('add').title('Add a division')),
    S.divider(), ...items,
  ])
}

export function useRankOptions(game: GameId) {
  const client = useClient({apiVersion})
  const [options, setOptions] = useState<Rank[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    const load = () => client.withConfig({perspective: 'published'}).fetch<Rank[]>(catalogQuery, {game}).then(rows => {
      if (active) {setOptions(ranksForGame(mergeCatalog(rows), game)); setError('')}
    }).catch((cause: Error) => {if (active) setError(cause.message)})
    void load()
    const updates = client.listen('*[_type == "rankDefinition" && game == $game]', {game}, {includeResult: false, visibility: 'query'})
      .subscribe({next: load, error: () => {if (active) void load()}})
    return () => {active = false; updates.unsubscribe()}
  }, [game, client])
  return {options, error}
}

export function CreateRank({game, initialName = '', initialMonth}: {game: GameId; initialName?: string; initialMonth?: string}) {
  const client = useClient({apiVersion})
  const router = useRouter()
  const [name, setName] = useState(initialName)
  const [order, setOrder] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const create = async (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim() || !order.trim() || !Number.isFinite(Number(order))) return
    setError(''); setBusy(true)
    try {
      const id = rankId(game, name)
      if (baselineCatalog.some(rank => rank._id === id)) throw Error('That division is already in the catalog.')
      const docs = await client.withConfig({perspective: 'raw'}).getDocuments([id, `drafts.${id}`])
      if (!docs.some(Boolean)) await client.create({_id: `drafts.${id}`, _type: 'rankDefinition', game, name: name.trim(), order: Number(order), ...(initialMonth ? {fromPeriod: initialMonth} : {})})
      router.navigateIntent('edit', {id, type: 'rankDefinition'})
    } catch (cause) {setError(cause instanceof Error ? cause.message : String(cause))}
    finally {setBusy(false)}
  }
  return <Card padding={4}><form onSubmit={create}><Stack gap={4}>
    <Heading size={1}>Add a division</Heading>
    <label><Stack gap={2}><Text size={1}>Division name</Text><TextInput value={name} onChange={e => setName(e.currentTarget.value)} required /></Stack></label>
    <label><Stack gap={2}><Text size={1}>Ladder position (smaller is stronger)</Text><TextInput type="number" value={order} onChange={e => setOrder(e.currentTarget.value)} required step="any" /></Stack></label>
    <Text muted size={1}>Open the draft to choose its badge and publish the division.</Text>
    {error && <Text role="alert">{error}</Text>}
    <Button type="submit" text="Open rank draft" tone="primary" disabled={busy || !name.trim() || !order.trim()} />
  </Stack></form></Card>
}
