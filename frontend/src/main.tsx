import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { AppGate } from './components/AppGate'
import { AuthProvider } from './auth/AuthProvider'
import { router } from './app/router'
import './styles/global.css'

const container = document.getElementById('root')

if (!container) {
  throw new Error('Root element was not found')
}

createRoot(container).render(
  <StrictMode>
    <AppGate>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </AppGate>
  </StrictMode>,
)

// Shows "no internet" instead of the browser's error page; keeps no data (see public/sw.js).
// HTTPS only: on localhost it would stay in the browser for every project on the same port.
if (window.location.protocol === 'https:' && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('/sw.js').catch(() => undefined)
}
