import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('webcamApi', {
  onControl: (callback: (action: string) => void) => {
    ipcRenderer.on('webcam-preview-control', (_event, action) => callback(action))
  }
})
