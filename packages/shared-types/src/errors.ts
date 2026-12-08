import { z } from "zod";

export const AppErrorCodeSchema = z.enum([
  "GIT_NOT_FOUND",
  "GIT_EXECUTION_FAILED",
  "GIT_TIMEOUT",
  "GIT_CANCELLED",
  "PATH_NOT_FOUND",
  "PATH_NOT_DIRECTORY",
  "PERMISSION_DENIED",
  "DATABASE_ERROR",
  "VALIDATION_ERROR",
  "NOT_FOUND",
  "ALREADY_EXISTS",
  "CONFLICT",
  "OPERATION_IN_PROGRESS",
  "INTERNAL",
  "UNSUPPORTED",
]);

export type AppErrorCode = z.infer<typeof AppErrorCodeSchema>;

export const AppErrorSchema = z.object({
  code: AppErrorCodeSchema,
  message: z.string(),
  details: z.string().optional(),
});

export type AppError = z.infer<typeof AppErrorSchema>;
