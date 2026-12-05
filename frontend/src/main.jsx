import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// Prevent mouse wheel from accidentally changing number input values while scrolling
document.addEventListener(
  'wheel',
  () => {
    if (document.activeElement?.tagName === 'INPUT' && document.activeElement.type === 'number') {
      document.activeElement.blur()
    }
  },
  { passive: true }
)

// Keep modals pinned inside the visible viewport on iPadOS/iOS when the software keyboard opens
if (typeof window !== 'undefined' && window.visualViewport) {
  const syncVisualViewport = () => {
    const vv = window.visualViewport
    document.documentElement.style.setProperty('--vv-height', `${vv.height}px`)
    document.documentElement.style.setProperty('--vv-offset-top', `${vv.offsetTop}px`)
  }
  syncVisualViewport()
  window.visualViewport.addEventListener('resize', syncVisualViewport)
  window.visualViewport.addEventListener('scroll', syncVisualViewport)
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
