import {useMemo} from 'react'
import {TextInput} from '@sanity/ui'
import {useFormValue, type NumberInputProps, type PreviewProps} from 'sanity'
import {snapshotBands, withTopPercent, type SnapshotRow} from '../../frontend/lib/rank-content'

const pct = new Intl.NumberFormat('en', {maximumFractionDigits: 6})

export function ImportedTopInput(props: NumberInputProps) {
  const rows = useFormValue(['rows']) as SnapshotRow[] | undefined
  const rowPath = props.path.find(part => typeof part === 'object' && '_key' in part)
  const key = typeof rowPath === 'object' && '_key' in rowPath ? rowPath._key : undefined
  const imported = useMemo(() => {
    if (props.value != null || !rows || !key) return props.value
    try {
      return withTopPercent(rows).find(row => row._key === key)?.topPercent
    } catch {
      return undefined
    }
  }, [props.value, rows, key])
  return <TextInput {...props.elementProps} readOnly value={imported == null ? '' : pct.format(imported)} placeholder="Awaiting a complete distribution" />
}

interface RowPreviewProps extends PreviewProps {
  rowKey?: string
  rawTop?: number
  override?: number
  legacyCorrection?: number
  dismissed?: boolean
  rank?: string
}

export function RankRowPreview(props: RowPreviewProps) {
  const rows = useFormValue(['rows']) as SnapshotRow[] | undefined
  const top = useMemo(() => {
    if (!rows || !props.rowKey) return props.override ?? props.rawTop
    try {
      const row = rows.find(item => item._key === props.rowKey)
      return snapshotBands(rows).find(band => band.name === row?.label)?.topEnd
    } catch {
      return props.override ?? props.rawTop
    }
  }, [rows, props.rowKey, props.rawTop, props.override])
  const qualifier = props.override != null || props.legacyCorrection != null ? ' · corrected' : ''
  const subtitle = props.dismissed ? 'Dismissed' : !props.rank ? 'Needs rank review'
    : top == null ? 'Awaiting a complete distribution' : `Top ${pct.format(top)}%${qualifier}`
  return props.renderDefault({...props, subtitle})
}
