import { ipcMain, desktopCapturer, shell, dialog } from 'electron'
import * as fs from 'fs'
import * as path from 'path'
import * as crypto from 'crypto'

const videosDir = path.join(process.cwd(), 'videos')

if (!fs.existsSync(videosDir)) {
  fs.mkdirSync(videosDir)
}

ipcMain.handle('get-sources', async () => {
  const sources = await desktopCapturer.getSources({ types: ['window', 'screen'] })
  return sources.map(source => ({
    id: source.id,
    name: source.name,
    thumbnail: source.thumbnail.toDataURL()
  }))
})

ipcMain.handle('create-session', async () => {
  const sessionId = crypto.randomUUID()
  const sessionDir = path.join(videosDir, sessionId)
  fs.mkdirSync(sessionDir)
  return sessionId
})

ipcMain.handle('save-recording', async (_, { sessionId, fileName, buffer }) => {
  const sessionDir = path.join(videosDir, sessionId)
  if (!fs.existsSync(sessionDir)) {
    fs.mkdirSync(sessionDir, { recursive: true })
  }
  
  const filePath = path.join(sessionDir, fileName)
  const nodeBuffer = Buffer.from(buffer)
  fs.writeFileSync(filePath, nodeBuffer)
})

ipcMain.handle('open-folder', async (_, sessionId) => {
  const sessionDir = path.join(videosDir, sessionId)
  if (fs.existsSync(sessionDir)) {
    await shell.openPath(sessionDir)
  }
})

ipcMain.handle('rename-session', async (_, sessionId: string, newName: string) => {
  const oldDir = path.join(videosDir, sessionId)
  const safeName = newName.replace(/[<>:"/\\|?*]/g, '_').trim()
  if (!safeName || !fs.existsSync(oldDir)) {
    return { success: false, newSessionId: sessionId }
  }

  const newDir = path.join(videosDir, safeName)
  if (fs.existsSync(newDir)) {
    return { success: false, newSessionId: sessionId }
  }

  try {
    fs.renameSync(oldDir, newDir)
    return { success: true, newSessionId: safeName }
  } catch (err) {
    console.error('Rename failed:', err)
    return { success: false, newSessionId: sessionId }
  }
})

ipcMain.handle('select-save-location', async () => {
  const result = await dialog.showOpenDialog({
    title: 'Select Save Location',
    properties: ['openDirectory', 'createDirectory']
  })
  if (result.canceled || result.filePaths.length === 0) {
    return null
  }
  return result.filePaths[0]
})

ipcMain.handle('merge-recordings', async (
  _,
  sessionId: string,
  options?: { format?: string; quality?: string; outputDir?: string }
): Promise<boolean> => {
  const ffmpegPath = require('ffmpeg-static') as string
  const ffmpeg = require('fluent-ffmpeg') as typeof import('fluent-ffmpeg')
  ffmpeg.setFfmpegPath(ffmpegPath)

  const sessionDir = path.join(videosDir, sessionId)
  const screenFile = path.join(sessionDir, 'screen.webm')
  const webcamFile = path.join(sessionDir, 'webcam.webm')

  const format = options?.format || 'mp4'
  const quality = options?.quality || 'medium'
  const outputDir = options?.outputDir || sessionDir

  const outputFileName = `final.${format}`
  const outputFile = path.join(outputDir, outputFileName)

  if (!fs.existsSync(screenFile) || !fs.existsSync(webcamFile)) {
    console.error('Missing screen or webcam file for merge')
    return false
  }

  const qualityPresets: Record<string, { crf: string; bitrate: string }> = {
    low:    { crf: '28', bitrate: '1M' },
    medium: { crf: '23', bitrate: '2M' },
    high:   { crf: '18', bitrate: '4M' }
  }
  const preset = qualityPresets[quality] || qualityPresets.medium

  return new Promise<boolean>((resolve) => {
    const command = ffmpeg()
      .input(screenFile)
      .input(webcamFile)
      .complexFilter([
        '[1:v]scale=320:180[pip]',
        '[0:v][pip]overlay=main_w-overlay_w-20:main_h-overlay_h-20[outv]'
      ])

    if (format === 'webm') {
      command.outputOptions([
        '-map', '[outv]',
        '-map', '0:a?',
        '-c:v', 'libvpx-vp9',
        '-b:v', preset.bitrate,
        '-c:a', 'libopus'
      ])
    } else {
      command.outputOptions([
        '-map', '[outv]',
        '-map', '0:a?',
        '-c:v', 'libx264',
        '-preset', 'fast',
        '-crf', preset.crf,
        '-c:a', 'aac',
        '-b:a', '192k',
        '-movflags', '+faststart'
      ])
    }

    command
      .output(outputFile)
      .on('end', () => {
        console.log('Merge complete:', outputFile)
        resolve(true)
      })
      .on('error', (err: Error) => {
        console.error('Merge failed:', err.message)
        resolve(false)
      })
      .run()
  })
})
