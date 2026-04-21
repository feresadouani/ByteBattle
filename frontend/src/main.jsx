import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './theme-overrides.css'
import './PageHero.css'
// Template CSS (Bootstrap, Owl, Magnific, Slick, FA, Animate, Nice Select → CDN dans index.html)
import './assets/css/style.css'
// Before AuthProvider / App: configure axios (withCredentials) + API_BASE_URL
import { preloadDefaultAvatar } from './config/api'
import { initDashboardFontStepFromStorage } from './utils/dashboardFontScale'
import { AuthProvider } from './context/AuthContext'
import App from './App.jsx'

// Load default avatar once so all <img> use the cached copy (no repeated requests)
preloadDefaultAvatar()
// Apply saved font size preference globally on startup
initDashboardFontStepFromStorage()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </StrictMode>,
)
