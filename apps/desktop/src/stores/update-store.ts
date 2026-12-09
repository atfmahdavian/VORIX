import { create } from "zustand";
import type { Update } from "@tauri-apps/plugin-updater";
import {
  fetchLatestGithubRelease,
  isRemoteNewer,
  openExternal,
  readAppVersion,
  type RemoteRelease,
} from "@/lib/app-update";
import { isTauriRuntime } from "@/lib/invoke";

export type UpdatePhase =
  | "idle"
  | "checking"
  | "upToDate"
  | "available"
  | "downloading"
  | "restarting"
  | "error";

interface UpdateState {
  phase: UpdatePhase;
  currentVersion: string | null;
  remote: RemoteRelease | null;
  /** Native Tauri updater payload when the current platform is signed in latest.json */
  nativeUpdate: Update | null;
  progress: number | null;
  error: string | null;
  dismissedVersion: string | null;
  lastCheckedAt: number | null;
  check: (opts?: { force?: boolean }) => Promise<void>;
  installOrDownload: () => Promise<void>;
  dismiss: () => void;
  openReleasePage: () => Promise<void>;
}

export const useUpdateStore = create<UpdateState>((set, get) => ({
  phase: "idle",
  currentVersion: null,
  remote: null,
  nativeUpdate: null,
  progress: null,
  error: null,
  dismissedVersion: null,
  lastCheckedAt: null,

  check: async (opts) => {
    const force = opts?.force ?? false;
    const { phase, dismissedVersion } = get();
    if (phase === "checking" || phase === "downloading" || phase === "restarting") {
      return;
    }
    set({ phase: "checking", error: null });
    try {
      const currentVersion = await readAppVersion();
      let remote: RemoteRelease | null = null;
      try {
        remote = await fetchLatestGithubRelease();
      } catch (err) {
        // Still try the native updater below.
        if (!isTauriRuntime()) {
          throw err;
        }
      }

      let nativeUpdate: Update | null = null;
      if (isTauriRuntime()) {
        try {
          const { check } = await import("@tauri-apps/plugin-updater");
          nativeUpdate = (await check()) ?? null;
        } catch {
          nativeUpdate = null;
        }
      }

      const remoteNewer =
        remote != null && isRemoteNewer(remote.version, currentVersion);
      const availableVersion =
        nativeUpdate?.version ?? (remoteNewer ? remote!.version : null);

      if (
        availableVersion &&
        !force &&
        dismissedVersion &&
        dismissedVersion === availableVersion
      ) {
        if (nativeUpdate) await nativeUpdate.close();
        set({
          phase: "idle",
          currentVersion,
          remote,
          nativeUpdate: null,
          lastCheckedAt: Date.now(),
        });
        return;
      }

      if (nativeUpdate || remoteNewer) {
        set({
          phase: "available",
          currentVersion,
          remote,
          nativeUpdate,
          lastCheckedAt: Date.now(),
          progress: null,
          error: null,
        });
        return;
      }

      set({
        phase: "upToDate",
        currentVersion,
        remote,
        nativeUpdate: null,
        lastCheckedAt: Date.now(),
        progress: null,
        error: null,
      });
    } catch (err) {
      set({
        phase: "error",
        error: err instanceof Error ? err.message : "Could not check for updates",
        lastCheckedAt: Date.now(),
      });
    }
  },

  installOrDownload: async () => {
    const { phase, nativeUpdate, remote } = get();
    if (phase !== "available") return;

    if (nativeUpdate) {
      set({ phase: "downloading", progress: null, error: null });
      try {
        let received = 0;
        let total: number | null = null;
        await nativeUpdate.downloadAndInstall((event) => {
          if (event.event === "Started") {
            total = event.data.contentLength ?? null;
            received = 0;
            set({ phase: "downloading", progress: total ? 0 : null });
          } else if (event.event === "Progress") {
            received += event.data.chunkLength;
            const progress =
              total && total > 0
                ? Math.min(100, Math.round((received / total) * 100))
                : null;
            set({ phase: "downloading", progress });
          } else if (event.event === "Finished") {
            set({ phase: "downloading", progress: 100 });
          }
        });
        set({ phase: "restarting", progress: 100 });
        const { relaunch } = await import("@tauri-apps/plugin-process");
        await relaunch();
      } catch (err) {
        set({
          phase: "error",
          error: err instanceof Error ? err.message : "Update failed",
          nativeUpdate: null,
        });
        // Fall back to GitHub download if native install failed.
        if (remote?.downloadUrl || remote?.htmlUrl) {
          await openExternal(remote.downloadUrl ?? remote.htmlUrl);
        }
      }
      return;
    }

    const url = remote?.downloadUrl ?? remote?.htmlUrl;
    if (!url) {
      set({ phase: "error", error: "No download URL for this platform" });
      return;
    }
    await openExternal(url);
  },

  dismiss: () => {
    const { nativeUpdate, remote } = get();
    const version = nativeUpdate?.version ?? remote?.version ?? null;
    if (nativeUpdate) void nativeUpdate.close();
    set({
      phase: "idle",
      nativeUpdate: null,
      dismissedVersion: version,
      progress: null,
    });
  },

  openReleasePage: async () => {
    const { remote } = get();
    await openExternal(remote?.htmlUrl ?? "https://github.com/atfmahdavian/vorix/releases/latest");
  },
}));
