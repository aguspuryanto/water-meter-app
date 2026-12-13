import { useMutation, useQueryClient } from '@tanstack/react-query'
import { wargaApi } from '../../services/api'
import { useToast } from '../../hooks/useToast'
import { errorMessage } from '../../lib/errors'
import type { Warga } from '../../types'
import { ConfirmDialog } from '../ui/Modal'

export function DeleteWargaDialog({
  warga,
  readingCount,
  onClose,
  onDeleted,
}: {
  warga: Warga | null
  readingCount: number
  onClose: () => void
  onDeleted?: () => void
}) {
  const qc = useQueryClient()
  const toast = useToast()
  const mutation = useMutation({
    mutationFn: (id: string) => wargaApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['warga'] })
      qc.invalidateQueries({ queryKey: ['readings'] })
      toast({ tone: 'success', title: 'Warga dihapus', description: warga ? `${warga.blok} · ${warga.nama}` : undefined })
      onClose()
      onDeleted?.()
    },
    onError: (e) => toast({ tone: 'error', title: 'Gagal menghapus', description: errorMessage(e) }),
  })

  return (
    <ConfirmDialog
      open={!!warga}
      onClose={onClose}
      onConfirm={() => warga && mutation.mutate(warga.id)}
      loading={mutation.isPending}
      title={`Hapus ${warga?.blok ?? ''} · ${warga?.nama ?? ''}?`}
      confirmLabel="Hapus warga"
      description="Tindakan ini tidak dapat dibatalkan."
    >
      {readingCount > 0 && (
        <p className="rounded-lg bg-danger-soft p-3 text-sm text-danger-text">
          Warga ini memiliki <strong>{readingCount} catatan meteran</strong>. Catatan tersebut dapat ikut terhapus, atau server
          menolak penghapusan selama riwayatnya masih ada.
        </p>
      )}
    </ConfirmDialog>
  )
}
