import { app, BrowserWindow, ipcMain, shell } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import './ipc-handlers'

let webcamWindow: BrowserWindow | null = null

ipcMain.handle('open-webcam-preview', () => {
  if (webcamWindow && !webcamWindow.isDestroyed()) {
    webcamWindow.focus()
    return
  }

  webcamWindow = new BrowserWindow({
    width: 240,
    height: 180,
    x: 50,
    y: 50,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    resizable: true,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    hasShadow: false,
    webPreferences: {
      contextIsolation: false,
      nodeIntegration: false
    }
  })

  webcamWindow.setContentProtection(true)
  webcamWindow.setAspectRatio(4 / 3)

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    const baseUrl = process.env['ELECTRON_RENDERER_URL']
    const url = baseUrl.replace(/\/$/, '') + '/webcam-preview.html'
    webcamWindow.loadURL(url)
  } else {
    webcamWindow.loadFile(join(__dirname, '../renderer/webcam-preview.html'))
  }

  webcamWindow.on('closed', () => {
    webcamWindow = null
  })
})

ipcMain.handle('close-webcam-preview', () => {
  if (webcamWindow && !webcamWindow.isDestroyed()) {
    webcamWindow.close()
    webcamWindow = null
  }
})

ipcMain.handle('pause-webcam-preview', () => {
  if (webcamWindow && !webcamWindow.isDestroyed()) {
    webcamWindow.webContents.executeJavaScript('pausePreview()')
  }
})

ipcMain.handle('resume-webcam-preview', () => {
  if (webcamWindow && !webcamWindow.isDestroyed()) {
    webcamWindow.webContents.executeJavaScript('resumePreview()')
  }
})

app.commandLine.appendSwitch('disable-features', 'MediaFoundationVideoCapture')

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 1100,
    height: 750,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.mjs'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  createWindow()
  
  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
