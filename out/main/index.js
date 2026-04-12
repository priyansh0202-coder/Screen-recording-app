import { createRequire } from "node:module";
import { BrowserWindow, app, desktopCapturer, dialog, ipcMain, shell } from "electron";
import * as path from "path";
import { join } from "path";
import { is } from "@electron-toolkit/utils";
import * as fs from "fs";
import * as crypto from "crypto";
// -- CommonJS Shims --
import __cjs_mod__ from "node:module";
import.meta.filename;
const __dirname = import.meta.dirname;
__cjs_mod__.createRequire(import.meta.url);
//#region \0rolldown/runtime.js
var __require = /* @__PURE__ */ createRequire(import.meta.url);
//#endregion
//#region src/main/ipc-handlers.ts
var videosDir = path.join(process.cwd(), "videos");
if (!fs.existsSync(videosDir)) fs.mkdirSync(videosDir);
ipcMain.handle("get-sources", async () => {
	return (await desktopCapturer.getSources({ types: ["window", "screen"] })).map((source) => ({
		id: source.id,
		name: source.name,
		thumbnail: source.thumbnail.toDataURL()
	}));
});
ipcMain.handle("create-session", async () => {
	const sessionId = crypto.randomUUID();
	const sessionDir = path.join(videosDir, sessionId);
	fs.mkdirSync(sessionDir);
	return sessionId;
});
ipcMain.handle("save-recording", async (_, { sessionId, fileName, buffer }) => {
	const sessionDir = path.join(videosDir, sessionId);
	if (!fs.existsSync(sessionDir)) fs.mkdirSync(sessionDir, { recursive: true });
	const filePath = path.join(sessionDir, fileName);
	const nodeBuffer = Buffer.from(buffer);
	fs.writeFileSync(filePath, nodeBuffer);
});
ipcMain.handle("open-folder", async (_, sessionId) => {
	const sessionDir = path.join(videosDir, sessionId);
	if (fs.existsSync(sessionDir)) await shell.openPath(sessionDir);
});
ipcMain.handle("rename-session", async (_, sessionId, newName) => {
	const oldDir = path.join(videosDir, sessionId);
	const safeName = newName.replace(/[<>:"/\\|?*]/g, "_").trim();
	if (!safeName || !fs.existsSync(oldDir)) return {
		success: false,
		newSessionId: sessionId
	};
	const newDir = path.join(videosDir, safeName);
	if (fs.existsSync(newDir)) return {
		success: false,
		newSessionId: sessionId
	};
	try {
		fs.renameSync(oldDir, newDir);
		return {
			success: true,
			newSessionId: safeName
		};
	} catch (err) {
		console.error("Rename failed:", err);
		return {
			success: false,
			newSessionId: sessionId
		};
	}
});
ipcMain.handle("select-save-location", async () => {
	const result = await dialog.showOpenDialog({
		title: "Select Save Location",
		properties: ["openDirectory", "createDirectory"]
	});
	if (result.canceled || result.filePaths.length === 0) return null;
	return result.filePaths[0];
});
ipcMain.handle("merge-recordings", async (_, sessionId, options) => {
	const ffmpegPath = __require("ffmpeg-static");
	const ffmpeg = __require("fluent-ffmpeg");
	ffmpeg.setFfmpegPath(ffmpegPath);
	const sessionDir = path.join(videosDir, sessionId);
	const screenFile = path.join(sessionDir, "screen.webm");
	const webcamFile = path.join(sessionDir, "webcam.webm");
	const format = options?.format || "mp4";
	const quality = options?.quality || "medium";
	const outputDir = options?.outputDir || sessionDir;
	const outputFileName = `final.${format}`;
	const outputFile = path.join(outputDir, outputFileName);
	if (!fs.existsSync(screenFile) || !fs.existsSync(webcamFile)) {
		console.error("Missing screen or webcam file for merge");
		return false;
	}
	const cpuCount = __require("os").cpus().length;
	const threads = Math.max(2, Math.min(cpuCount, 8)).toString();
	const qualityPresets = {
		low: {
			crf: "30",
			preset: "ultrafast"
		},
		medium: {
			crf: "26",
			preset: "ultrafast"
		},
		high: {
			crf: "20",
			preset: "veryfast"
		}
	};
	const preset = qualityPresets[quality] || qualityPresets.medium;
	return new Promise((resolve) => {
		const command = ffmpeg().input(screenFile).inputOptions(["-threads", threads]).input(webcamFile).inputOptions(["-threads", threads]).complexFilter([
			"[1:v]scale=240:135,format=yuv420p[pip]",
			"[0:v]format=yuv420p[base]",
			"[base][pip]overlay=main_w-overlay_w-20:main_h-overlay_h-20:shortest=1[outv]"
		]);
		if (format === "webm") command.outputOptions([
			"-map",
			"[outv]",
			"-map",
			"0:a?",
			"-c:v",
			"libvpx-vp9",
			"-b:v",
			"2M",
			"-cpu-used",
			"8",
			"-deadline",
			"realtime",
			"-row-mt",
			"1",
			"-threads",
			threads,
			"-c:a",
			"libopus",
			"-b:a",
			"128k"
		]);
		else command.outputOptions([
			"-map",
			"[outv]",
			"-map",
			"0:a?",
			"-c:v",
			"libx264",
			"-preset",
			preset.preset,
			"-tune",
			"fastdecode",
			"-crf",
			preset.crf,
			"-pix_fmt",
			"yuv420p",
			"-threads",
			threads,
			"-c:a",
			"aac",
			"-b:a",
			"128k",
			"-movflags",
			"+faststart",
			"-shortest"
		]);
		command.output(outputFile).on("start", (cmd) => {
			console.log("FFmpeg command:", cmd);
		}).on("end", () => {
			console.log("Merge complete:", outputFile);
			resolve(true);
		}).on("error", (err) => {
			console.error("Merge failed:", err.message);
			resolve(false);
		}).run();
	});
});
//#endregion
//#region src/main/index.ts
var webcamWindow = null;
ipcMain.handle("open-webcam-preview", () => {
	if (webcamWindow && !webcamWindow.isDestroyed()) {
		webcamWindow.focus();
		return;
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
	});
	webcamWindow.setContentProtection(true);
	webcamWindow.setAspectRatio(4 / 3);
	if (is.dev && process.env["ELECTRON_RENDERER_URL"]) {
		const url = process.env["ELECTRON_RENDERER_URL"].replace(/\/$/, "") + "/webcam-preview.html";
		webcamWindow.loadURL(url);
	} else webcamWindow.loadFile(join(__dirname, "../renderer/webcam-preview.html"));
	webcamWindow.on("closed", () => {
		webcamWindow = null;
	});
});
ipcMain.handle("close-webcam-preview", () => {
	if (webcamWindow && !webcamWindow.isDestroyed()) {
		webcamWindow.close();
		webcamWindow = null;
	}
});
ipcMain.handle("pause-webcam-preview", () => {
	if (webcamWindow && !webcamWindow.isDestroyed()) webcamWindow.webContents.executeJavaScript("pausePreview()");
});
ipcMain.handle("resume-webcam-preview", () => {
	if (webcamWindow && !webcamWindow.isDestroyed()) webcamWindow.webContents.executeJavaScript("resumePreview()");
});
app.commandLine.appendSwitch("disable-features", "MediaFoundationVideoCapture");
function createWindow() {
	const mainWindow = new BrowserWindow({
		width: 1100,
		height: 750,
		show: false,
		autoHideMenuBar: true,
		webPreferences: {
			preload: join(__dirname, "../preload/index.mjs"),
			sandbox: false,
			contextIsolation: true,
			nodeIntegration: false
		}
	});
	mainWindow.on("ready-to-show", () => {
		mainWindow.show();
	});
	if (is.dev && process.env["ELECTRON_RENDERER_URL"]) mainWindow.loadURL(process.env["ELECTRON_RENDERER_URL"]);
	else mainWindow.loadFile(join(__dirname, "../renderer/index.html"));
}
app.whenReady().then(() => {
	createWindow();
	app.on("activate", function() {
		if (BrowserWindow.getAllWindows().length === 0) createWindow();
	});
});
app.on("window-all-closed", () => {
	if (process.platform !== "darwin") app.quit();
});
//#endregion
export {};
