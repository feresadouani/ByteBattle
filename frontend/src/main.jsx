import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
// Template CSS (depuis assets, ordre important)
import './assets/css/bootstrap.min.css'
import './assets/css/animate.css'
import './assets/css/owl.carousel.min.css'
import './assets/css/all.css'
import './assets/css/flaticon.css'
import './assets/css/themify-icons.css'
import './assets/css/magnific-popup.css'
import './assets/css/slick.css'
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
