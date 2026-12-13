import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { EmptyState } from '../components/ui/EmptyState'
import { buttonClass } from '../lib/cn'

export default function NotFound() {
  return (
    <div className="card">
      <EmptyState
        icon={<Compass size={22} />}
        title="Halaman tidak ditemukan"
        description="Alamat yang Anda buka tidak ada atau sudah dipindahkan."
        action={
          <Link to="/" className={buttonClass('primary')}>
            Kembali ke Dashboard
          </Link>
        }
      />
    </div>
  )
}
