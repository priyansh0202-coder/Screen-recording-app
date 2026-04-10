import { useState } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import {
  CheckCircle, FolderOpen, RotateCcw, Merge, Loader,
  Pencil, Save, Settings, ChevronDown, ChevronUp
} from 'lucide-react'

export default function RecordingComplete() {
  const { sessionId } = useParams()
  const navigate = useNavigate()
  const { state } = useLocation()
  const useWebcam = state?.useWebcam ?? false

  const [currentSessionId, setCurrentSessionId] = useState(sessionId || '')
  const [sessionName, setSessionName] = useState('')
  const [isEditing, setIsEditing] = useState(false)
  const [renameError, setRenameError] = useState('')
  const [merging, setMerging] = useState(false)
  const [mergeResult, setMergeResult] = useState<'idle' | 'success' | 'error'>('idle')

  const [showSettings, setShowSettings] = useState(false)
  const [format, setFormat] = useState('mp4')
  const [quality, setQuality] = useState('medium')
  const [customOutputDir, setCustomOutputDir] = useState<string | null>(null)

  const handleRename = async () => {
    if (!sessionName.trim()) {
      setRenameError('Name cannot be empty')
      return
    }
    const result = await window.api.renameSession(currentSessionId, sessionName.trim())
    if (result.success) {
      setCurrentSessionId(result.newSessionId)
      setIsEditing(false)
      setRenameError('')
    } else {
      setRenameError('Failed to rename. Name may already be taken.')
    }
  }

  const handleMerge = async () => {
    if (!currentSessionId) return
    setMerging(true)
    setMergeResult('idle')
    try {
      const success = await window.api.mergeRecordings(currentSessionId, {
        format,
        quality,
        outputDir: customOutputDir || undefined
      })
      setMergeResult(success ? 'success' : 'error')
    } catch {
      setMergeResult('error')
    } finally {
      setMerging(false)
    }
  }

  const handleSelectLocation = async () => {
    const dir = await window.api.selectSaveLocation()
    if (dir) setCustomOutputDir(dir)
  }

  const selectStyle: React.CSSProperties = {
    background: 'rgba(0,0,0,0.3)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-sm)',
    padding: '0.5rem 0.75rem',
    color: 'var(--text-primary)',
    fontFamily: 'inherit',
    fontSize: '0.875rem',
    outline: 'none',
    cursor: 'pointer',
    width: '100%'
  }

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '600px',
      gap: '2rem'
    }}>

      <div style={{ position: 'relative' }}>
        <div style={{
          position: 'absolute',
          top: '50%', left: '50%',
          transform: 'translate(-50%, -50%)',
          width: '120px', height: '120px',
          background: 'var(--success-green)',
          filter: 'blur(40px)',
          opacity: 0.3,
          borderRadius: '50%'
        }} />
        <CheckCircle size={80} color="var(--success-green)" />
      </div>

      <div style={{ textAlign: 'center' }}>
        <h1 style={{ marginBottom: '0.5rem', fontSize: '2.5rem' }}>Recording Complete!</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '1.25rem' }}>
          Your video has been saved successfully.
        </p>
      </div>

      <div className="glass-panel" style={{
        padding: '2rem',
        width: '100%',
        maxWidth: '500px',
        display: 'flex',
        flexDirection: 'column',
        gap: '1.5rem'
      }}>

        <div>
          <label style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', display: 'block', marginBottom: '0.5rem' }}>
            Session Name
          </label>
          {!isEditing ? (
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <div style={{
                fontFamily: 'monospace',
                background: 'rgba(0,0,0,0.3)',
                padding: '0.75rem',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--accent-secondary)',
                flex: 1,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                fontSize: '0.85rem'
              }}>
                {currentSessionId}
              </div>
              <button
                className="btn btn-secondary"
                style={{ padding: '0.65rem', flexShrink: 0 }}
                onClick={() => {
                  setSessionName(currentSessionId)
                  setIsEditing(true)
                  setRenameError('')
                }}
                title="Rename session"
              >
                <Pencil size={16} />
              </button>
            </div>
          ) : (
            <div>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  type="text"
                  value={sessionName}
                  onChange={e => setSessionName(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleRename()}
                  autoFocus
                  style={{
                    background: 'rgba(0,0,0,0.3)',
                    border: renameError ? '1px solid var(--recording-red)' : '1px solid var(--accent-primary)',
                    borderRadius: 'var(--radius-sm)',
                    padding: '0.65rem 0.75rem',
                    color: 'var(--text-primary)',
                    fontFamily: 'inherit',
                    fontSize: '0.875rem',
                    outline: 'none',
                    flex: 1
                  }}
                  placeholder="Enter a name for this session"
                />
                <button
                  className="btn btn-primary"
                  style={{ padding: '0.65rem', flexShrink: 0 }}
                  onClick={handleRename}
                  title="Save name"
                >
                  <Save size={16} />
                </button>
              </div>
              {renameError && (
                <p style={{ color: 'var(--recording-red)', fontSize: '0.75rem', marginTop: '0.35rem' }}>
                  {renameError}
                </p>
              )}
            </div>
          )}
        </div>

        {useWebcam && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>

            <button
              className="btn btn-secondary"
              style={{ width: '100%', justifyContent: 'space-between', padding: '0.6rem 1rem' }}
              onClick={() => setShowSettings(!showSettings)}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Settings size={16} />
                Export Settings
              </span>
              {showSettings ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>

            {showSettings && (
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '1rem',
                padding: '1rem',
                background: 'rgba(0,0,0,0.2)',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-subtle)'
              }}>
                <div>
                  <label style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', display: 'block', marginBottom: '0.35rem' }}>
                    Output Format
                  </label>
                  <select value={format} onChange={e => setFormat(e.target.value)} style={selectStyle}>
                    <option value="mp4">MP4 (H.264 / AAC) — Best compatibility</option>
                    <option value="webm">WebM (VP9 / Opus) — Smaller size</option>
                  </select>
                </div>

                <div>
                  <label style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', display: 'block', marginBottom: '0.35rem' }}>
                    Quality / Bitrate
                  </label>
                  <select value={quality} onChange={e => setQuality(e.target.value)} style={selectStyle}>
                    <option value="low">Low — smaller file, faster</option>
                    <option value="medium">Medium — balanced (default)</option>
                    <option value="high">High — best quality, larger file</option>
                  </select>
                </div>

                <div>
                  <label style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', display: 'block', marginBottom: '0.35rem' }}>
                    Save Location
                  </label>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <div style={{
                      ...selectStyle,
                      flex: 1,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      color: customOutputDir ? 'var(--text-primary)' : 'var(--text-secondary)'
                    }}>
                      {customOutputDir || 'Default (session folder)'}
                    </div>
                    <button
                      className="btn btn-secondary"
                      style={{ padding: '0.5rem 0.75rem', fontSize: '0.8rem', flexShrink: 0 }}
                      onClick={handleSelectLocation}
                    >
                      Browse
                    </button>
                    {customOutputDir && (
                      <button
                        className="btn btn-secondary"
                        style={{ padding: '0.5rem 0.65rem', fontSize: '0.8rem', flexShrink: 0 }}
                        onClick={() => setCustomOutputDir(null)}
                        title="Reset to default"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            <button
              className="btn btn-primary"
              style={{
                width: '100%',
                padding: '0.75rem',
                background: mergeResult === 'success'
                  ? 'var(--success-green)'
                  : mergeResult === 'error'
                    ? 'var(--recording-red)'
                    : undefined,
                opacity: merging ? 0.7 : 1
              }}
              onClick={handleMerge}
              disabled={merging || mergeResult === 'success'}
            >
              {merging ? (
                <>
                  <Loader size={20} className="spin" />
                  Merging Videos...
                </>
              ) : mergeResult === 'success' ? (
                <>
                  <CheckCircle size={20} />
                  Merged Successfully!
                </>
              ) : mergeResult === 'error' ? (
                <>
                  <Merge size={20} />
                  Merge Failed — Retry
                </>
              ) : (
                <>
                  <Merge size={20} />
                  Merge Screen &amp; Webcam
                </>
              )}
            </button>
            {mergeResult === 'success' && (
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', textAlign: 'center' }}>
                Saved as <code style={{ color: 'var(--accent-secondary)' }}>final.{format}</code>
                {customOutputDir ? ` in ${customOutputDir}` : ' in the session folder'}.
              </p>
            )}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>

          <button
            className="btn btn-primary"
            style={{ width: '100%', padding: '0.75rem' }}
            onClick={() => window.api.openFolder(currentSessionId)}
          >
            <FolderOpen size={20} />
            Show Files
          </button>

          <button
            className="btn btn-secondary"
            style={{ width: '100%', padding: '0.75rem' }}
            onClick={() => navigate('/')}
          >
            <RotateCcw size={20} />
            Record Again
          </button>

        </div>

      </div>

    </div>
  )
}
