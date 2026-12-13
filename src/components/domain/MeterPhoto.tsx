import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Camera, ImageOff, Loader2, RefreshCw, X } from 'lucide-react'
import { photoApi } from '../../services/api'
import { compressImage, pendingPhotos } from '../../lib/photo'
import { errorMessage } from '../../lib/errors'
import { cn } from '../../lib/cn'
import { Modal } from '../ui/Modal'

/** Signed URL for a stored photo (valid 1 hour, cached 50 minutes). */
function usePhotoUrl(path: string | null | undefined) {
  return useQuery({
    queryKey: ['photo-url', path],
    queryFn: () => photoApi.signedUrl(path!),
    enabled: !!path,
    staleTime: 50 * 60 * 1000,
    retry: 1,
  })
}

/** Object URL for a blob, revoked when it changes or unmounts. */
function useObjectUrl(blob: Blob | null | undefined) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!blob) return
    const u = URL.createObjectURL(blob)
    queueMicrotask(() => setUrl(u))
    return () => {
      URL.revokeObjectURL(u)
      setUrl(null)
    }
  }, [blob])
  return blob ? url : null
}

function PhotoViewer({ src, title, open, onClose }: { src: string | null; title: string; open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="lg">
      {src && <img src={src} alt={title} className="mx-auto max-h-[70dvh] w-auto rounded-lg object-contain" />}
    </Modal>
  )
}

/** Thumbnail of a stored photo; tap to enlarge. */
export function PhotoThumb({ path, title, className }: { path: string; title: string; className?: string }) {
  const { data: url, isLoading, isError } = usePhotoUrl(path)
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          e.preventDefault()
          if (url) setOpen(true)
        }}
        className={cn('grid shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-slate-100 text-subtle', className ?? 'h-10 w-10')}
        aria-label={`Lihat foto: ${title}`}
        disabled={!url}
      >
        {isLoading ? (
          <Loader2 size={16} className="animate-spin" aria-hidden />
        ) : isError || !url ? (
          <ImageOff size={16} aria-hidden />
        ) : (
          <img src={url} alt="" className="h-full w-full object-cover" loading="lazy" />
        )}
      </button>
      <PhotoViewer src={url ?? null} title={title} open={open} onClose={() => setOpen(false)} />
    </>
  )
}

/**
 * Optional photo field for the reading form: opens the rear camera on phones,
 * compresses the picture, and shows what will be saved.
 */
export function PhotoPicker({
  value,
  onChange,
  existingPath,
  queuedKey,
  title,
  suggest,
}: {
  value: Blob | null
  onChange: (blob: Blob | null) => void
  /** Photo already stored on the server for this reading. */
  existingPath?: string | null
  /** Queue key when a photo for this reading is waiting on the device. */
  queuedKey?: string
  title: string
  /** Nudge the operator to add proof (e.g. unusual consumption). */
  suggest?: boolean
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const { data: queuedBlob } = useQuery({
    queryKey: ['queued-photo', queuedKey],
    queryFn: async () => (await pendingPhotos.get(queuedKey!)) ?? null,
    enabled: !!queuedKey,
    networkMode: 'always',
    staleTime: 0,
    gcTime: 0,
  })
  const newUrl = useObjectUrl(value)
  const queuedUrl = useObjectUrl(value ? null : queuedBlob)
  const { data: storedUrl } = usePhotoUrl(!value && !queuedBlob ? existingPath : null)
  const shown = newUrl ?? queuedUrl ?? storedUrl ?? null
  const caption = value ? 'Foto baru, ikut tersimpan saat Simpan' : queuedUrl ? 'Di perangkat, belum terkirim' : storedUrl ? 'Foto tersimpan' : null

  const pick = async (file: File | undefined) => {
    if (!file) return
    setError('')
    setBusy(true)
    try {
      onChange(await compressImage(file))
    } catch (e) {
      setError(errorMessage(e, 'Foto tidak dapat diproses.'))
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <div className="px-4 pb-4 sm:px-6">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => pick(e.target.files?.[0])}
      />
      {shown ? (
        <div className="flex items-center gap-3 rounded-xl border border-line p-2">
          <button type="button" onClick={() => setOpen(true)} className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100" aria-label="Perbesar foto">
            <img src={shown} alt="" className="h-full w-full object-cover" />
          </button>
          <p className="min-w-0 flex-1 text-[13px] text-muted">{caption}</p>
          <button type="button" onClick={() => inputRef.current?.click()} className="btn btn-ghost btn-icon" aria-label="Ganti foto" disabled={busy}>
            {busy ? <Loader2 size={18} className="animate-spin" /> : <RefreshCw size={18} />}
          </button>
          {value && (
            <button type="button" onClick={() => onChange(null)} className="btn btn-ghost btn-icon" aria-label="Batalkan foto baru">
              <X size={18} />
            </button>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className={cn(
            'flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-dashed text-sm font-medium transition-colors',
            suggest ? 'border-warning bg-warning-soft text-warning-text' : 'border-slate-300 text-muted hover:border-primary hover:text-primary',
          )}
        >
          {busy ? <Loader2 size={18} className="animate-spin" aria-hidden /> : <Camera size={18} aria-hidden />}
          {busy ? 'Memproses foto…' : suggest ? 'Disarankan: ambil foto meter sebagai bukti' : 'Ambil foto meter (opsional)'}
        </button>
      )}
      {error && (
        <p className="mt-1.5 text-sm text-danger-text" role="alert">
          {error}
        </p>
      )}
      <PhotoViewer src={shown} title={title} open={open} onClose={() => setOpen(false)} />
    </div>
  )
}
