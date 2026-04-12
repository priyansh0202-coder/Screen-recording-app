import { contextBridge, ipcRenderer } from "electron";

const api = {
  getSources: () => ipcRenderer.invoke("get-sources"),
  saveRecording: (data: any) => ipcRenderer.invoke("save-recording", data),
  createSession: () => ipcRenderer.invoke("create-session"),
  openFolder: (sessionId: string) =>
    ipcRenderer.invoke("open-folder", sessionId),
  renameSession: (sessionId: string, newName: string) =>
    ipcRenderer.invoke("rename-session", sessionId, newName),
  selectSaveLocation: () => ipcRenderer.invoke("select-save-location"),
  mergeRecordings: (
    sessionId: string,
    options?: { format?: string; quality?: string; outputDir?: string }
  ) => ipcRenderer.invoke("merge-recordings", sessionId, options),
  openWebcamPreview: () => ipcRenderer.invoke("open-webcam-preview"),
  closeWebcamPreview: () => ipcRenderer.invoke("close-webcam-preview"),
  pauseWebcamPreview: () => ipcRenderer.invoke("pause-webcam-preview"),
  resumeWebcamPreview: () => ipcRenderer.invoke("resume-webcam-preview"),
};

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld("api", api);
  } catch (error) {
    console.error(error);
  }
} else {
  (window as unknown as { api: typeof api }).api = api;
}
