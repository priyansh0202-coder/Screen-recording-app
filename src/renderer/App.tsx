import { HashRouter, Routes, Route, Link } from 'react-router-dom'
import { Video } from 'lucide-react'
import SourceSelector from './pages/SourceSelector'
import Recording from './pages/Recording'
import RecordingComplete from './pages/RecordingComplete'

function App() {
  return (
    <HashRouter>
      <header className="app-header">
        <Link to="/" className="logo">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Video size={24} />
            <span>Electron Screen Recording</span>
          </div>
        </Link>
        <button className="btn btn-secondary" onClick={() => window.api.openFolder('')}>
          Open Recordings
        </button>
      </header>
      
      <main className="container">
        <Routes>
          <Route path="/" element={<SourceSelector />} />
          <Route path="/record" element={<Recording />} />
          <Route path="/complete/:sessionId" element={<RecordingComplete />} />
        </Routes>
      </main>
    </HashRouter>
  )
}

export default App
