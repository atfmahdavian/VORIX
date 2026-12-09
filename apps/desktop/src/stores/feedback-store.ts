import { create } from "zustand";

export type FeedbackTone = "success" | "error" | "info";

export interface ActionFeedback {
  id: number;
  tone: FeedbackTone;
  title: string;
  detail?: string;
  /** Optional follow-up action (Retry, Push, …). */
  action?: () => void;
  actionLabel?: string;
}

interface FeedbackState {
  current: ActionFeedback | null;
  show: (
    tone: FeedbackTone,
    title: string,
    detail?: string,
    action?: () => void,
    actionLabel?: string,
  ) => void;
  clear: () => void;
}

let nextId = 1;

export const useFeedbackStore = create<FeedbackState>((set) => ({
  current: null,
  show: (tone, title, detail, action, actionLabel) =>
    set({
      current: {
        id: nextId++,
        tone,
        title,
        detail,
        action,
        actionLabel: actionLabel ?? (action ? "Retry" : undefined),
      },
    }),
  clear: () => set({ current: null }),
}));
