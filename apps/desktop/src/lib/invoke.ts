import { invoke as tauriInvoke } from "@tauri-apps/api/core";
import type { CommandMap } from "@gitmanager/git-contracts";
import { AppErrorSchema, type AppError } from "@gitmanager/shared-types";

export class InvokeError extends Error {
  readonly appError: AppError;

  constructor(appError: AppError) {
    super(appError.message);
    this.name = "InvokeError";
    this.appError = appError;
  }
}

type ArgsOf<C extends keyof CommandMap> = CommandMap[C]["args"];
type ResultOf<C extends keyof CommandMap> = CommandMap[C]["result"];

export async function invokeCommand<C extends keyof CommandMap>(
  command: C,
  ...args: ArgsOf<C> extends void ? [] : [ArgsOf<C>]
): Promise<ResultOf<C>> {
  try {
    const payload = (args[0] ?? undefined) as Record<string, unknown> | undefined;
    return await tauriInvoke<ResultOf<C>>(command, payload);
  } catch (error) {
    const parsed = AppErrorSchema.safeParse(error);
    if (parsed.success) {
      throw new InvokeError(parsed.data);
    }
    throw new InvokeError({
      code: "INTERNAL",
      message: "An unexpected native error occurred.",
      details: typeof error === "string" ? error : undefined,
    });
  }
}

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}
