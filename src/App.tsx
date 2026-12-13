import { lazy } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from './lib/react-query'
import ProtectedRoute from './routes/ProtectedRoute'
import { AppLayout } from './components/layout/AppLayout'
import { ToastProvider } from './components/ui/Toast'
import Login from './pages/Login'

// Pages are code-split so the reading screen loads fast on phones; charts load only where used.
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Warga = lazy(() => import('./pages/Warga'))
const WargaDetail = lazy(() => import('./pages/WargaDetail'))
const CatatMeter = lazy(() => import('./pages/CatatMeter'))
const CatatForm = lazy(() => import('./pages/CatatForm'))
const Riwayat = lazy(() => import('./pages/Riwayat'))
const Laporan = lazy(() => import('./pages/Laporan'))
const Akun = lazy(() => import('./pages/Akun'))
const NotFound = lazy(() => import('./pages/NotFound'))

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Dashboard />} />
              <Route path="catat" element={<CatatMeter />} />
              <Route path="catat/:wargaId" element={<CatatForm />} />
              <Route path="warga" element={<Warga />} />
              <Route path="warga/:id" element={<WargaDetail />} />
              <Route path="riwayat" element={<Riwayat />} />
              <Route path="laporan" element={<Laporan />} />
              <Route path="akun" element={<Akun />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  )
}

export default App
