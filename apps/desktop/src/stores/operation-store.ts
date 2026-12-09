import { create } from "zustand";

export type OperationVerb =
  | "fetch"
  | "pull"
  | "push"
  | "clone"
  | "sync"
  | "tag"
  | "lfs"
  | "working";

interface OperationState {
  /** Nested operations keep the lock until the outermost one finishes. */
  depth: number;
  verb: OperationVerb;
  detail: string | null;
  startedAt: number | null;
  begin: (verb: OperationVerb, detail?: string | null) => void;
  note: (detail: string | null) => void;
  end: () => void;
}

export const useOperationStore = create<OperationState>((set) => ({
  depth: 0,
  verb: "working",
  detail: null,
  startedAt: null,
  begin: (verb, detail = null) =>
    set((state) =>
      state.depth === 0
        ? { depth: 1, verb, detail, startedAt: Date.now() }
        : { depth: state.depth + 1, detail: detail ?? state.detail },
    ),
  note: (detail) => set({ detail }),
  end: () =>
    set((state) => {
      const depth = Math.max(0, state.depth - 1);
      return depth === 0
        ? { depth, detail: null, startedAt: null }
        : { depth };
    }),
}));

/**
 * Run a Git network operation under the global lock. Every caller — a button,
 * a bulk run, a retry — goes through here, so the UI is never half usable.
 */
export async function withOperation<T>(
  verb: OperationVerb,
  run: () => Promise<T>,
  detail: string | null = null,
): Promise<T> {
  const { begin, end } = useOperationStore.getState();
  begin(verb, detail);
  try {
    return await run();
  } finally {
    end();
  }
}
