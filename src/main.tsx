import { StrictMode, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// Dev-only test page for the pixel field: open /?field while `npm run dev` runs.
// In production builds this whole branch is removed.
const FieldDevPage = import.meta.env.DEV ? lazy(() => import('./field/FieldDevPage.tsx')) : null
const showFieldPage = FieldDevPage !== null && new URLSearchParams(window.location.search).has('field')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {showFieldPage && FieldDevPage ? (
      <Suspense fallback={null}>
        <FieldDevPage />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
)
