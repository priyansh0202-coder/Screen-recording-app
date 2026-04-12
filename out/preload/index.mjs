import { contextBridge, ipcRenderer } from "electron";
//#region src/preload/index.ts
var api = {
	getSources: () => ipcRenderer.invoke("get-sources"),
	saveRecording: (data) => ipcRenderer.invoke("save-recording", data),
	createSession: () => ipcRenderer.invoke("create-session"),
	openFolder: (sessionId) => ipcRenderer.invoke("open-folder", sessionId),
	renameSession: (sessionId, newName) => ipcRenderer.invoke("rename-session", sessionId, newName),
	selectSaveLocation: () => ipcRenderer.invoke("select-save-location"),
	mergeRecordings: (sessionId, options) => ipcRenderer.invoke("merge-recordings", sessionId, options),
	openWebcamPreview: () => ipcRenderer.invoke("open-webcam-preview"),
	closeWebcamPreview: () => ipcRenderer.invoke("close-webcam-preview"),
	pauseWebcamPreview: () => ipcRenderer.invoke("pause-webcam-preview"),
	resumeWebcamPreview: () => ipcRenderer.invoke("resume-webcam-preview")
};
if (process.contextIsolated) try {
	contextBridge.exposeInMainWorld("api", api);
} catch (error) {
	console.error(error);
}
else window.api = api;
//#endregion
export {};
