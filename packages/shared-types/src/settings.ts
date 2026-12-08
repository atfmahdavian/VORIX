import { z } from "zod";

export const ThemePreferenceSchema = z.enum(["system", "light", "dark"]);
export type ThemePreference = z.infer<typeof ThemePreferenceSchema>;

export const AppLocaleSchema = z.enum(["en", "fa", "fr", "ar", "zh", "ko", "de"]);
export type AppLocale = z.infer<typeof AppLocaleSchema>;

export const ApplicationSettingsSchema = z.object({
  theme: ThemePreferenceSchema,
  locale: AppLocaleSchema,
  gitExecutablePath: z.string().nullable(),
  defaultWorkspaceId: z.string().uuid().nullable(),
  onboardingCompleted: z.boolean(),
  sidebarCollapsed: z.boolean(),
});

export type ApplicationSettings = z.infer<typeof ApplicationSettingsSchema>;

export const UpdateSettingsInputSchema = ApplicationSettingsSchema.partial();
export type UpdateSettingsInput = z.infer<typeof UpdateSettingsInputSchema>;

export const DEFAULT_SETTINGS: ApplicationSettings = {
  theme: "system",
  locale: "en",
  gitExecutablePath: null,
  defaultWorkspaceId: null,
  onboardingCompleted: false,
  sidebarCollapsed: false,
};
