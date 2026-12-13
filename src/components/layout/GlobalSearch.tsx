import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CornerDownLeft, Gauge, SearchX } from 'lucide-react'
import { useReadingIndex, useWargaList } from '../../hooks/useData'
import { fmtNum, initials } from '../../lib/format'
import { cn } from '../../lib/cn'
import { SearchInput } from '../ui/SearchInput'

/** Command-palette style resident search (Ctrl/⌘ K). */
export function GlobalSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    else if (!open && d.open) d.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-label="Cari warga"
      className="m-0 h-full max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-navy/40 [&[open]]:flex [&[open]]:items-start [&[open]]:justify-center sm:[&[open]]:pt-[12vh]"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      {open && <SearchPanel onClose={onClose} />}
    </dialog>
  )
}

function SearchPanel({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const navigate = useNavigate()
  const { data: wargas } = useWargaList()
  const index = useReadingIndex()

  const results = useMemo(() => {
    const term = q.trim().toLowerCase()
    const list = wargas ?? []
    return (term ? list.filter((w) => `${w.blok} ${w.nama}`.toLowerCase().includes(term)) : list).slice(0, 8)
  }, [q, wargas])

  const go = (path: string) => {
    onClose()
    navigate(path)
  }

  return (
    <div className="flex max-h-full w-full flex-col overflow-hidden bg-surface shadow-pop sm:max-h-[70vh] sm:max-w-xl sm:rounded-2xl">
      <div className="border-b border-line p-3 pt-[calc(0.75rem+env(safe-area-inset-top))] sm:pt-3">
        <div className="flex items-center gap-2">
          <SearchInput
            value={q}
            onChange={(v) => {
              setQ(v)
              setActive(0)
            }}
            label="Cari warga atau blok"
            placeholder="Cari nama atau blok, mis. B05"
            className="flex-1"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setActive((a) => Math.min(a + 1, results.length - 1))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setActive((a) => Math.max(a - 1, 0))
              } else if (e.key === 'Enter' && results[active]) {
                go(`/warga/${results[active].id}`)
              }
            }}
          />
          <button onClick={onClose} className="btn btn-ghost sm:hidden">
            Batal
          </button>
        </div>
      </div>
      <ul className="flex-1 overflow-y-auto p-2" role="listbox" aria-label="Hasil pencarian">
        {results.length === 0 && (
          <li className="flex flex-col items-center gap-2 py-10 text-sm text-muted">
            <SearchX size={22} aria-hidden />
            Tidak ada warga yang cocok dengan “{q}”
          </li>
        )}
        {results.map((w, i) => {
          const latest = index.latest(w.id)
          return (
            <li key={w.id} role="option" aria-selected={i === active}>
              <div
                className={cn('flex items-center gap-2 rounded-lg pr-1.5', i === active && 'bg-slate-100')}
                onMouseEnter={() => setActive(i)}
              >
                <button onClick={() => go(`/warga/${w.id}`)} className="flex min-w-0 flex-1 items-center gap-3 p-2 text-left">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary-soft text-xs font-semibold text-primary">
                    {initials(w.blok)}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-ink">{w.nama}</span>
                    <span className="block text-xs text-muted">
                      {w.blok}
                      {latest && ` · meter terakhir ${fmtNum(latest.meteran)} m³`}
                    </span>
                  </span>
                  {i === active && <CornerDownLeft size={14} className="ml-auto hidden text-subtle sm:block" aria-hidden />}
                </button>
                <button onClick={() => go(`/catat/${w.id}`)} className="btn btn-secondary btn-sm shrink-0" aria-label={`Catat meter ${w.blok}`}>
                  <Gauge size={14} aria-hidden />
                  Catat
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
