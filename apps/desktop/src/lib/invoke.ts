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

function toInvokeError(error: unknown): InvokeError {
  const parsed = AppErrorSchema.safeParse(error);
  if (parsed.success) {
    return new InvokeError(parsed.data);
  }
  return new InvokeError({
    code: "INTERNAL",
    message: "An unexpected native error occurred.",
    details: typeof error === "string" ? error : undefined,
  });
}

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

/** Browser UI talking to the local Node web-api (`pnpm web`). */
export function isWebApiRuntime(): boolean {
  return import.meta.env.VITE_RUNTIME === "web";
}

export function isNativeBackendAvailable(): boolean {
  return isTauriRuntime() || isWebApiRuntime();
}

async function invokeWebApi<C extends keyof CommandMap>(
  command: C,
  payload?: Record<string, unknown>,
): Promise<ResultOf<C>> {
  const response = await fetch("/api/rpc", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ command, args: payload ?? {} }),
  });
  const data = (await response.json()) as
    | { ok: true; result: ResultOf<C> }
    | { ok: false; error: AppError };

  if (!data.ok) {
    throw new InvokeError({
      code: data.error.code ?? "INTERNAL",
      message: data.error.message ?? "Web API request failed",
      details: data.error.details,
    });
  }
  return data.result;
}

export async function invokeCommand<C extends keyof CommandMap>(
  command: C,
  ...args: ArgsOf<C> extends void ? [] : [ArgsOf<C>]
): Promise<ResultOf<C>> {
  const payload = (args[0] ?? undefined) as Record<string, unknown> | undefined;

  try {
    if (isTauriRuntime()) {
      return await tauriInvoke<ResultOf<C>>(command, payload);
    }
    if (isWebApiRuntime()) {
      return await invokeWebApi(command, payload);
    }
    throw new InvokeError({
      code: "UNSUPPORTED",
      message: "This action needs the desktop app or `pnpm web`.",
      details: command,
    });
  } catch (error) {
    if (error instanceof InvokeError) throw error;
    throw toInvokeError(error);
  }
}
