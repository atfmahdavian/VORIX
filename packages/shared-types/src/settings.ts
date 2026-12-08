import { z } from "zod";

export const ThemePreferenceSchema = z.enum(["system", "light", "dark"]);
export type ThemePreference = z.infer<typeof ThemePreferenceSchema>;

export const ApplicationSettingsSchema = z.object({
  theme: ThemePreferenceSchema,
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
  gitExecutablePath: null,
  defaultWorkspaceId: null,
  onboardingCompleted: false,
  sidebarCollapsed: false,
};
