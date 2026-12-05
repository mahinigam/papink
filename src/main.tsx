import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/literata'
import '@fontsource-variable/literata/wght-italic.css'
import '@fontsource-variable/newsreader'
import '@fontsource-variable/newsreader/wght-italic.css'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import './index.css'
import { usePwa } from './store/pwa'

const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    usePwa.getState().setNeedRefresh(true)
  },
  onOfflineReady() {
    usePwa.getState().setOfflineReady(true)
  },
})

usePwa.getState().setUpdate(() => updateSW(true))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
