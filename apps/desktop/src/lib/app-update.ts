import { isTauriRuntime } from "@/lib/invoke";

export const GITHUB_RELEASES_URL =
  "https://github.com/atfmahdavian/vorix/releases/latest";
export const GITHUB_RELEASES_API =
  "https://api.github.com/repos/atfmahdavian/vorix/releases/latest";

export interface RemoteRelease {
  version: string;
  htmlUrl: string;
  notes: string | null;
  downloadUrl: string | null;
  publishedAt: string | null;
}

/** Compare dotted versions; true when remote is newer than local. */
export function isRemoteNewer(remote: string, local: string): boolean {
  const parse = (value: string) =>
    value
      .replace(/^v/i, "")
      .split(/[.-]/)
      .map((part) => {
        const n = Number.parseInt(part, 10);
        return Number.isFinite(n) ? n : 0;
      });
  const a = parse(remote);
  const b = parse(local);
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i += 1) {
    const left = a[i] ?? 0;
    const right = b[i] ?? 0;
    if (left > right) return true;
    if (left < right) return false;
  }
  return false;
}

export async function readAppVersion(): Promise<string> {
  if (isTauriRuntime()) {
    try {
      const { getVersion } = await import("@tauri-apps/api/app");
      return await getVersion();
    } catch {
      /* fall through */
    }
  }
  try {
    const mod = await import("../../package.json");
    if (typeof mod.version === "string" && mod.version) return mod.version;
  } catch {
    /* fall through */
  }
  return "0.0.0";
}

function pickAssetUrl(
  assets: { name: string; browser_download_url: string }[],
): string | null {
  if (typeof navigator === "undefined") {
    return assets[0]?.browser_download_url ?? null;
  }
  const ua = navigator.userAgent.toLowerCase();
  const platform = navigator.platform?.toLowerCase() ?? "";
  const isMac = platform.includes("mac") || ua.includes("mac");
  const isWin = platform.includes("win") || ua.includes("windows");
  const isLinux = platform.includes("linux") || ua.includes("linux");

  const prefer = (predicate: (name: string) => boolean) =>
    assets.find((asset) => predicate(asset.name.toLowerCase()))
      ?.browser_download_url ?? null;

  if (isMac) {
    // Prefer Apple Silicon first; fall back to Intel DMG.
    return (
      prefer((n) => n.includes("aarch64") && n.endsWith(".dmg")) ??
      prefer((n) => n.includes("x64") && n.endsWith(".dmg")) ??
      prefer((n) => n.endsWith(".dmg"))
    );
  }
  if (isWin) {
    return prefer((n) => n.endsWith(".exe") || n.includes("setup"));
  }
  if (isLinux) {
    return (
      prefer((n) => n.endsWith(".appimage")) ?? prefer((n) => n.endsWith(".deb"))
    );
  }
  return assets[0]?.browser_download_url ?? null;
}

export async function fetchLatestGithubRelease(): Promise<RemoteRelease | null> {
  const response = await fetch(GITHUB_RELEASES_API, {
    headers: {
      Accept: "application/vnd.github+json",
    },
  });
  if (!response.ok) {
    throw new Error(`GitHub Releases HTTP ${response.status}`);
  }
  const data = (await response.json()) as {
    tag_name?: string;
    name?: string;
    html_url?: string;
    body?: string;
    published_at?: string;
    assets?: { name: string; browser_download_url: string }[];
  };
  const version = (data.tag_name ?? data.name ?? "").replace(/^v/i, "");
  if (!version) return null;
  const assets = data.assets ?? [];
  return {
    version,
    htmlUrl: data.html_url ?? GITHUB_RELEASES_URL,
    notes: data.body ?? null,
    downloadUrl: pickAssetUrl(assets),
    publishedAt: data.published_at ?? null,
  };
}

export async function openExternal(url: string): Promise<void> {
  if (isTauriRuntime()) {
    try {
      const { openUrl } = await import("@tauri-apps/plugin-opener");
      await openUrl(url);
      return;
    } catch {
      /* fall through */
    }
  }
  window.open(url, "_blank", "noopener,noreferrer");
}
