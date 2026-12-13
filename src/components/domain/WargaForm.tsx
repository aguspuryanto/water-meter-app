import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { wargaApi } from '../../services/api'
import { useToast } from '../../hooks/useToast'
import { errorMessage } from '../../lib/errors'
import { getBlokNumber } from '../../lib/usage'
import type { Warga } from '../../types'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'

// Same rules as wargaSchema, plus the "B + number" format the WhatsApp report relies on.
const formSchema = z.object({
  blok: z
    .string()
    .trim()
    .min(1, 'Blok wajib diisi')
    .regex(/^[Bb]\d{1,3}$/, 'Gunakan format B diikuti angka, mis. B05'),
  nama: z.string().trim().min(1, 'Nama wajib diisi').max(80, 'Nama maksimal 80 karakter'),
})
type FormValues = z.infer<typeof formSchema>

interface WargaFormProps {
  open: boolean
  onClose: () => void
  warga?: Warga | null
  existing: Warga[]
  onSaved?: (w: Warga) => void
}

export function WargaForm({ open, onClose, warga, existing, onSaved }: WargaFormProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={warga ? 'Ubah data warga' : 'Tambah warga'}
      description={warga ? `${warga.blok} · ${warga.nama}` : 'Satu warga mewakili satu rumah dan satu meter air.'}
    >
      <WargaFormBody warga={warga} existing={existing} onClose={onClose} onSaved={onSaved} />
    </Modal>
  )
}

function WargaFormBody({ warga, existing, onClose, onSaved }: Omit<WargaFormProps, 'open'>) {
  const qc = useQueryClient()
  const toast = useToast()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { blok: warga?.blok ?? '', nama: warga?.nama ?? '' },
    mode: 'onBlur',
  })

  const mutation = useMutation({
    mutationFn: (v: FormValues) => (warga ? wargaApi.update(warga.id, v) : wargaApi.create(v)),
    onSuccess: (saved) => {
      qc.invalidateQueries({ queryKey: ['warga'] })
      qc.invalidateQueries({ queryKey: ['readings'] })
      toast({ tone: 'success', title: warga ? 'Data warga diperbarui' : 'Warga ditambahkan', description: `${saved.blok} · ${saved.nama}` })
      onSaved?.(saved)
      onClose()
    },
    onError: (e) => toast({ tone: 'error', title: 'Gagal menyimpan', description: errorMessage(e) }),
  })

  const onSubmit = (values: FormValues) => {
    const blok = values.blok.toUpperCase()
    const clash = existing.find((w) => w.id !== warga?.id && getBlokNumber(w.blok) === getBlokNumber(blok))
    if (clash) {
      setError('blok', { message: `Blok ini sudah dipakai oleh ${clash.nama}` })
      return
    }
    mutation.mutate({ blok, nama: values.nama })
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <div>
        <label htmlFor="blok" className="label">
          Blok / nomor rumah
        </label>
        <input
          id="blok"
          className="input uppercase"
          placeholder="B05"
          autoComplete="off"
          aria-invalid={!!errors.blok}
          aria-describedby="blok-hint"
          autoFocus
          {...register('blok')}
        />
        <p id="blok-hint" className={errors.blok ? 'mt-1.5 text-sm text-danger-text' : 'mt-1.5 text-sm text-muted'}>
          {errors.blok?.message ?? 'Juga dipakai sebagai ID meter rumah ini.'}
        </p>
      </div>
      <div>
        <label htmlFor="nama" className="label">
          Nama warga
        </label>
        <input
          id="nama"
          className="input"
          placeholder="P. Budi"
          autoComplete="off"
          aria-invalid={!!errors.nama}
          aria-describedby={errors.nama ? 'nama-error' : undefined}
          {...register('nama')}
        />
        {errors.nama && (
          <p id="nama-error" className="mt-1.5 text-sm text-danger-text">
            {errors.nama.message}
          </p>
        )}
      </div>
      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Button onClick={onClose} disabled={mutation.isPending}>
          Batal
        </Button>
        <Button type="submit" variant="primary" loading={mutation.isPending}>
          {warga ? 'Simpan perubahan' : 'Tambah warga'}
        </Button>
      </div>
    </form>
  )
}
