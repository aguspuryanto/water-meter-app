import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { Navigate, useLocation } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import { AuthContext } from '../hooks/useAuth'
import { LogoMark } from '../components/layout/Logo'

export function SplashScreen() {
  return (
    <div className="grid min-h-dvh place-items-center bg-canvas" role="status" aria-label="Memuat aplikasi">
      <div className="flex flex-col items-center gap-4">
        <LogoMark className="h-12 w-12 animate-pulse" />
        <span className="text-sm text-muted">Memuat…</span>
      </div>
    </div>
  )
}

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<User | null>(null)
  const location = useLocation()

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      setLoading(false)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })
    return () => listener?.subscription.unsubscribe()
  }, [])

  if (loading) return <SplashScreen />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return <AuthContext.Provider value={user}>{children}</AuthContext.Provider>
}
