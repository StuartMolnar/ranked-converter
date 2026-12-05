import {defineConfig} from 'sanity'
import {structureTool, type StructureBuilder, type StructureResolver} from 'sanity/structure'
import {api} from './environment'
import {converterPage} from './schema/converter-page'
import {rankDefinition, rankImportJob, rankRegionalImportJob, rankNote, rankReview, rankSnapshot} from './schema/ranks'
import {apiVersion, games} from './schema/fields'
import {catalogList} from './components/RankCatalog'
import {SitePreview} from './components/SitePreview'
import {ReviewResolution} from './components/ReviewResolution'
import {DataUpdates} from './components/DataUpdates'
import {SnapshotPreview} from './components/SnapshotPreview'
import type {GameId} from '../frontend/lib/rank-content'

function docViews(S: StructureBuilder, type: string, id?: string) {
  const editor = S.document().schemaType(type)
  const doc = id ? editor.documentId(id) : editor
  switch (type) {
    case 'rankSnapshot':
      return doc.views([S.view.form(), S.view.component(SnapshotPreview).id('comparison').title('Comparison preview')])
    case 'rankReview':
      return doc.views([S.view.component(ReviewResolution).id('resolve').title('Resolve')])
    case 'converterPage':
    case 'rankDefinition':
      return doc.views([S.view.form(), S.view.component(SitePreview).id('site').title('Site preview')])
    default:
      return doc
  }
}

const structure: StructureResolver = S => S.list().title('Content').items([
  S.listItem().id('converterPage').title('Converter page').child(docViews(S, 'converterPage', 'converterPage')),
  S.listItem().id('rank-catalog').title('Rank catalog').child(S.list().title('Rank catalog').items(
    games.map(game => S.listItem().id(game.value).title(game.title).child(() => catalogList(S, game.value as GameId))),
  )),
  S.listItem().id('needs-review').title('Needs review').child(S.documentList().title('Needs review')
    .schemaType('rankReview').apiVersion(apiVersion).filter('_type == "rankReview" && status == "open"')
    .initialValueTemplates([]).child(id => docViews(S, 'rankReview', id))),
  S.listItem().id('data-updates').title('Data updates').child(S.list().title('Data updates').items([
    S.listItem().id('runs').title('Run scraper and view results').child(S.component().id('run').title('Scraper runs').component(DataUpdates)),
    S.listItem().id('snapshots').title('Distribution snapshots').child(S.documentTypeList('rankSnapshot').title('Distribution snapshots')
      .initialValueTemplates([]).defaultOrdering([{field: 'period', direction: 'desc'}])
      .child(id => docViews(S, 'rankSnapshot', id))),
  ])),
  S.documentTypeListItem('rankNote').title('Ladder-change notes'),
])

export default defineConfig({
  ...api,
  name: 'ranked-converter',
  title: 'Ranked Converter',
  plugins: [structureTool({structure, defaultDocumentNode: (S, {schemaType}) => docViews(S, schemaType)})],
  schema: {
    types: [converterPage, rankDefinition, rankReview, rankSnapshot, rankImportJob, rankRegionalImportJob, rankNote],
    templates: templates => [...templates, {
      id: 'catalog-rank', title: 'Catalog division', schemaType: 'rankDefinition',
      parameters: [{name: 'game', type: 'string'}, {name: 'name', type: 'string'}, {name: 'order', type: 'number'}],
      value: ({game, name, order}: {game: string; name: string; order: number}) => ({game, name, order}),
    }],
  },
  document: {
    singletons: ['converterPage'],
    newDocumentOptions: options => options.filter(item => item.templateId === 'rankNote'),
    actions: (actions, {schemaType}) => {
      if (['rankImportJob', 'rankRegionalImportJob', 'rankReview'].includes(schemaType)) return []
      if (schemaType === 'rankSnapshot' || schemaType === 'rankDefinition') return actions.filter(action => !['duplicate','delete','unpublish'].includes(action.action || ''))
      if (schemaType === 'converterPage') return actions.filter(action => action.action !== 'duplicate')
      return actions
    },
  },
})
