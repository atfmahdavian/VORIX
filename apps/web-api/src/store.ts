import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { homedir } from "node:os";

export interface WebStore {
  settings: {
    theme: "system" | "light" | "dark";
    locale: "en" | "fa" | "fr" | "ar" | "zh" | "ko" | "de";
    gitExecutablePath: string | null;
    defaultWorkspaceId: string | null;
    onboardingCompleted: boolean;
    sidebarCollapsed: boolean;
  };
  workspaces: Array<{
    id: string;
    name: string;
    rootPath: string;
    createdAt: string;
    updatedAt: string;
  }>;
  groups: Array<{
    id: string;
    workspaceId: string;
    name: string;
    parentGroupId: string | null;
    sortOrder: number;
    createdAt: string;
    updatedAt: string;
  }>;
  repositories: Array<{
    id: string;
    workspaceId: string;
    name: string;
    path: string;
    remoteUrl: string | null;
    groupId: string | null;
    isBare: boolean;
    lastScannedAt: string | null;
    createdAt: string;
    updatedAt: string;
  }>;
  recent: Array<{ repositoryId: string; openedAt: string }>;
  favorites: Array<{ repositoryId: string; createdAt: string }>;
}

const defaultStore = (): WebStore => ({
  settings: {
    theme: "system",
    locale: "en",
    gitExecutablePath: null,
    defaultWorkspaceId: null,
    onboardingCompleted: false,
    sidebarCollapsed: false,
  },
  workspaces: [],
  groups: [],
  repositories: [],
  recent: [],
  favorites: [],
});

const storePath = join(homedir(), ".gitmanager-web", "store.json");

let cache: WebStore | null = null;

export async function loadStore(): Promise<WebStore> {
  if (cache) return cache;
  try {
    const raw = await readFile(storePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<WebStore>;
    const base = defaultStore();
    cache = {
      ...base,
      ...parsed,
      settings: { ...base.settings, ...parsed.settings },
    };
  } catch {
    cache = defaultStore();
  }
  return cache;
}

export async function saveStore(store: WebStore): Promise<void> {
  cache = store;
  await mkdir(dirname(storePath), { recursive: true });
  await writeFile(storePath, JSON.stringify(store, null, 2), "utf8");
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function newId(): string {
  return crypto.randomUUID();
}
