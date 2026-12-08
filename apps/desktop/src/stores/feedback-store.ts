import { create } from "zustand";

export type FeedbackTone = "success" | "error" | "info";

export interface ActionFeedback {
  id: number;
  tone: FeedbackTone;
  title: string;
  detail?: string;
  retry?: () => void;
}

interface FeedbackState {
  current: ActionFeedback | null;
  show: (
    tone: FeedbackTone,
    title: string,
    detail?: string,
    retry?: () => void,
  ) => void;
  clear: () => void;
}

let nextId = 1;

export const useFeedbackStore = create<FeedbackState>((set) => ({
  current: null,
  show: (tone, title, detail, retry) =>
    set({
      current: { id: nextId++, tone, title, detail, retry },
    }),
  clear: () => set({ current: null }),
}));
