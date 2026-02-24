import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
// Template CSS (Bootstrap, Owl, Magnific, Slick, FA, Animate → CDN dans index.html)
import './assets/css/flaticon.css'
import './assets/css/themify-icons.css'
import './assets/css/nice-select.css'
import './assets/css/style.css'
import { AuthProvider } from './context/AuthContext'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </StrictMode>,
)
