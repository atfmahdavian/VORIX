import { useEffect, useState } from "react";
import {
  readAppliedTheme,
  subscribeToAppliedTheme,
  type ResolvedTheme,
} from "@/lib/theme";

/**
 * The theme that is actually painted. Labels read this, so a switch never
 * shows one name while the window shows the other.
 */
export function useAppliedTheme(): ResolvedTheme {
  const [theme, setTheme] = useState<ResolvedTheme>(readAppliedTheme);

  useEffect(() => subscribeToAppliedTheme(setTheme), []);

  return theme;
}
