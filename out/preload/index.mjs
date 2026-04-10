import { contextBridge, ipcRenderer } from "electron";
var api = {
	getSources: () => ipcRenderer.invoke("get-sources"),
	saveRecording: (data) => ipcRenderer.invoke("save-recording", data),
	createSession: () => ipcRenderer.invoke("create-session"),
	openFolder: (sessionId) => ipcRenderer.invoke("open-folder", sessionId),
	mergeRecordings: (sessionId) => ipcRenderer.invoke("merge-recordings", sessionId)
};
if (process.contextIsolated) try {
	contextBridge.exposeInMainWorld("api", api);
} catch (error) {
	console.error(error);
}
else window.api = api;
export {};
