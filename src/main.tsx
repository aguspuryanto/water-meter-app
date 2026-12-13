import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { setupQueryPersistence } from './lib/react-query'
import { initPwa } from './lib/pwa'
import { initBackgroundSync, mirrorAuth } from './lib/backgroundSync'
import { supabase } from './lib/supabase'

initPwa()
setupQueryPersistence()
initBackgroundSync()
// Keep the service worker's copy of the access token current (cleared on logout).
supabase.auth.onAuthStateChange((_event, session) => mirrorAuth(session))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
