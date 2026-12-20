import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'

import './index.css'
import App from './App.jsx'
import { queryClient } from './lib/queryClient.js'
import { normalizeLegacyHash } from './lib/router.js'

// Rewrite any old #hash deep link to its clean path before the app mounts.
normalizeLegacyHash()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
)
