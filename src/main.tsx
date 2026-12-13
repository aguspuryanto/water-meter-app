import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { setupQueryPersistence } from './lib/react-query'
import { initPwa } from './lib/pwa'

initPwa()
setupQueryPersistence()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
