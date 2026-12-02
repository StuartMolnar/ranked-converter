import {useCallback, useEffect, useState} from 'react'
import {useClient} from 'sanity'

export const apiVersion = '2025-02-19'

/** Refresh on return to Studio, and poll while the job queue is visible. */
export function useStudioQuery<T>(query: string, poll = false) {
  const client = useClient({apiVersion})
  const [data, setData] = useState<T>()
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  const refresh = useCallback(() => setVersion((n) => n + 1), [])

  useEffect(() => {
    const controller = new AbortController()
    let loading = false
    async function load() {
      if (loading || controller.signal.aborted) return
      loading = true
      try {
        const result = await client.fetch<T>(query, {}, {
          perspective: 'raw', useCdn: false, signal: controller.signal,
        })
        if (!controller.signal.aborted) {
          setData(result)
          setError('')
        }
      } catch {
        if (!controller.signal.aborted) setError('Could not load data from Sanity. Check your connection and retry.')
      } finally {
        loading = false
      }
    }
    const onVisible = () => { if (document.visibilityState === 'visible') void load() }
    void load()
    document.addEventListener('visibilitychange', onVisible)
    const timer = poll ? window.setInterval(onVisible, 8000) : undefined
    return () => {
      controller.abort()
      document.removeEventListener('visibilitychange', onVisible)
      window.clearInterval(timer)
    }
  }, [client, query, poll, version])

  return {data, error, refresh}
}
