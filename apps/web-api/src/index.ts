import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { handleRpc } from "./rpc.js";

const port = Number(process.env.GITMANAGER_WEB_API_PORT ?? 1422);

const app = new Hono();

app.use(
  "*",
  cors({
    origin: ["http://127.0.0.1:1420", "http://localhost:1420"],
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type"],
  }),
);

app.get("/health", (c) => c.json({ ok: true, runtime: "web-api", port }));

app.post("/rpc", async (c) => {
  const body = await c.req.json().catch(() => null);
  if (!body || typeof body.command !== "string") {
    return c.json(
      {
        ok: false,
        error: { code: "BAD_REQUEST", message: "Expected { command, args }" },
      },
      400,
    );
  }
  const args =
    body.args && typeof body.args === "object" && !Array.isArray(body.args)
      ? (body.args as Record<string, unknown>)
      : {};
  const result = await handleRpc(body.command, args);
  return c.json(result, result.ok ? 200 : 400);
});

serve({ fetch: app.fetch, port, hostname: "127.0.0.1" }, (info) => {
  console.log(`[gitmanager-web-api] http://127.0.0.1:${info.port}`);
});
