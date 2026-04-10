import { createRequire } from "node:module";
import { BrowserWindow, app, desktopCapturer, ipcMain, shell } from "electron";
import * as path from "path";
import { join } from "path";
import { is } from "@electron-toolkit/utils";
import * as fs from "fs";
import * as crypto from "crypto";
import __cjs_mod__ from "node:module";
import.meta.filename;
const __dirname = import.meta.dirname;
__cjs_mod__.createRequire(import.meta.url);
var __require = createRequire(import.meta.url);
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
ipcMain.handle("merge-recordings", async (_, sessionId) => {
	const ffmpegPath = __require("ffmpeg-static");
	const ffmpeg = __require("fluent-ffmpeg");
	ffmpeg.setFfmpegPath(ffmpegPath);
	const sessionDir = path.join(videosDir, sessionId);
	const screenFile = path.join(sessionDir, "screen.webm");
	const webcamFile = path.join(sessionDir, "webcam.webm");
	const outputFile = path.join(sessionDir, "final.mp4");
	if (!fs.existsSync(screenFile) || !fs.existsSync(webcamFile)) {
		console.error("Missing screen or webcam file for merge");
		return false;
	}
	return new Promise((resolve) => {
		ffmpeg().input(screenFile).input(webcamFile).complexFilter(["[1:v]scale=320:180[pip]", "[0:v][pip]overlay=main_w-overlay_w-20:main_h-overlay_h-20[outv]"]).outputOptions([
			"-map",
			"[outv]",
			"-map",
			"0:a?",
			"-c:v",
			"libx264",
			"-preset",
			"fast",
			"-crf",
			"23",
			"-c:a",
			"aac",
			"-b:a",
			"192k",
			"-movflags",
			"+faststart"
		]).output(outputFile).on("end", () => {
			console.log("Merge complete:", outputFile);
			resolve(true);
		}).on("error", (err) => {
			console.error("Merge failed:", err.message);
			resolve(false);
		}).run();
	});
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
export {};
