import { useState, useEffect, useRef, useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Play, Square, Pause, PlayCircle, AlertTriangle, Monitor, Camera, Save } from 'lucide-react'

function formatTime(seconds: number) {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
}

export default function Recording() {
  const { state } = useLocation()
  const navigate = useNavigate()

  const { source, useWebcam } = state || {}

  const [isScreenRecording, setIsScreenRecording] = useState(false)
  const [isWebcamRecording, setIsWebcamRecording] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [timer, setTimer] = useState(0)
  const [webcamError, setWebcamError] = useState<string | null>(null)
  const [hasRecorded, setHasRecorded] = useState(false)

  const screenVideoRef = useRef<HTMLVideoElement>(null)
  const webcamVideoRef = useRef<HTMLVideoElement>(null)
  const screenStreamRef = useRef<MediaStream | null>(null)
  const webcamStreamRef = useRef<MediaStream | null>(null)

  const screenRecorderRef = useRef<MediaRecorder | null>(null)
  const webcamRecorderRef = useRef<MediaRecorder | null>(null)

  const screenChunksRef = useRef<Blob[]>([])
  const webcamChunksRef = useRef<Blob[]>([])

  const isSavingRef = useRef(false)
  const sessionIdRef = useRef<string | null>(null)

  const isAnyRecording = isScreenRecording || isWebcamRecording

  useEffect(() => {
    if (!source) {
      navigate('/')
      return
    }

    const initStreams = async () => {
      try {
        const screenStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            mandatory: {
              chromeMediaSource: 'desktop',
              chromeMediaSourceId: source.id
            }
          } as any,
          video: {
            mandatory: {
              chromeMediaSource: 'desktop',
              chromeMediaSourceId: source.id,
              minFrameRate: 30
            }
          } as any
        })

        screenStreamRef.current = screenStream
        if (screenVideoRef.current) {
          screenVideoRef.current.srcObject = screenStream
        }
      if (useWebcam) {
          try {
            const webcamStream = await navigator.mediaDevices.getUserMedia({
              audio: true,
              video: {
                width: { ideal: 640, max: 1280 },
                height: { ideal: 480, max: 720 },
                frameRate: { ideal: 24, max: 30 }
              }
            })
            webcamStreamRef.current = webcamStream
            if (webcamVideoRef.current) {
              webcamVideoRef.current.srcObject = webcamStream
            }
            setWebcamError(null)
          } catch (e: any) {
            console.error("Webcam init failed", e)
            if (e.name === 'NotAllowedError' || e.name === 'PermissionDeniedError') {
              setWebcamError('Camera permission was denied. Recording screen only.')
            } else if (e.name === 'NotFoundError' || e.name === 'DevicesNotFoundError') {
              setWebcamError('No camera found. Recording screen only.')
            } else if (e.name === 'NotReadableError' || e.name === 'TrackStartError') {
              setWebcamError('Camera is in use by another app. Recording screen only.')
            } else {
              setWebcamError('Could not access camera. Recording screen only.')
            }
          }
        }
      } catch (err) {
        console.error("Error setting up streams", err)
      }
    }

    initStreams()

    return () => {
      if (screenStreamRef.current) screenStreamRef.current.getTracks().forEach(t => t.stop())
      if (webcamStreamRef.current) webcamStreamRef.current.getTracks().forEach(t => t.stop())
      window.api.closeWebcamPreview()
    }
  }, [source, useWebcam, navigate])

  useEffect(() => {
    let interval: NodeJS.Timeout
    if (isAnyRecording && !isPaused) {
      interval = setInterval(() => {
        setTimer(t => t + 1)
      }, 1000)
    }
    return () => clearInterval(interval)
  }, [isAnyRecording, isPaused])

  const ensureSession = async () => {
    if (!sessionIdRef.current) {
      sessionIdRef.current = await window.api.createSession()
    }
    return sessionIdRef.current
  }

  const startScreenRecording = async () => {
    if (!screenStreamRef.current || isScreenRecording) return
    setIsScreenRecording(true)
    setHasRecorded(true)
    setIsPaused(false)
    await new Promise(resolve => setTimeout(resolve, 150))

    await ensureSession()
    const mimeType = 'video/webm; codecs=vp9'
    screenRecorderRef.current = new MediaRecorder(screenStreamRef.current, { mimeType })
    screenRecorderRef.current.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) screenChunksRef.current.push(e.data)
    }
    if (screenRecorderRef.current.state === 'inactive') screenRecorderRef.current.start()
  }

  const stopScreenRecording = async () => {
    if (!screenRecorderRef.current || screenRecorderRef.current.state === 'inactive') {
      setIsScreenRecording(false)
      return
    }
    const sessionId = await ensureSession()

    return new Promise<void>((resolve) => {
      screenRecorderRef.current!.onstop = async () => {
        if (screenChunksRef.current.length > 0) {
          const blob = new Blob(screenChunksRef.current, { type: 'video/webm; codecs=vp9' })
          const buffer = await blob.arrayBuffer()
          await window.api.saveRecording({ sessionId, fileName: 'screen.webm', buffer })
        }
        resolve()
      }
      if (screenRecorderRef.current!.state === 'paused') {
        screenRecorderRef.current!.resume()
      }
      screenRecorderRef.current!.stop()
      setIsScreenRecording(false)
    })
  }

  const startWebcamRecording = async () => {
    if (!webcamStreamRef.current || isWebcamRecording) return
    setIsWebcamRecording(true)
    setHasRecorded(true)
    setIsPaused(false)
    window.api.resumeWebcamPreview()
    await new Promise(resolve => setTimeout(resolve, 150))

    await ensureSession()
    const mimeType = 'video/webm; codecs=vp9'
    webcamRecorderRef.current = new MediaRecorder(webcamStreamRef.current, { mimeType })
    webcamRecorderRef.current.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) webcamChunksRef.current.push(e.data)
    }
    if (webcamRecorderRef.current.state === 'inactive') webcamRecorderRef.current.start()
  }

  const stopWebcamRecording = async () => {
    if (!webcamRecorderRef.current || webcamRecorderRef.current.state === 'inactive') {
      setIsWebcamRecording(false)
      window.api.pauseWebcamPreview()
      return
    }
    const sessionId = await ensureSession()

    return new Promise<void>((resolve) => {
      webcamRecorderRef.current!.onstop = async () => {
        if (webcamChunksRef.current.length > 0) {
          const blob = new Blob(webcamChunksRef.current, { type: 'video/webm; codecs=vp9' })
          const buffer = await blob.arrayBuffer()
          await window.api.saveRecording({ sessionId, fileName: 'webcam.webm', buffer })
        }
        resolve()
      }
      if (webcamRecorderRef.current!.state === 'paused') {
        webcamRecorderRef.current!.resume()
      }
      webcamRecorderRef.current!.stop()
      setIsWebcamRecording(false)
      window.api.pauseWebcamPreview()
    })
  }

  const startAll = async () => {
    screenChunksRef.current = []
    webcamChunksRef.current = []

    setIsScreenRecording(true)
    if (webcamStreamRef.current && !webcamError) {
      setIsWebcamRecording(true)
      window.api.openWebcamPreview()
    }
    setHasRecorded(true)
    setIsPaused(false)

    await new Promise(resolve => setTimeout(resolve, 150))

    const p = []
    if (screenStreamRef.current) {
      p.push((async () => {
        await ensureSession()
        const mimeType = 'video/webm; codecs=vp9'
        screenRecorderRef.current = new MediaRecorder(screenStreamRef.current, { mimeType })
        screenRecorderRef.current.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) screenChunksRef.current.push(e.data)
        }
        if (screenRecorderRef.current.state === 'inactive') screenRecorderRef.current.start()
      })())
    }
    if (webcamStreamRef.current && !webcamError) {
      p.push((async () => {
        await ensureSession()
        const mimeType = 'video/webm; codecs=vp9'
        webcamRecorderRef.current = new MediaRecorder(webcamStreamRef.current, { mimeType })
        webcamRecorderRef.current.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) webcamChunksRef.current.push(e.data)
        }
        if (webcamRecorderRef.current.state === 'inactive') webcamRecorderRef.current.start()
      })())
    }
    await Promise.all(p)
  }

  // Individual pause/resume for the per-track Stop/Start buttons
  const pauseIndividualScreen = () => {
    if (screenRecorderRef.current?.state === 'recording') {
      screenRecorderRef.current.pause()
    }
    setIsScreenRecording(false)
  }

  const resumeIndividualScreen = () => {
    if (screenRecorderRef.current?.state === 'paused') {
      screenRecorderRef.current.resume()
      setIsScreenRecording(true)
    }
  }

  const pauseIndividualWebcam = () => {
    if (webcamRecorderRef.current?.state === 'recording') {
      webcamRecorderRef.current.pause()
    }
    setIsWebcamRecording(false)
    window.api.pauseWebcamPreview()
  }

  const resumeIndividualWebcam = () => {
    if (webcamRecorderRef.current?.state === 'paused') {
      webcamRecorderRef.current.resume()
      setIsWebcamRecording(true)
      window.api.resumeWebcamPreview()
    }
  }

  const stopAll = async () => {
    isSavingRef.current = true
    window.api.closeWebcamPreview()
    const promises: Promise<void>[] = []
    // Check actual recorder state, not just React state
    // (recorders may be individually paused but still alive)
    if (screenRecorderRef.current && screenRecorderRef.current.state !== 'inactive') {
      promises.push(stopScreenRecording() as Promise<void>)
    }
    if (webcamRecorderRef.current && webcamRecorderRef.current.state !== 'inactive') {
      promises.push(stopWebcamRecording() as Promise<void>)
    }
    await Promise.all(promises)
    finishSession()
  }

  const finishSession = async () => {
    if (!sessionIdRef.current) return
    // Stop any recorders that are still alive (individually paused)
    const promises: Promise<void>[] = []
    if (screenRecorderRef.current && screenRecorderRef.current.state !== 'inactive') {
      promises.push(stopScreenRecording() as Promise<void>)
    }
    if (webcamRecorderRef.current && webcamRecorderRef.current.state !== 'inactive') {
      promises.push(stopWebcamRecording() as Promise<void>)
    }
    if (promises.length > 0) await Promise.all(promises)
    navigate(`/complete/${sessionIdRef.current}`, {
      state: { useWebcam: !!webcamStreamRef.current }
    })
  }

  const togglePause = () => {
    if (!isAnyRecording) return

    if (isPaused) {
      if (screenRecorderRef.current?.state === 'paused') screenRecorderRef.current.resume()
      if (webcamRecorderRef.current?.state === 'paused') webcamRecorderRef.current.resume()
      setIsPaused(false)
    } else {
      if (screenRecorderRef.current?.state === 'recording') {
        screenRecorderRef.current.pause()
      }
      if (webcamRecorderRef.current?.state === 'recording') {
        webcamRecorderRef.current.pause()
      }
      setIsPaused(true)
    }
  }

  const emergencySave = useCallback(async () => {
    if (isSavingRef.current) return
    isSavingRef.current = true

    try {
      const sessionId = sessionIdRef.current || await window.api.createSession()
      const promises: Promise<void>[] = []
      if (screenRecorderRef.current && screenRecorderRef.current.state !== 'inactive') {
        const p = new Promise<void>((resolve) => {
          screenRecorderRef.current!.onstop = async () => {
            if (screenChunksRef.current.length > 0) {
              const blob = new Blob(screenChunksRef.current, { type: 'video/webm; codecs=vp9' })
              const buffer = await blob.arrayBuffer()
              await window.api.saveRecording({ sessionId, fileName: 'screen.webm', buffer })
            }
            resolve()
          }
          if (screenRecorderRef.current!.state === 'paused') {
            screenRecorderRef.current!.resume()
          }
          screenRecorderRef.current!.stop()
        })
        promises.push(p)
      }

      if (webcamRecorderRef.current && webcamRecorderRef.current.state !== 'inactive') {
        const p = new Promise<void>((resolve) => {
          webcamRecorderRef.current!.onstop = async () => {
            if (webcamChunksRef.current.length > 0) {
              const blob = new Blob(webcamChunksRef.current, { type: 'video/webm; codecs=vp9' })
              const buffer = await blob.arrayBuffer()
              await window.api.saveRecording({ sessionId, fileName: 'webcam.webm', buffer })
            }
            resolve()
          }
          if (webcamRecorderRef.current!.state === 'paused') {
            webcamRecorderRef.current!.resume()
          }
          webcamRecorderRef.current!.stop()
        })
        promises.push(p)
      }

      await Promise.all(promises)
      return sessionId
    } catch (err) {
      console.error('Emergency save failed:', err)
      return null
    }
  }, [])

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isAnyRecording && !isSavingRef.current) {
        emergencySave()
        e.preventDefault()
        e.returnValue = 'Recording in progress. Your recording will be saved automatically.'
      }
    }

    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [isAnyRecording, emergencySave])

  const hasWebcam = !!webcamStreamRef.current && !webcamError

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem', height: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2>Recording: {source?.name}</h2>
          <p style={{ color: 'var(--text-secondary)' }}>Previewing stream...</p>
        </div>
         <div className="glass-panel" style={{ display: 'flex', gap: '1rem', padding: '0.75rem 1.5rem', alignItems: 'center' }}>
          <div style={{
            fontFamily: 'monospace',
            fontSize: '1.5rem',
            fontWeight: 700,
            marginRight: '1rem',
            color: isAnyRecording ? (isPaused ? 'var(--accent-primary)' : 'var(--recording-red)') : 'var(--text-primary)',
            textShadow: isAnyRecording && !isPaused ? '0 0 10px rgba(239, 68, 68, 0.5)' : 'none'
          }}>
            {formatTime(timer)}
          </div>

          {!useWebcam || !hasWebcam ? (
            !isAnyRecording ? (
              <button className="btn btn-primary" onClick={startAll} style={{ background: 'var(--success-green)' }}>
                <Play size={20} />
                Start Recording
              </button>
            ) : (
              <>
                <button
                  className="btn btn-secondary"
                  onClick={togglePause}
                  style={{
                    borderColor: isPaused ? 'var(--success-green)' : 'var(--accent-primary)',
                    color: isPaused ? 'var(--success-green)' : 'var(--accent-primary)'
                  }}
                >
                  {isPaused ? (
                    <><PlayCircle size={20} /> Resume</>
                  ) : (
                    <><Pause size={20} /> Pause</>
                  )}
                </button>
                <button
                  className={`btn btn-secondary ${!isPaused ? 'recording-pulse' : ''}`}
                  style={{ borderColor: 'var(--recording-red)', color: 'var(--recording-red)' }}
                  onClick={stopAll}
                >
                  <Square size={20} fill="currentColor" />
                  Stop
                </button>
              </>
            )
          ) : (
            !isAnyRecording && !hasRecorded ? (
              <button className="btn btn-primary" onClick={startAll} style={{ background: 'var(--success-green)' }}>
                <Play size={20} />
                Start All
              </button>
            ) : isAnyRecording ? (
              <>
                <button
                  className="btn btn-secondary"
                  onClick={togglePause}
                  style={{
                    borderColor: isPaused ? 'var(--success-green)' : 'var(--accent-primary)',
                    color: isPaused ? 'var(--success-green)' : 'var(--accent-primary)'
                  }}
                >
                  {isPaused ? (
                    <><PlayCircle size={20} /> Resume</>
                  ) : (
                    <><Pause size={20} /> Pause</>
                  )}
                </button>
                <button
                  className={`btn btn-secondary ${!isPaused ? 'recording-pulse' : ''}`}
                  style={{ borderColor: 'var(--recording-red)', color: 'var(--recording-red)' }}
                  onClick={stopAll}
                >
                  <Square size={20} fill="currentColor" />
                  Stop All
                </button>
              </>
            ) : (
              <button className="btn btn-primary" onClick={finishSession}>
                <Save size={20} />
                Finish
              </button>
            )
          )}
        </div>
      </div>

      {webcamError && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          padding: '0.75rem 1.25rem',
          background: 'rgba(234, 179, 8, 0.1)',
          border: '1px solid rgba(234, 179, 8, 0.3)',
          borderRadius: 'var(--radius-sm)',
          color: '#eab308'
        }}>
          <AlertTriangle size={20} />
          <span style={{ fontSize: '0.9rem' }}>{webcamError}</span>
        </div>
      )}

      {useWebcam && hasWebcam && (
        <div style={{
          display: 'flex',
          gap: '0.75rem',
          flexWrap: 'wrap'
        }}>
          <div className="glass-panel" style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            padding: '0.5rem 1rem',
            flex: 1,
            minWidth: '220px'
          }}>
            <Monitor size={18} color={isScreenRecording ? 'var(--recording-red)' : 'var(--text-secondary)'} />
            <span style={{
              flex: 1,
              fontSize: '0.9rem',
              color: isScreenRecording ? 'var(--text-primary)' : 'var(--text-secondary)'
            }}>
              Screen
            </span>
            {isScreenRecording && (
              <div style={{
                width: '8px', height: '8px', borderRadius: '50%',
                background: isPaused ? 'var(--accent-primary)' : 'var(--recording-red)',
                animation: isPaused ? 'none' : 'pulse 1.5s ease-in-out infinite'
              }} />
            )}
            {!isScreenRecording ? (
              <button
                className="btn btn-primary"
                style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem', background: 'var(--success-green)' }}
                onClick={resumeIndividualScreen}
                disabled={!screenRecorderRef.current || screenRecorderRef.current.state !== 'paused'}
              >
                <Play size={14} /> Start
              </button>
            ) : (
              <button
                className="btn btn-secondary"
                style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem', borderColor: 'var(--recording-red)', color: 'var(--recording-red)' }}
                onClick={pauseIndividualScreen}
              >
                <Square size={14} fill="currentColor" /> Stop
              </button>
            )}
          </div>

          <div className="glass-panel" style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            padding: '0.5rem 1rem',
            flex: 1,
            minWidth: '220px'
          }}>
            <Camera size={18} color={isWebcamRecording ? 'var(--recording-red)' : 'var(--text-secondary)'} />
            <span style={{
              flex: 1,
              fontSize: '0.9rem',
              color: isWebcamRecording ? 'var(--text-primary)' : 'var(--text-secondary)'
            }}>
              Webcam
            </span>
            {isWebcamRecording && (
              <div style={{
                width: '8px', height: '8px', borderRadius: '50%',
                background: isPaused ? 'var(--accent-primary)' : 'var(--recording-red)',
                animation: isPaused ? 'none' : 'pulse 1.5s ease-in-out infinite'
              }} />
            )}
            {!isWebcamRecording ? (
              <button
                className="btn btn-primary"
                style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem', background: 'var(--success-green)' }}
                onClick={resumeIndividualWebcam}
                disabled={!webcamRecorderRef.current || webcamRecorderRef.current.state !== 'paused'}
              >
                <Play size={14} /> Start
              </button>
            ) : (
              <button
                className="btn btn-secondary"
                style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem', borderColor: 'var(--recording-red)', color: 'var(--recording-red)' }}
                onClick={pauseIndividualWebcam}
              >
                <Square size={14} fill="currentColor" /> Stop
              </button>
            )}
          </div>
        </div>
      )}

      <div style={{ position: 'relative', flex: 1, minHeight: '400px', background: '#000', borderRadius: '12px', overflow: 'hidden', border: '1px solid var(--border-subtle)' }}>
        <video
          ref={screenVideoRef}
          autoPlay
          muted
          style={{ width: '100%', height: '100%', objectFit: 'contain' }}
        />
        {useWebcam && !isAnyRecording && !webcamError && (
          <div style={{
            position: 'absolute',
            bottom: '20px',
            right: '20px',
            width: '240px',
            aspectRatio: '16/9',
            background: '#111',
            borderRadius: '12px',
            border: '2px solid rgba(255,255,255,0.2)',
            boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
            overflow: 'hidden'
          }}>
            <video
              ref={webcamVideoRef}
              autoPlay
              muted
              style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }}
            />
          </div>
        )}
        {useWebcam && isAnyRecording && !webcamError && (
          <div style={{
            position: 'absolute',
            bottom: '20px',
            right: '20px',
            padding: '0.5rem 1rem',
            background: 'rgba(0,0,0,0.7)',
            borderRadius: '8px',
            border: '1px solid rgba(255,255,255,0.15)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '0.8rem',
            color: 'var(--text-secondary)'
          }}>
            <div style={{
              width: '8px', height: '8px',
              borderRadius: '50%',
              background: isWebcamRecording
                ? (isPaused ? 'var(--accent-primary)' : 'var(--success-green)')
                : 'var(--text-secondary)',
              animation: isWebcamRecording && !isPaused ? 'pulse 1.5s ease-in-out infinite' : 'none'
            }} />
            {isWebcamRecording
              ? (isPaused ? 'Webcam paused' : 'Webcam recording (floating preview)')
              : 'Webcam stopped'}
          </div>
        )}
        {isPaused && (
          <div style={{
            position: 'absolute',
            top: '20px',
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '0.5rem 1.5rem',
            background: 'rgba(99, 102, 241, 0.8)',
            borderRadius: '20px',
            fontSize: '0.9rem',
            fontWeight: 600,
            letterSpacing: '0.05em',
            color: 'white',
            backdropFilter: 'blur(8px)'
          }}>
            {'\u23F8'} PAUSED
          </div>
        )}
      </div>
    </div>
  )
}
