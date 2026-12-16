import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'katex/dist/katex.min.css'
import './index.css'
import App from './App.tsx'

// A part of the app that is loaded later (login and sync) could not be loaded, e.g. because of a broken
// file in the offline cache: the start guard in index.html empties the cache once and reloads. If it
// already did that a moment ago, the error goes on to the code that loads the part, as usual.
window.addEventListener('vite:preloadError', (event) => {
  if (window.__wwiRecover?.(true)) event.preventDefault()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
