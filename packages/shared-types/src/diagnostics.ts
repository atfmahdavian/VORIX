import { z } from "zod";

export const GitInstallationSchema = z.object({
  installed: z.boolean(),
  version: z.string().nullable(),
  executablePath: z.string().nullable(),
  error: z.string().nullable(),
});

export type GitInstallation = z.infer<typeof GitInstallationSchema>;

export const AppDiagnosticsSchema = z.object({
  appVersion: z.string(),
  platform: z.string(),
  arch: z.string(),
  git: GitInstallationSchema,
  databasePath: z.string(),
});

export type AppDiagnostics = z.infer<typeof AppDiagnosticsSchema>;
