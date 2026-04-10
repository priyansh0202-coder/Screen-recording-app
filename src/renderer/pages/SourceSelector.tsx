import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Monitor, Camera, RefreshCw } from 'lucide-react'

export default function SourceSelector() {
  const [sources, setSources] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [useWebcam, setUseWebcam] = useState(false)
  const navigate = useNavigate()

  const fetchSources = async () => {
    setLoading(true)
    try {
      const availableSources = await window.api.getSources()
      setSources(availableSources)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchSources()
  }, [])

  const handleSelect = (source: any) => {
    navigate('/record', { state: { source, useWebcam } })
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2>Select what to record</h2>
          <p style={{ color: 'var(--text-secondary)' }}>Choose a screen or window capture source.</p>
        </div>
        
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <label className="glass-panel" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1rem', cursor: 'pointer' }}>
            <Camera size={20} color={useWebcam ? 'var(--accent-primary)' : 'var(--text-secondary)'} />
            <span style={{ color: useWebcam ? 'var(--text-primary)' : 'var(--text-secondary)' }}>Include Webcam</span>
            <input 
              type="checkbox" 
              checked={useWebcam} 
              onChange={e => setUseWebcam(e.target.checked)} 
              style={{ marginLeft: '10px', width: '18px', height: '18px', accentColor: 'var(--accent-primary)' }}
            />
          </label>
          <button className="btn btn-secondary" onClick={fetchSources} disabled={loading}>
            <RefreshCw size={18} className={loading ? 'spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
        gap: '1.5rem'
      }}>
        {loading ? (
          <p>Loading sources...</p>
        ) : sources.length === 0 ? (
          <p>No screens or windows found.</p>
        ) : (
          sources.map((source) => (
            <div 
              key={source.id} 
              className="glass-panel"
              style={{
                overflow: 'hidden',
                cursor: 'pointer',
                transition: 'transform 0.2s, box-shadow 0.2s',
              }}
              onClick={() => handleSelect(source)}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-4px)'
                e.currentTarget.style.boxShadow = '0 10px 25px rgba(0,0,0,0.5)'
                e.currentTarget.style.borderColor = 'var(--accent-primary)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)'
                e.currentTarget.style.boxShadow = 'none'
                e.currentTarget.style.borderColor = 'var(--border-subtle)'
              }}
            >
              <div style={{ height: '160px', background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <img src={source.thumbnail} alt={source.name} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
              </div>
              <div style={{ padding: '1rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <Monitor size={18} color="var(--accent-primary)" />
                <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: 500 }}>
                  {source.name}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
