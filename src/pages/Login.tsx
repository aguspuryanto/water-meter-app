import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { CircleAlert, Eye, EyeOff, WifiOff } from 'lucide-react'
import { Button } from '../components/ui/Button'
import { Logo } from '../components/layout/Logo'
import { errorMessage } from '../lib/errors'
import { useOnline } from '../hooks/useStores'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [hasSession, setHasSession] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const online = useOnline()
  const from = (location.state as { from?: string } | null)?.from ?? '/'

  // Already logged in (e.g. opened /login from the installed app): go straight in.
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setHasSession(!!data.session))
  }, [])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setSubmitting(false)
    if (error) setError(errorMessage(error))
    else navigate(from, { replace: true })
  }

  if (hasSession) return <Navigate to={from} replace />

  return (
    <div className="flex min-h-dvh flex-col bg-canvas px-4 py-10 sm:justify-center">
      <div className="mx-auto w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <div className="card p-6 sm:p-8">
          <h1 className="text-xl font-semibold tracking-tight text-ink">Masuk sebagai petugas</h1>
          <p className="mt-1 text-sm text-muted">Pencatatan meteran air warga.</p>

          {!online && (
            <p className="mt-4 flex items-start gap-2 rounded-lg bg-warning-soft p-3 text-sm text-warning-text" role="status">
              <WifiOff size={16} className="mt-0.5 shrink-0" aria-hidden />
              Anda offline. Login memerlukan koneksi internet.
            </p>
          )}

          {error && (
            <p className="mt-4 flex items-start gap-2 rounded-lg bg-danger-soft p-3 text-sm text-danger-text" role="alert">
              <CircleAlert size={16} className="mt-0.5 shrink-0" aria-hidden />
              {error}
            </p>
          )}

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="label">
                Email
              </label>
              <input
                id="email"
                type="email"
                className="input"
                autoComplete="username"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div>
              <label htmlFor="password" className="label">
                Kata sandi
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  className="input pr-11"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-0 top-0 grid h-11 w-11 place-items-center text-subtle hover:text-ink"
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  aria-pressed={showPassword}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
            <Button type="submit" variant="primary" size="lg" className="w-full" loading={submitting} disabled={!online}>
              {submitting ? 'Memproses…' : 'Masuk'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
