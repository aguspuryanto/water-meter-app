import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { currentPeriod, parsePeriod, type Period } from '../lib/period'

/** Period kept in the URL (?tahun=&bulan=) so it survives navigation and can be shared. */
export function usePeriodParam(fallback?: () => Period) {
  const [params, setParams] = useSearchParams()
  const tahun = params.get('tahun')
  const bulan = params.get('bulan')
  const period = useMemo(
    () => parsePeriod(new URLSearchParams({ tahun: tahun ?? '', bulan: bulan ?? '' }), (fallback ?? currentPeriod)()),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fallback is only a default
    [tahun, bulan],
  )
  const setPeriod = useCallback(
    (p: Period) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          next.set('tahun', String(p.tahun))
          next.set('bulan', String(p.bulan))
          return next
        },
        { replace: true },
      ),
    [setParams],
  )
  return [period, setPeriod] as const
}
