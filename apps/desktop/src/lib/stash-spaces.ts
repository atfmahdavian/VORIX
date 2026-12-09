export type StashSpace = {
  id: string;
  name: string;
};

export type StashMeta = {
  spaceId: string | null;
  pinned: boolean;
  note?: string;
};

export type StashSpaceStore = {
  spaces: StashSpace[];
  meta: Record<string, StashMeta>;
};

const PREFIX = "vorix.stash-spaces.";
export const INBOX_SPACE_ID = "inbox";
export const PINNED_FILTER = "pinned";
export const ALL_FILTER = "all";

const DEFAULT_STORE: StashSpaceStore = {
  spaces: [
    { id: "wip", name: "WIP" },
    { id: "review", name: "Review" },
    { id: "parked", name: "Parked" },
  ],
  meta: {},
};

function emptyStore(): StashSpaceStore {
  return {
    spaces: DEFAULT_STORE.spaces.map((space) => ({ ...space })),
    meta: {},
  };
}

export function readStashSpaceStore(repositoryId: string): StashSpaceStore {
  if (!repositoryId) return emptyStore();
  try {
    const raw = localStorage.getItem(PREFIX + repositoryId);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Partial<StashSpaceStore>;
    const spaces = Array.isArray(parsed.spaces)
      ? parsed.spaces
          .filter(
            (space): space is StashSpace =>
              Boolean(space) &&
              typeof space === "object" &&
              typeof (space as StashSpace).id === "string" &&
              typeof (space as StashSpace).name === "string",
          )
          .map((space) => ({
            id: space.id.trim(),
            name: space.name.trim() || "Space",
          }))
          .filter((space) => space.id && space.id !== INBOX_SPACE_ID)
      : emptyStore().spaces;
    const meta =
      parsed.meta && typeof parsed.meta === "object" && !Array.isArray(parsed.meta)
        ? Object.fromEntries(
            Object.entries(parsed.meta).filter(
              ([key, value]) =>
                Boolean(key) &&
                value &&
                typeof value === "object" &&
                typeof (value as StashMeta).pinned === "boolean",
            ),
          )
        : {};
    return { spaces, meta: meta as Record<string, StashMeta> };
  } catch {
    return emptyStore();
  }
}

export function writeStashSpaceStore(
  repositoryId: string,
  store: StashSpaceStore,
): void {
  if (!repositoryId) return;
  try {
    localStorage.setItem(PREFIX + repositoryId, JSON.stringify(store));
  } catch {
    // ignore quota / private mode
  }
}

export function stashMetaKey(stash: {
  commitHash?: string | null;
  reflogSelector: string;
  message: string;
  createdAt: string;
}): string {
  const hash = stash.commitHash?.trim();
  if (hash) return hash;
  return `${stash.reflogSelector}|${stash.createdAt}|${stash.message}`;
}

export function getStashMeta(
  store: StashSpaceStore,
  key: string,
): StashMeta {
  return store.meta[key] ?? { spaceId: null, pinned: false };
}

export function upsertStashMeta(
  repositoryId: string,
  key: string,
  patch: Partial<StashMeta>,
): StashSpaceStore {
  const store = readStashSpaceStore(repositoryId);
  const current = getStashMeta(store, key);
  store.meta[key] = {
    spaceId: patch.spaceId === undefined ? current.spaceId : patch.spaceId,
    pinned: patch.pinned === undefined ? current.pinned : patch.pinned,
    note: patch.note === undefined ? current.note : patch.note,
  };
  writeStashSpaceStore(repositoryId, store);
  return store;
}

export function addStashSpace(
  repositoryId: string,
  name: string,
): StashSpaceStore {
  const store = readStashSpaceStore(repositoryId);
  const trimmed = name.trim();
  if (!trimmed) return store;
  const id = slugifySpace(trimmed);
  if (id === INBOX_SPACE_ID || store.spaces.some((space) => space.id === id)) {
    return store;
  }
  store.spaces = [...store.spaces, { id, name: trimmed }];
  writeStashSpaceStore(repositoryId, store);
  return store;
}

export function renameStashSpace(
  repositoryId: string,
  spaceId: string,
  name: string,
): StashSpaceStore {
  const store = readStashSpaceStore(repositoryId);
  const trimmed = name.trim();
  if (!trimmed) return store;
  store.spaces = store.spaces.map((space) =>
    space.id === spaceId ? { ...space, name: trimmed } : space,
  );
  writeStashSpaceStore(repositoryId, store);
  return store;
}

export function removeStashSpace(
  repositoryId: string,
  spaceId: string,
): StashSpaceStore {
  const store = readStashSpaceStore(repositoryId);
  store.spaces = store.spaces.filter((space) => space.id !== spaceId);
  for (const [key, meta] of Object.entries(store.meta)) {
    if (meta.spaceId === spaceId) {
      store.meta[key] = { ...meta, spaceId: null };
    }
  }
  writeStashSpaceStore(repositoryId, store);
  return store;
}

function slugifySpace(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9\u0600-\u06ff]+/gi, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32) || `space-${Date.now().toString(36)}`
  );
}
