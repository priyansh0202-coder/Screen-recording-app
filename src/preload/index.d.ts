import { ElectronAPI } from "@electron-toolkit/preload";

declare global {
  interface Window {
    electron: ElectronAPI;
    api: {
      getSources: () => Promise<any[]>;
      saveRecording: (data: {
        sessionId: string;
        fileName: string;
        buffer: ArrayBuffer;
      }) => Promise<void>;
      createSession: () => Promise<string>;
      openFolder: (sessionId: string) => Promise<void>;
      renameSession: (
        sessionId: string,
        newName: string
      ) => Promise<{ success: boolean; newSessionId: string }>;
      selectSaveLocation: () => Promise<string | null>;
      mergeRecordings: (
        sessionId: string,
        options?: { format?: string; quality?: string; outputDir?: string }
      ) => Promise<boolean>;
    };
  }
}
