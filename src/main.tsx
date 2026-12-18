import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import '@fontsource/be-vietnam-pro/300.css'
import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/600.css'
import './index.css'
import App from './App'
import { ensureSeed } from './db/seed'
import { startAutoSync } from './db/sync'

// Ask the browser not to evict our IndexedDB data (granted automatically for
// installed home-screen apps on iOS; best-effort elsewhere).
navigator.storage?.persist?.().catch(() => {})

// Load built-in HSK content on first run and after content updates.
// Then sync with other devices, if the user connected GitHub sync.
ensureSeed()
  .catch((e) => console.error('Could not load HSK content', e))
  .finally(startAutoSync)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
)
