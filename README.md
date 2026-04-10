# Electron Screen & Webcam Recorder

A desktop screen recording application built with **Electron**, **React**, and **TypeScript**. Record any screen or window with optional webcam overlay, and merge them into a single video using FFmpeg.

![Electron](https://img.shields.io/badge/Electron-41-blue) ![React](https://img.shields.io/badge/React-19-61DAFB) ![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6) ![FFmpeg](https://img.shields.io/badge/FFmpeg-static-green)

---

## Features

- **Screen & Window Selection** — View and select from all available screens and application windows with live thumbnails.
- **Webcam Recording** — Optionally record webcam video simultaneously alongside screen capture.
- **Independent Recordings** — Screen and webcam are saved as separate files (`screen.webm`, `webcam.webm`).
- **UUID Session Folders** — Each recording session is stored in a uniquely named folder under `videos/`.
- **Pause / Resume** — Pause and resume recordings mid-session.
- **Live Timer** — Real-time recording duration display.
- **Merged Output** — Merge screen + webcam into a single `final.mp4` (or `.webm`) with picture-in-picture webcam overlay using FFmpeg.
- **Export Settings** — Choose output format (MP4/WebM), quality (Low/Medium/High), and custom save location.
- **Session Renaming** — Rename recording sessions from the default UUID to a custom name.
- **Recording Complete Screen** — Post-recording screen with options to open the recording folder, merge, rename, or start a new recording.
- **Edge Case Handling**:
  - Graceful camera permission denied with user-facing warning
  - Auto-save recordings when app is closed mid-recording

---

## Setup & Installation

### Prerequisites

- [Node.js](https://nodejs.org/) v18+ 
- npm (comes with Node.js)

### Install

```bash
git clone <repository-url>
cd Screen-recording-app
npm install
```

### Run (Development)

```bash
npm start
```

or

```bash
npm run dev
```

### Build (Production)

```bash
npm run build
```

---

## Directory Structure

```
Screen-recording-app/
├── src/
│   ├── main/              # Electron main process
│   │   ├── index.ts        # Window creation, app lifecycle
│   │   └── ipc-handlers.ts # IPC handlers (save, merge, rename, etc.)
│   ├── preload/            # Context bridge API
│   │   ├── index.ts        # Exposed APIs
│   │   └── index.d.ts      # Type definitions
│   └── renderer/           # React frontend
│       ├── pages/
│       │   ├── SourceSelector.tsx   # Screen/window selection
│       │   ├── Recording.tsx        # Recording with controls
│       │   └── RecordingComplete.tsx # Post-recording options
│       ├── App.tsx         # Router setup
│       ├── App.css         # Design system & styles
│       └── main.tsx        # React entry point
├── videos/                 # Recording output (created at runtime)
│   ├── <uuid>/
│   │   ├── screen.webm
│   │   ├── webcam.webm     # (if webcam enabled)
│   │   └── final.mp4       # (after merge)
│   └── ...
├── package.json
└── README.md
```

---

## Tech Stack

| Technology | Purpose |
|---|---|
| Electron | Desktop application framework |
| React | UI components |
| TypeScript | Type safety |
| electron-vite | Build tooling & HMR |
| fluent-ffmpeg + ffmpeg-static | Video merging (PIP overlay) |
| lucide-react | Icons |
| react-router-dom | Client-side routing |

---

## Known Limitations & Edge Cases

1. **Windows Media Foundation** — On some Windows machines, concurrent screen + webcam capture can trigger `Failed to reserve output capture buffer` errors. This is mitigated by disabling the Media Foundation video capture backend (`--disable-features=MediaFoundationVideoCapture`) and falling back to DirectShow.

2. **Webcam During Recording** — The webcam preview is hidden during active recording to prevent it from being captured in the screen recording (which would cause a duplicate webcam in the merged video). A green indicator confirms the webcam is still recording.

3. **Audio** — Desktop audio capture depends on the OS and source. Some individual application windows may not produce audio tracks. Full-screen captures generally work.

4. **FFmpeg Merge** — The merge operation is CPU-intensive and may take some time for long recordings. A loading indicator is shown during the process.

5. **Emergency Save (beforeunload)** — If the app window is closed during recording, it attempts to save whatever data has been captured so far. However, this is best-effort; if the process is force-killed, data may be lost.

6. **File Format** — Recordings are captured in WebM (VP9) format. The merge step can output either MP4 (H.264/AAC) or WebM (VP9/Opus).

7. **macOS Screen Recording Permissions** — On macOS, the user must grant Screen Recording permission in System Settings > Privacy & Security.

---

## License

MIT
